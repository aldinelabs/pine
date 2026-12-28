import { watch } from "node:fs";
import { mkdir } from "node:fs/promises";
import { hostname } from "node:os";
import { toBase64Url } from "@pine/rc-protocol";
import {
  ACCOUNT_SYNC_CHANGED_CHANNEL,
  SYNCED_SETTINGS_APPLIED_CHANNEL,
} from "../../shared/accountSyncApi";
import type { AldineAccount } from "../aldineAccount";
import type { PineCore } from "../core/pineCore";
import type { RemoteControlStore } from "../remote/rcStore";
import { AccountSync } from "./accountSync";
import {
  createSyncParts,
  syncServiceUrl,
  type AccessTokenFor,
} from "./createSyncParts";
import { watchFolders } from "./folderWatch";
import { PineSettingsSource } from "./settingsSource";

const SETTINGS_FILE = "pine-settings.json";
const SETTINGS_FILE_SETTLE_MS = 200;

/** `AldineAccount` gives tokens for other services on a branch not merged yet. */
function accessTokens(account: AldineAccount): AccessTokenFor | undefined {
  const { accessTokenFor } = account as { accessTokenFor?: AccessTokenFor };
  return accessTokenFor?.bind(account);
}

/** Puts account sync into Pine; undefined where it is not set up. */
export async function createPineSync(
  core: PineCore,
  account: AldineAccount,
  remoteStore: RemoteControlStore,
): Promise<AccountSync | undefined> {
  const url = syncServiceUrl(process.env);
  const accessTokenFor = accessTokens(account);
  if (!url || !accessTokenFor) return undefined;
  const { host, agentDirectory, repository } = core;
  const identity = await remoteStore.hostIdentity();
  const device = {
    id: toBase64Url(identity.publicKey),
    name: hostname().replace(/\.local$/, ""),
  };
  const parts = createSyncParts({
    url,
    accessTokenFor,
    fetch: (address, init) => host.fetch(address, init),
    storage: host.credentialStorage,
    directory: host.dataDirectory,
    device,
  });
  if (!parts) return undefined;

  return new AccountSync({
    parts,
    directory: host.dataDirectory,
    device,
    isSignedIn: () => account.isSignedIn,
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
    projects: {
      list: () => repository.list(),
      get: (id) => repository.get(id),
      create: (input) => repository.create(input),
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
