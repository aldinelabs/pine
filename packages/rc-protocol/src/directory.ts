import type { AccountDevice, DeviceRegistration } from "@pine/account-sync";
import { fromBase64Url, randomBytes, toBase64Url, utf8 } from "./encoding";
import {
  type Identity,
  PUBLIC_KEY_BYTES,
  sign,
  toDeviceId,
  verify,
} from "./identity";
import { normalizeSignaling } from "./pairing";
import type { Fetch } from "./signaling";

export type { AccountDevice, DeviceRegistration };

const REQUEST_TIMEOUT_MS = 15_000;
const ROOM_ID = /^[A-Za-z0-9_-]{43}$/;
const KINDS = new Set(["desktop", "server", "cloud", "web"]);

/** The room in which a device listens for others of its account. */
export function createAccountRoom(): string {
  return toBase64Url(randomBytes(32));
}

/**
 * `signed-out`: the token is not accepted. `rejected`: the directory
 * understood and refused. `unreachable`: no usable answer; try again later.
 */
export type DirectoryFailure = "signed-out" | "rejected" | "unreachable";

export class DirectoryError extends Error {
  constructor(
    readonly reason: DirectoryFailure,
    /** The directory's own word for it, when it gave one. */
    readonly code?: string,
    options?: ErrorOptions,
  ) {
    super(`The device directory failed: ${code ?? reason}.`, options);
    this.name = "DirectoryError";
  }
}

/** What a registration signs. Its text is fixed in `docs/account-sync.md`. */
async function registrationBytes(options: {
  sub: string;
  id: string;
  time: string;
  body: string;
}) {
  const digest = await crypto.subtle.digest("SHA-256", utf8(options.body));
  return utf8(
    [
      "pine-device/1",
      options.sub,
      options.id,
      options.time,
      toBase64Url(new Uint8Array(digest)),
    ].join("\n"),
  );
}

/** Proves to the directory that this device holds the key it registers. */
export async function signRegistration(
  identity: Identity,
  options: { sub: string; body: string; now: number },
): Promise<Record<"X-Device-Time" | "X-Device-Signature", string>> {
  const time = String(options.now);
  const bytes = await registrationBytes({
    sub: options.sub,
    id: toDeviceId(identity.publicKey),
    time,
    body: options.body,
  });
  return {
    "X-Device-Time": time,
    "X-Device-Signature": toBase64Url(await sign(identity, bytes)),
  };
}

/** The directory's side of `signRegistration`, for stand-ins in tests. */
export async function verifyRegistration(options: {
  sub: string;
  id: string;
  time: string;
  signature: string;
  body: string;
}): Promise<boolean> {
  try {
    return await verify(
      fromBase64Url(options.id),
      await registrationBytes(options),
      fromBase64Url(options.signature),
    );
  } catch {
    return false;
  }
}

export interface DeviceDirectoryOptions {
  /** Aldine Account's address, which is also what its tokens are for. */
  origin: string;
  fetch: Fetch;
  /** `rejected` is a token the directory just refused. */
  accessToken(rejected?: string): Promise<string>;
  now?: () => number;
}

/** The devices of the signed-in account. Works in browsers and in Node. */
export class DeviceDirectory {
  constructor(private readonly options: DeviceDirectoryOptions) {}

  /** Entries that no key or address could belong to are left out. */
  async list(): Promise<AccountDevice[]> {
    const body = (await this.request("GET", "/api/devices")) as {
      devices?: unknown;
    } | null;
    if (!Array.isArray(body?.devices)) throw new DirectoryError("unreachable");
    return body.devices.flatMap((device) => readDevice(device) ?? []);
  }

  /**
   * Adds this device to the account, or updates what the account knows. One
   * that was removed is refused with the code `device_removed`, unless it may
   * `rejoin`: only because the person just asked for that on this device.
   */
  async register(
    identity: Identity,
    sub: string,
    device: Omit<DeviceRegistration, "id">,
    options: { rejoin?: boolean } = {},
  ): Promise<AccountDevice> {
    const id = toDeviceId(identity.publicKey);
    const registration: DeviceRegistration = { id, ...device };
    const body = JSON.stringify({
      ...registration,
      ...(options.rejoin ? { rejoin: true } : {}),
    });
    const now = (this.options.now ?? Date.now)();
    const saved = readDevice(
      await this.request("PUT", `/api/devices/${id}`, {
        body,
        headers: {
          "Content-Type": "application/json",
          ...(await signRegistration(identity, { sub, body, now })),
        },
      }),
    );
    if (saved?.id !== id) throw new DirectoryError("unreachable");
    return saved;
  }

  /** A device that is already gone counts as removed. */
  async remove(id: string): Promise<void> {
    try {
      await this.request("DELETE", `/api/devices/${encodeURIComponent(id)}`);
    } catch (error) {
      if (!(error instanceof DirectoryError && error.code === "not_found"))
        throw error;
    }
  }

  private async request(
    method: string,
    path: string,
    init: { body?: string; headers?: Record<string, string> } = {},
  ): Promise<unknown> {
    let token = await this.options.accessToken();
    let response = await this.send(method, path, token, init);
    if (response.status === 401) {
      await response.body?.cancel().catch(() => undefined);
      token = await this.options.accessToken(token);
      response = await this.send(method, path, token, init);
    }
    if (response.status === 204) return null;
    const body: unknown = await response.json().catch(() => undefined);
    if (response.ok) return body;
    const code = (body as { error?: { code?: unknown } } | undefined)?.error
      ?.code;
    throw new DirectoryError(
      response.status === 401
        ? "signed-out"
        : response.status >= 500 || response.status === 429
          ? "unreachable"
          : "rejected",
      typeof code === "string"
        ? code
        : response.status === 404
          ? "not_found"
          : undefined,
    );
  }

  private async send(
    method: string,
    path: string,
    token: string,
    init: { body?: string; headers?: Record<string, string> },
  ): Promise<Response> {
    try {
      return await this.options.fetch(
        `${this.options.origin.replace(/\/+$/, "")}${path}`,
        {
          method,
          headers: {
            Accept: "application/json",
            ...init.headers,
            Authorization: `Bearer ${token}`,
          },
          ...(init.body === undefined ? {} : { body: init.body }),
          cache: "no-store",
          // A redirect would carry the token to another address.
          redirect: "error",
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );
    } catch (error) {
      throw new DirectoryError("unreachable", undefined, { cause: error });
    }
  }
}

function readDevice(value: unknown): AccountDevice | undefined {
  if (!value || typeof value !== "object") return undefined;
  const device = value as Partial<AccountDevice>;
  try {
    if (
      typeof device.id !== "string" ||
      fromBase64Url(device.id).length !== PUBLIC_KEY_BYTES ||
      typeof device.name !== "string" ||
      typeof device.kind !== "string" ||
      !KINDS.has(device.kind)
    )
      return undefined;
  } catch {
    return undefined;
  }
  return {
    id: device.id,
    name: device.name,
    kind: device.kind,
    ...readHost(device.host),
    createdAt: Number(device.createdAt) || 0,
    lastSeenAt: Number(device.lastSeenAt) || 0,
  };
}

/** A device whose address makes no sense is listed, but not reachable. */
function readHost(host: unknown): Pick<AccountDevice, "host"> {
  const { room, signaling } = (host ?? {}) as Record<string, unknown>;
  if (typeof room !== "string" || !ROOM_ID.test(room)) return {};
  try {
    return { host: { room, signaling: normalizeSignaling(String(signaling)) } };
  } catch {
    return {};
  }
}
