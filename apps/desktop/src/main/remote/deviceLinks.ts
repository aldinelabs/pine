import { isHostListening, type Fetch } from "@pine/rc-protocol";
import type { AccountDevicesResult } from "../../shared/deviceLinks";
import type { AccountDevices } from "./accountDevices";
import { DeviceLink, type DeviceLinkState } from "./deviceLink";
import type { RemoteHost } from "./rcHost";
import type { RemoteControlStore } from "./rcStore";

export interface DeviceLinksOptions {
  store: RemoteControlStore;
  account: AccountDevices;
  host: Pick<RemoteHost, "checkMembers">;
  fetch: Fetch;
}

/** The account's devices as this computer sees them, and its way to them. */
export class DeviceLinks {
  private readonly open = new Set<DeviceLink>();

  constructor(private readonly options: DeviceLinksOptions) {}

  async devices(): Promise<AccountDevicesResult> {
    const { account, store, fetch } = this.options;
    const { userId } = account;
    if (!userId) return { status: "signed-out" };
    try {
      // So that a list opened right after signing in has this computer in it.
      await account.ensureRegistered().catch(() => undefined);
      const [devices, ownId] = await Promise.all([
        account.list(),
        account.ownId(),
      ]);
      return {
        status: "ready",
        devices: await Promise.all(
          devices.map(async (device) => ({
            ...device,
            isThisDevice: device.id === ownId,
            isPaired:
              store.host(device.id, userId) !== undefined ||
              store.device(device.id) !== undefined,
            isOnline:
              device.id === ownId ||
              (device.host !== undefined &&
                (await isHostListening({ ...device.host, fetch })) === true),
          })),
        ),
      };
    } catch {
      return { status: account.userId ? "failed" : "signed-out" };
    }
  }

  /** Takes a device out of the account, which ends its connections here. */
  async remove(id: string): Promise<AccountDevicesResult> {
    const { account, store, host } = this.options;
    await account.remove(id);
    await store.removeHost(id);
    for (const link of this.open) if (link.deviceId === id) link.recheck();
    await host.checkMembers().catch(() => undefined);
    return this.devices();
  }

  connect(id: string, onState: (state: DeviceLinkState) => void): DeviceLink {
    const link = new DeviceLink(id, { ...this.options, onState });
    this.open.add(link);
    link.connect();
    return link;
  }

  disconnect(link: DeviceLink): void {
    link.close();
    this.open.delete(link);
  }

  /** Someone signed in or out; what is open says so if it cannot go on. */
  accountChanged(): void {
    for (const link of this.open) link.recheck();
  }

  closeAll(): void {
    for (const link of this.open) link.close();
    this.open.clear();
  }
}
