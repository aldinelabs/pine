import {
  verifyRegistration,
  type AccountDevice,
  type Fetch,
} from "@pine/rc-protocol";

/**
 * A small in-memory stand-in for the account service's device directory. Its
 * tokens are the accounts' ids, and it checks registrations as the real one
 * does.
 */
export class FakeDirectory {
  readonly origin = "https://account.test";
  readonly accounts = new Map<string, Map<string, AccountDevice>>();
  isReachable = true;
  private readonly removed = new Set<string>();
  private clock = 1_000;

  devices(userId: string): Map<string, AccountDevice> {
    let devices = this.accounts.get(userId);
    if (!devices) {
      devices = new Map();
      this.accounts.set(userId, devices);
    }
    return devices;
  }

  readonly fetch: Fetch = async (input, init) => {
    if (!this.isReachable) throw new TypeError("fetch failed");
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    const sub = headers.get("Authorization")?.replace(/^Bearer /, "");
    if (url.origin !== this.origin || !sub)
      return failure(401, "invalid_token");
    const devices = this.devices(sub);
    if (url.pathname === "/api/devices")
      return Response.json({ devices: [...devices.values()] });
    const id = decodeURIComponent(url.pathname.split("/").at(-1)!);
    if (init?.method === "DELETE") {
      if (devices.delete(id)) this.removed.add(`${sub} ${id}`);
      return new Response(null, { status: 204 });
    }
    const body = init?.body as string;
    const isGenuine = await verifyRegistration({
      sub,
      id,
      time: headers.get("X-Device-Time") ?? "",
      signature: headers.get("X-Device-Signature") ?? "",
      body,
    });
    if (!isGenuine) return failure(403, "invalid_signature");
    const { rejoin, ...registration } = JSON.parse(body) as AccountDevice & {
      rejoin?: boolean;
    };
    if (this.removed.has(`${sub} ${id}`) && !rejoin)
      return failure(410, "device_removed");
    this.removed.delete(`${sub} ${id}`);
    const now = (this.clock += 1);
    const device = {
      ...registration,
      id,
      createdAt: devices.get(id)?.createdAt ?? now,
      lastSeenAt: now,
    };
    devices.set(id, device);
    return Response.json(device);
  };
}

function failure(status: number, code: string): Response {
  return Response.json({ error: { code } }, { status });
}
