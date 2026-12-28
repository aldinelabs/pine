import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  createAccountRoom,
  exportIdentity,
  fingerprint,
  fromBase64Url,
  generateIdentity,
  importIdentity,
  toBase64Url,
  type Identity,
} from "@pine/rc-protocol";
import { z } from "zod";

/** The service that introduces devices to this computer. */
export const DEFAULT_SIGNALING_ORIGIN = "https://api.aldine.cn";
/** Where devices open Pine; the page is served from here. */
export const DEFAULT_PAGE_ORIGIN = "https://rc.aldine.cn";
const MAX_DEVICES = 20;

/**
 * Which account a device was in when it was agreed to. The directory gives a
 * device that was removed and came back another `createdAt`.
 */
const membershipSchema = z.object({
  userId: z.string().min(1),
  createdAt: z.number(),
});

const deviceSchema = z.object({
  /** The device's public key, base64url. It is also the device's id. */
  id: z.string().min(1),
  name: z.string().max(100),
  /** Secret the device and this computer derive the device's room from. */
  roomSecret: z.string().min(1),
  pairedAt: z.number(),
  lastSeenAt: z.number().optional(),
  /** Present when it paired as a device of the account rather than by QR code. */
  account: membershipSchema.optional(),
});

/** Another computer that this one may open. */
const hostSchema = z.object({
  /** Its public key, base64url. */
  id: z.string().min(1),
  name: z.string().max(100),
  signaling: z.string().min(1),
  roomSecret: z.string().min(1),
  userId: z.string().min(1),
});

const storedSchema = z.object({
  enabled: z.boolean().default(false),
  signaling: z.string().default(DEFAULT_SIGNALING_ORIGIN),
  identity: z
    .object({ publicKey: z.string().min(1), privateKey: z.string().min(1) })
    .optional(),
  devices: z.array(deviceSchema).default([]),
  /** Where other devices of the account find this one; new each time it is on. */
  accountRoom: z.string().optional(),
  /** This device's own entry in the account's directory, as last registered. */
  membership: membershipSchema.optional(),
  hosts: z.array(hostSchema).default([]),
  /** Turned off because this device was taken out of the account. */
  takenOut: z.boolean().optional(),
});
type Stored = z.infer<typeof storedSchema>;

export type PairedDevice = z.infer<typeof deviceSchema>;
export type LinkedHost = z.infer<typeof hostSchema>;
export type AccountMembership = z.infer<typeof membershipSchema>;

/**
 * Remote Control's state on this computer: whether it is on, this computer's
 * long-term key, and the devices paired with it. The private key and each
 * device's room secret sit in a file only the user can read, as the browser
 * access password does.
 */
export class RemoteControlStore {
  private stored: Stored = storedSchema.parse({});
  private identity: Identity | undefined;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<void> {
    try {
      this.stored = storedSchema.parse(
        JSON.parse(await readFile(this.filePath, "utf8")),
      );
    } catch {
      this.stored = storedSchema.parse({});
    }
  }

  get enabled(): boolean {
    return this.stored.enabled;
  }

  get signaling(): string {
    // Lets a self-hosted or local signaling service stand in.
    return process.env.PINE_RC_SIGNALING || this.stored.signaling;
  }

  devices(): PairedDevice[] {
    return this.stored.devices.map((device) => ({ ...device }));
  }

  /** This computer's key, made on first use. */
  async hostIdentity(): Promise<Identity> {
    if (this.identity) return this.identity;
    if (this.stored.identity) {
      try {
        this.identity = await importIdentity(this.stored.identity, true);
        return this.identity;
      } catch {
        // An unreadable key is replaced; every device must pair again.
        await this.update((stored) => ({
          ...stored,
          devices: [],
          hosts: [],
        }));
      }
    }
    const identity = await generateIdentity(true);
    this.identity = identity;
    const exported = await exportIdentity(identity);
    await this.update((stored) => ({ ...stored, identity: exported }));
    return identity;
  }

  /** Short text to compare with what the device shows. */
  async hostFingerprint(): Promise<string> {
    return fingerprint((await this.hostIdentity()).publicKey);
  }

  setEnabled(enabled: boolean): Promise<void> {
    return this.update((stored) => ({
      ...stored,
      enabled,
      takenOut: undefined,
      ...(enabled ? {} : { accountRoom: undefined }),
    }));
  }

  get isTakenOut(): boolean {
    return this.stored.takenOut === true;
  }

