import { watch } from "node:fs";
import { mkdir } from "node:fs/promises";
import { hostname } from "node:os";
import { toBase64Url } from "@pine/rc-protocol";
import {
  ACCOUNT_SYNC_CHANGED_CHANNEL,
  SYNCED_SETTINGS_APPLIED_CHANNEL,
} from "../../shared/accountSyncApi";
import {
  ALDINE_ACCOUNT_SERVICES,
  aldineAccountConfig,
  cloudServiceAddresses,
  syncPasskeyPage,
} from "../aldineAccountServices";
import { OctavoConnection } from "../../agent/octavoConnection";
import type { PineCore } from "../core/pineCore";
import type { RemoteControlStore } from "../remote/rcStore";
import { AccountSync } from "./accountSync";
import { createSyncParts, type SyncPartsOptions } from "./createSyncParts";
import { watchFolders } from "./folderWatch";
import { PineSettingsSource } from "./settingsSource";

const SETTINGS_FILE = "pine-settings.json";
const SETTINGS_FILE_SETTLE_MS = 200;

/**
 * The service's addresses are Cloudflare's, as Octavo's are, and from some
 * networks not all of them can be reached. So it is reached the same way.
 */
export function syncTransport(
  connection: OctavoConnection,
): Required<Pick<SyncPartsOptions, "fetch" | "openSocket">> {
  return {
    fetch: connection.fetch,
    openSocket: (url, headers) =>
      new Promise((resolve, reject) => {
        connection
          .openWebSocket(url, { headers, attach: resolve })
          .catch(reject);
      }),
  };
}

/** Whose sync this is and how the service is reached. */
type SyncAccess = Pick<
  SyncPartsOptions,
  "url" | "isInternal" | "accessTokenFor" | "device" | "accountId"
> & { isSignedIn: () => boolean };

async function syncAccess(
  { account, accountFlags, host }: PineCore,
  remoteStore: RemoteControlStore,
): Promise<SyncAccess | undefined> {
  const { cloud } = host;
  if (cloud)
    return {
      url: cloud.syncUrl,
      isInternal: true,
      accessTokenFor: (_resource, rejected) => cloud.accessToken(rejected),
      accountId: cloud.accountId,
      device: { id: cloud.deviceId, name: cloud.name },
      isSignedIn: () => true,
    };
  const { syncUrl: url } = cloudServiceAddresses(process.env);
  if (!url || !account || !accountFlags) return undefined;
  const identity = await remoteStore.hostIdentity();
  return {
    url,
    accessTokenFor: (resource, rejected) =>
      account.accessTokenFor(resource, rejected),
    device: {
      id: toBase64Url(identity.publicKey),
      name: hostname().replace(/\.local$/, ""),
    },
    // With nothing to sync, sync is as good as signed out.
    isSignedIn: () =>
      accountFlags.values.settingsSync || accountFlags.values.cloud,
  };
}

/** Puts account sync into Pine; undefined where it is not set up. */
export async function createPineSync(
  core: PineCore,
  remoteStore: RemoteControlStore,
): Promise<AccountSync | undefined> {
  const access = await syncAccess(core, remoteStore);
  if (!access) return undefined;
  const { host, agentDirectory, repository } = core;
  const { isSignedIn, device } = access;
  const transport = access.isInternal
    ? {
        fetch: (address: string, init?: RequestInit) =>
          host.fetch(address, init),
      }
    : syncTransport(
        new OctavoConnection(access.url, { proxyRoute: host.proxyRoute }),
      );
  const parts = createSyncParts({
    ...access,
    ...transport,
    fetch: core.accountFlags?.watching(transport.fetch) ?? transport.fetch,
    storage: host.credentialStorage,
    directory: host.dataDirectory,
  });

  return new AccountSync({
    parts,
    directory: host.dataDirectory,
    device,
    isSignedIn,
    allows: () => ({
      settings: core.flags.settingsSync,
      projects: core.flags.cloud,
    }),
    ...(host.cloud
      ? { cloud: { projectsDirectory: host.cloud.projectsDirectory } }
      : {}),
    source: new PineSettingsSource({
      agentDirectory,
      ...(host.preferences ? { preferences: host.preferences } : {}),
      catalog: () => core.agentHost.getModelCatalog(agentDirectory),
    }),
    watchSettings: (onChange) => {
      const stopPreferences = host.preferences?.onChange(onChange);
      const stopFile = watchSettingsFile(agentDirectory, onChange);
      return () => {
        stopPreferences?.();
        stopFile();
      };
    },
    watchFolders,
    // Nobody sits at the machine in the cloud, so there the browser opens it.
    openPasskeyPage: (request) =>
      core.account
        ? core.account.openSyncPasskeyPage(request)
        : Promise.resolve(
            syncPasskeyPage(
              (aldineAccountConfig(process.env) ?? ALDINE_ACCOUNT_SERVICES)
                .issuer,
              request,
            ),
          ),
    projects: {
      list: () => repository.list(),
      get: (id) => repository.get(id),
      create: (input) => repository.create(input),
      setIcon: async (id, projectIcon) => {
        await repository.updateAppearance(id, { projectIcon });
        core.notifyLibraryChanged("projects");
      },
      dataRoot: (id) => repository.dataPaths(id).projectRoot,
      changed: () => core.notifyLibraryChanged("projects"),
      isBusy: (id) => core.projectHasRunningWork(id),
    },
    onChanged: (status) => {
      host.accountSyncChanged?.(status);
      core.web.server.publish(ACCOUNT_SYNC_CHANGED_CHANNEL, status);
    },
    onSettingsApplied: (ids) => {
      host.syncedSettingsApplied?.(ids);
      core.web.server.publish(SYNCED_SETTINGS_APPLIED_CHANNEL, ids);
    },
  });
}

/**
 * The agent's process writes this file too, so the file is watched instead
 * of the requests. Its folder is, because every write replaces the file.
 */
function watchSettingsFile(
  directory: string,
  onChange: () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stop: (() => void) | undefined;
  let isStopped = false;
  void mkdir(directory, { recursive: true })
    .then(() => {
      if (isStopped) return;
      const watcher = watch(directory, (_event, name) => {
        if (name && name !== SETTINGS_FILE) return;
        clearTimeout(timer);
        timer = setTimeout(onChange, SETTINGS_FILE_SETTLE_MS);
      });
      watcher.on("error", () => watcher.close());
      stop = () => watcher.close();
    })
    // The regular rounds still find changes.
    .catch(() => undefined);
  return () => {
    isStopped = true;
    clearTimeout(timer);
    stop?.();
  };
}
