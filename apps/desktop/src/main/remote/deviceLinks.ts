import {
  isHostListening,
  type AccountDevice,
  type Fetch,
} from "@pine/rc-protocol";
import type { AccountDevicesResult } from "../../shared/deviceLinks";
import type { AccountDevices } from "./accountDevices";
import {
  DeviceLink,
  type DeviceLinkState,
  type DeviceRoute,
  type DeviceRouteFactory,
} from "./deviceLink";
import type { RemoteHost } from "./rcHost";
import type { RemoteControlStore } from "./rcStore";

export interface DeviceLinksOptions {
  store: RemoteControlStore;
  account: AccountDevices;
  host: Pick<RemoteHost, "checkMembers">;
  fetch: Fetch;
  /** How to reach a device; over WebRTC unless something else is given. */
  route?: DeviceRouteFactory;
}

interface SharedRoute {
  route: DeviceRoute;
  uses: Set<DeviceUse>;
}

/** One user of the connection to a device, such as a tab or a window. */
export class DeviceUse {
  constructor(
    readonly deviceId: string,
    /** Whether a person wants to see the device, rather than Pine itself. */
    readonly isWanted: boolean,
    private readonly route: DeviceRoute,
    readonly onState: (state: DeviceLinkState) => void,
  ) {}

  get state(): DeviceLinkState {
    return this.route.state;
  }

  /** Tries again; asks to be let in only for a person. */
  connect(): void {
    this.route.connect({ ask: this.isWanted });
  }

  handle(request: Request): Promise<Response> {
    return this.route.handle(request);
  }
}

/**
 * The account's devices as this computer sees them, and its way to them. A
 * device takes one connection from this computer, so all that look at it
 * share that one; it ends with the last of them.
 */
export class DeviceLinks {
  private readonly shared = new Map<string, SharedRoute>();
  /** Devices were agreed to, forgotten, or the account changed. */
  onDevicesChanged: () => void = () => undefined;

  constructor(private readonly options: DeviceLinksOptions) {}

  /** The devices this computer was let in to, by the account's list. */
  paired(): Array<{ id: string; name: string }> {
    const { store, account } = this.options;
    return account.userId ? store.hosts(account.userId) : [];
  }

  /** Every device of the account but this one. */
  async others(): Promise<AccountDevice[]> {
    const { account } = this.options;
    if (!account.userId) return [];
    const ownId = await account.ownId();
    return (await account.list()).filter(({ id }) => id !== ownId);
  }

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
              this.shared.get(device.id)?.route.state.state === "connected" ||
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
    this.shared.get(id)?.route.recheck();
    this.onDevicesChanged();
    await host.checkMembers().catch(() => undefined);
    return this.devices();
  }

  /**
   * Looks at a device. `isWanted` when a person does: only then may someone
   * be asked there to let this computer in.
   */
  connect(
    id: string,
    onState: (state: DeviceLinkState) => void,
    { isWanted = true }: { isWanted?: boolean } = {},
  ): DeviceUse {
    const shared = this.shared.get(id) ?? this.open(id);
    const use = new DeviceUse(id, isWanted, shared.route, onState);
    shared.uses.add(use);
    use.connect();
    return use;
  }

  disconnect(use: DeviceUse): void {
    const shared = this.shared.get(use.deviceId);
    if (!shared?.uses.delete(use)) return;
    if (shared.uses.size === 0) {
      this.shared.delete(use.deviceId);
      shared.route.close();
      return;
    }
    // Nobody waits any more for what is being asked there.
    const { state } = shared.route.state;
    if (
      use.isWanted &&
      ![...shared.uses].some(({ isWanted }) => isWanted) &&
      state !== "connected" &&
      state !== "reconnecting"
    )
      shared.route.recheck();
  }

  private open(id: string): SharedRoute {
    const uses = new Set<DeviceUse>();
    const make: DeviceRouteFactory =
      this.options.route ??
      ((deviceId, events) =>
        new DeviceLink(deviceId, { ...this.options, ...events }));
    const shared: SharedRoute = {
      uses,
      route: make(id, {
        onState: (state) => {
          for (const use of [...uses]) use.onState(state);
          if (state.state === "connected" || state.state === "failed")
            this.onDevicesChanged();
        },
        isBackground: () => ![...uses].some(({ isWanted }) => isWanted),
      }),
    };
    this.shared.set(id, shared);
    return shared;
  }

  /** Someone signed in or out; what is open says so if it cannot go on. */
  accountChanged(): void {
    for (const { route } of this.shared.values()) route.recheck();
    this.onDevicesChanged();
  }

  closeAll(): void {
    for (const { route } of this.shared.values()) route.close();
    this.shared.clear();
  }
}