  /**
   * Someone took this device out of the account: it lets nobody in any more,
   * and whoever could connect has to be agreed to again.
   */
  takeOut(): Promise<void> {
    return this.update((stored) => ({
      ...stored,
      enabled: false,
      ...(stored.enabled || stored.takenOut ? { takenOut: true } : {}),
      accountRoom: undefined,
      membership: undefined,
      devices: [],
      hosts: [],
    }));
  }

  /** The room for devices of the account that are not paired yet. */
  async accountRoom(): Promise<string> {
    if (!this.stored.accountRoom)
      await this.update((stored) => ({
        ...stored,
        accountRoom: stored.accountRoom ?? createAccountRoom(),
      }));
    return this.stored.accountRoom!;
  }

  get membership(): AccountMembership | undefined {
    return this.stored.membership;
  }

  setMembership(membership: AccountMembership | undefined): Promise<void> {
    return this.update((stored) => ({ ...stored, membership }));
  }

  host(id: string, userId: string): LinkedHost | undefined {
    return this.stored.hosts.find(
      (host) => host.id === id && host.userId === userId,
    );
  }

  hosts(userId: string): LinkedHost[] {
    return this.stored.hosts.filter((host) => host.userId === userId);
  }

  saveHost(host: LinkedHost): Promise<void> {
    return this.update((stored) => ({
      ...stored,
      hosts: [
        ...stored.hosts.filter(({ id }) => id !== host.id),
        { ...host, name: host.name.slice(0, 100) },
      ],
    }));
  }

  removeHost(id: string): Promise<void> {
    return this.update((stored) => ({
      ...stored,
      hosts: stored.hosts.filter((host) => host.id !== id),
    }));
  }

  /**
   * Forgets everything that was agreed to within an account, except within
   * `keep`. Devices paired by QR code stay.
   */
  async forgetAccounts(keep?: string): Promise<void> {
    const { devices, hosts } = this.stored;
    if (
      devices.every(({ account }) => !account || account.userId === keep) &&
      hosts.every(({ userId }) => userId === keep)
    )
      return;
    await this.update((stored) => ({
      ...stored,
      devices: stored.devices.filter(
        ({ account }) => !account || account.userId === keep,
      ),
      hosts: stored.hosts.filter(({ userId }) => userId === keep),
    }));
  }

  isKnown(publicKey: Uint8Array): boolean {
    const id = toBase64Url(publicKey);
    return this.stored.devices.some((device) => device.id === id);
  }

  device(id: string): PairedDevice | undefined {
    return this.stored.devices.find((device) => device.id === id);
  }

  /** A device that is already paired is replaced, so pairing again resets it. */
  async addDevice(
    publicKey: Uint8Array,
    name: string,
    roomSecret: Uint8Array,
    now: number,
    account?: AccountMembership,
  ): Promise<PairedDevice> {
    const device: PairedDevice = {
      id: toBase64Url(publicKey),
      name: name.slice(0, 100),
      roomSecret: toBase64Url(roomSecret),
      pairedAt: now,
      ...(account ? { account } : {}),
    };
    await this.update((stored) => {
      const others = stored.devices.filter((entry) => entry.id !== device.id);
      if (others.length >= MAX_DEVICES)
        throw new Error("Too many paired devices. Remove one first.");
      return { ...stored, devices: [...others, device] };
    });
    return device;
  }

  async rename(id: string, name: string): Promise<void> {
    await this.update((stored) => ({
      ...stored,
      devices: stored.devices.map((device) =>
        device.id === id ? { ...device, name: name.slice(0, 100) } : device,
      ),
    }));
  }

  async touch(id: string, now: number): Promise<void> {
    await this.update((stored) => ({
      ...stored,
      devices: stored.devices.map((device) =>
        device.id === id ? { ...device, lastSeenAt: now } : device,
      ),
    }));
  }

  /** The device can no longer connect; its room secret is forgotten. */
  async removeDevice(id: string): Promise<void> {
    await this.update((stored) => ({
      ...stored,
      devices: stored.devices.filter((device) => device.id !== id),
    }));
  }

  roomSecret(id: string): Uint8Array | undefined {
    const device = this.device(id);
    return device ? fromBase64Url(device.roomSecret) : undefined;
  }

  /** Changes are applied one after another and only kept once written. */
  private update(change: (stored: Stored) => Stored): Promise<void> {
    const run = async () => {
      const next = change(this.stored);
      await this.save(next);
      this.stored = next;
    };
    const pending = this.queue.then(run);
    this.queue = pending.catch(() => undefined);
    return pending;
  }

  private async save(next: Stored): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(next)}\n`, { mode: 0o600 });
    await chmod(temporary, 0o600);
    await rename(temporary, this.filePath);
  }
}
