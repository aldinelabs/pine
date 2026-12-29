import {
  DirectoryError,
  toDeviceId,
  type AccountDevice,
  type DeviceDirectory,
} from "@pine/rc-protocol";
import type { RemoteControlStore } from "./rcStore";

const REGISTER_INTERVAL_MS = 6 * 60 * 60_000;
const RETRY_MS = 60_000;

export interface AccountDevicesOptions {
  store: RemoteControlStore;
  directory: Pick<DeviceDirectory, "list" | "register" | "remove">;
  /** The signed-in person's id, or nothing while nobody is. */
  userId: () => string | undefined;
  /** Whether that person has the cloud features; without them, as signed out. */
  isOn?: () => boolean;
  name: string;
  kind: AccountDevice["kind"];
  /** Someone took this device out of the account. */
  onRemoved?: () => void;
  /** It was taken out and is back, so what was agreed to before is over. */
  onRenewed?: () => void;
  retryMs?: number;
}

/**
 * This device's place in the account's directory: it registers itself, with
 * the way to reach it while Remote Control is on, and says who else is in.
 */
export class AccountDevices {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private stopped = true;
  /** Registered since Pine started, so the directory should list it. */
  private isRegistered = false;
  private isTakenOut = false;
  /** The person did something here that brings a removed device back. */
  private mayRejoin = false;
  private lastUserId: string | undefined;
  private lastPersonId: string | undefined;

  constructor(private readonly options: AccountDevicesOptions) {}

  get userId(): string | undefined {
    return this.options.isOn?.() === false ? undefined : this.options.userId();
  }

  async ownId(): Promise<string> {
    return toDeviceId((await this.options.store.hostIdentity()).publicKey);
  }

  start(): void {
    this.stopped = false;
    this.lastUserId = this.userId;
    this.lastPersonId = this.options.userId();
    this.update();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  /** Someone signed in or out. Signing in adds this device, removed or not. */
  accountChanged(): void {
    // The cloud features coming back is nothing the person did here.
    const personId = this.options.userId();
    if (personId !== this.lastPersonId) this.mayRejoin = personId !== undefined;
    this.lastPersonId = personId;
    if (this.userId === this.lastUserId) return;
    this.lastUserId = this.userId;
    this.update();
  }

  /**
   * Tells the directory how this device is now; tries again when it cannot.
   * `rejoin` when the person turned Remote Control on here.
   */
  update({ rejoin = false } = {}): void {
    if (rejoin) this.mayRejoin = true;
    this.isTakenOut = false;
    this.isRegistered = false;
    this.refresh();
  }

  private refresh(): void {
    clearTimeout(this.timer);
    if (this.stopped || !this.userId) return;
    void this.register().then(
      () => this.again(REGISTER_INTERVAL_MS),
      () => this.again(this.options.retryMs ?? RETRY_MS),
    );
  }

  private again(delay: number): void {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      // Whoever took it out of the account does not want it back by itself.
      if (!this.isTakenOut) this.refresh();
    }, delay);
    this.timer.unref?.();
  }

  /** Before asking another device, which looks for this one in the list. */
  async ensureRegistered(): Promise<void> {
    if (!this.isRegistered) await this.register();
  }

  /** One after another, so the directory ends up with the latest. */
  private register(): Promise<void> {
    const pending = this.queue.then(() => this.registerNow());
    this.queue = pending.catch(() => undefined);
    return pending;
  }

  private async registerNow(): Promise<void> {
    const { store, directory, name, kind } = this.options;
    const userId = this.userId;
    if (!userId) return;
    const identity = await store.hostIdentity();
    const device = {
      name,
      kind,
      ...(store.enabled
        ? {
            host: {
              room: await store.accountRoom(),
              signaling: store.signaling,
            },
          }
        : {}),
    };
    const rejoin = this.mayRejoin;
    let saved: AccountDevice;
    try {
      saved = await directory.register(identity, userId, device, { rejoin });
    } catch (error) {
      if (
        error instanceof DirectoryError &&
        error.code === "device_removed" &&
        this.userId === userId
      )
        this.takenOut();
      throw error;
    }
    if (this.userId !== userId) return;
    this.mayRejoin = false;
    const before = store.membership;
    this.isRegistered = true;
    this.isTakenOut = false;
    if (before?.userId === userId && before.createdAt === saved.createdAt)
      return;
    await store.setMembership({ userId, createdAt: saved.createdAt });
    if (before?.userId === userId) this.options.onRenewed?.();
  }

  async list(): Promise<AccountDevice[]> {
    const devices = await this.options.directory.list();
    const ownId = await this.ownId();
    if (!this.isRegistered || devices.some(({ id }) => id === ownId))
      return devices;
    // Registering tells whether someone took it out, or the entry just went.
    this.isRegistered = false;
    await this.register().catch(() => undefined);
    return this.isTakenOut ? devices : this.options.directory.list();
  }

  private takenOut(): void {
    this.isRegistered = false;
    this.isTakenOut = true;
    this.options.onRemoved?.();
  }

  /** The device's entry if it is in the account now, and not this device. */
  async member(id: string): Promise<AccountDevice | undefined> {
    if (id === (await this.ownId())) return undefined;
    return (await this.list()).find((device) => device.id === id);
  }

  remove(id: string): Promise<void> {
    return this.options.directory.remove(id);
  }

  /** The person is about to sign out: the others need not list it any more. */
  async leave(): Promise<void> {
    clearTimeout(this.timer);
    this.isRegistered = false;
    await this.queue;
    await this.options.directory.remove(await this.ownId());
  }
}
