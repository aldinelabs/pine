import { deriveRoomId, fromBase64Url, toBase64Url } from "@pine/rc-protocol";
import type { Identity } from "@pine/rc-protocol";
import {
  DirectoryError,
  isListening,
  listDevices,
  registerDevice,
  type AccountDevice,
} from "../accountDevices";
import { listHosts, readRecord, writeRecord, type StoredHost } from "../store";
import { accessToken } from "./session";

/** A computer to connect to: paired with this browser, on the account, or both. */
export interface ListedDevice {
  id: string;
  name: string;
  kind: AccountDevice["kind"];
  host?: StoredHost;
  device?: AccountDevice;
  /** Unset when signaling did not say in time. */
  isOnline?: boolean;
}

export type DevicesProblem =
  "accountUnreachable" | "tooManyDevices" | "clockWrong" | "devicesFailed";

export interface LoadedDevices {
  devices: ListedDevice[];
  problem?: DevicesProblem;
}

/** Why the account lets this browser in no longer, if that is what failed. */
export function endOf(
  error: unknown,
): "signInExpired" | "deviceRemoved" | undefined {
  if (!(error instanceof DirectoryError)) return undefined;
  if (error.code === "device_removed") return "deviceRemoved";
  return error.reason === "signed-out" ? "signInExpired" : undefined;
}

/** The list waits this long to learn who is online, so rows do not move. */
const PROBE_MS = 2_500;

function problemOf(error: unknown): DevicesProblem {
  if (!(error instanceof DirectoryError)) return "devicesFailed";
  if (error.reason === "unreachable") return "accountUnreachable";
  if (error.code === "device_limit_reached") return "tooManyDevices";
  return error.code === "invalid_time" ? "clockWrong" : "devicesFailed";
}

/** Pine in the cloud has a page of its own, and browsers host nothing. */
function isComputer({ kind }: AccountDevice): boolean {
  return kind === "desktop" || kind === "server";
}

async function isOnline({
  host,
  device,
}: Pick<ListedDevice, "host" | "device">): Promise<boolean | undefined> {
  const answers = await Promise.all([
    host &&
      deriveRoomId(fromBase64Url(host.roomSecret), "device").then((room) =>
        isListening(host.signaling, room),
      ),
    device?.host && isListening(device.host.signaling, device.host.room),
  ]);
  if (answers.includes(true)) return true;
  return answers.includes(false) || (!host && !device?.host)
    ? false
    : undefined;
}

/**
 * The account's computers and the paired ones, those online first. When the
 * account does not answer, its last known list is used. Throws only what
 * `endOf` knows.
 */
export async function loadDevices(options: {
  sub: string;
  identity: Identity;
  /** What this browser is called on the account. */
  name: string;
  rejoin: boolean;
  /** Told how many rows to expect, as soon as that can be guessed. */
  onRows(rows: number): void;
}): Promise<LoadedDevices> {
  const [hosts, known = []] = await Promise.all([
    listHosts(),
    readRecord<AccountDevice[]>("devices"),
  ]);
  const ids = new Set([...hosts, ...known].map(({ id }) => id));
  options.onRows(Math.max(1, ids.size));

  let computers = known;
  let problem: DevicesProblem | undefined;
  const { sub, identity, name, rejoin } = options;
  const [listed, registered] = await Promise.allSettled([
    listDevices(accessToken),
    registerDevice({ accessToken, sub, identity, name, rejoin }),
  ]);
  for (const answer of [registered, listed])
    if (answer.status === "rejected" && endOf(answer.reason))
      throw answer.reason;
  if (listed.status === "fulfilled") {
    const self = toBase64Url(identity.publicKey);
    computers = listed.value.filter(
      (device) => isComputer(device) && device.id !== self,
    );
    await writeRecord("devices", computers);
  } else problem = problemOf(listed.reason);
  // Computers turn away a browser that the account does not know.
  if (registered.status === "rejected")
    problem ??= problemOf(registered.reason);

  const rows = new Map<string, ListedDevice>();
  for (const host of hosts)
    rows.set(host.id, {
      id: host.id,
      name: host.name,
      kind: "desktop",
      host,
    });
  for (const device of computers)
    rows.set(device.id, {
      ...rows.get(device.id),
      id: device.id,
      name: device.name,
      kind: device.kind,
      device,
    });

  const devices = [...rows.values()];
  const late = new Promise<undefined>((resolve) =>
    setTimeout(() => resolve(undefined), PROBE_MS),
  );
  await Promise.all(
    devices.map(async (row) => {
      const online = await Promise.race([isOnline(row), late]);
      if (online !== undefined) row.isOnline = online;
    }),
  );
  const rank = (row: ListedDevice) =>
    row.isOnline ? 0 : row.isOnline === undefined ? 1 : 2;
  const usedAt = ({ host }: ListedDevice) =>
    host ? (host.lastConnectedAt ?? host.pairedAt) : 0;
  devices.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      usedAt(b) - usedAt(a) ||
      a.name.localeCompare(b.name),
  );
  return { devices, ...(problem ? { problem } : {}) };
}
