import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { PineAttachment } from "../../shared/attachments";
import {
  DEVICE_CONVERSATION_STATUSES,
  DEVICE_PROTOCOL,
  type DeviceConnection,
  type DeviceConversations,
} from "../../shared/deviceConversations";
import { PINE_CLOUD_ID } from "../../shared/pineCloud";
import { CONVERSATIONS_PATH } from "../conversationFeed";
import type { DeviceLinks, DeviceUse } from "./deviceLinks";
import { MAX_TUNNEL_REQUEST_BYTES } from "./tunnel";

const SETTLE_MS = 100;
/** A list that ends while the device stays connected is asked for again. */
const READ_AGAIN_MS = 5_000;
const MAX_LINE_LENGTH = 4 * 1024 * 1024;
const MOST_CONVERSATIONS = 1_000;

const text = (limit: number) =>
  z.string().transform((value) => value.slice(0, limit));
/** It comes from another computer, so nothing about it is taken on trust. */
const conversationSchema = z.object({
  sessionId: z.string().min(1).max(200),
  projectId: z.string().min(1).max(200),
  projectName: text(200),
  title: text(500),
  updatedAt: z.string().max(50),
  status: z.enum(DEVICE_CONVERSATION_STATUSES).catch("idle"),
  parentSessionId: z.string().max(200).optional(),
});
const lineSchema = z.object({
  conversations: z.array(conversationSchema).max(MOST_CONVERSATIONS),
});
const kindSchema = z.enum(["desktop", "server", "cloud", "web"]);
const keptSchema = z.object({
  userId: z.string(),
  devices: z.array(
    z.object({
      deviceId: z.string(),
      name: z.string(),
      kind: kindSchema,
      canEmbed: z.enum(["yes", "no", "unknown"]),
      conversations: z.array(conversationSchema),
      listedAt: z.number().optional(),
    }),
  ),
});
type Kept = z.infer<typeof keptSchema>["devices"][number];
const uploadSchema = z.object({
  attachment: z.object({
    name: z.string(),
    path: z.string(),
    extension: z.string(),
    kind: z.literal("file"),
    size: z.number(),
    modifiedAt: z.string(),
  }),
});

interface Entry extends Kept {
  /** Follows the device's list for as long as anybody looks at it. */
  follower?: DeviceUse;
  /** Tabs that show it, by window and tab. */
  tabs: Map<string, DeviceUse>;
  reading?: AbortController;
  again?: ReturnType<typeof setTimeout>;
}

export interface DeviceConversationsOptions {
  links: DeviceLinks;
  userId: () => string | undefined;
  /** Keeps the last lists for when a device is away. */
  filePath: string;
  /** Keeps one user's pages apart from another's. */
  scope: string;
  onChange?: (devices: DeviceConversations[], clientIds: number[]) => void;
  settleMs?: number;
  now?: () => number;
}

/**
 * The conversations on the account's other devices, for the windows that list
 * them, and the connections their tabs hold.
 */
export class DeviceConversationsService {
  private readonly entries = new Map<string, Entry>();
  /** The file's content. */
  private saved = "";
  private readonly watchers = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private saving: Promise<void> = Promise.resolve();
  private loaded: Promise<void> | undefined;
  /** Whose lists `entries` are. */
  private ownerId: string | undefined;
  /** Told with each change; the desktop sends it to its windows. */
  onChange: DeviceConversationsOptions["onChange"];

  constructor(private readonly options: DeviceConversationsOptions) {
    this.onChange = options.onChange;
    options.links.onDevicesChanged = () => this.sync();
  }

  /** The window hears of changes from here on. */
  async list(clientId: number): Promise<DeviceConversations[]> {
    await this.load();
    this.watchers.add(clientId);
    this.sync();
    for (const { follower } of this.entries.values())
      if (follower?.state.state === "failed") follower.connect();
    void this.readNames();
    return this.view();
  }

  async hold(
    clientId: number,
    { deviceId, holder }: { deviceId: string; holder: string },
  ): Promise<DeviceConversations> {
    await this.load();
    if (!this.options.userId()) throw new Error("Nobody is signed in.");
    const key = tabKey(clientId, holder);
    let entry = this.entries.get(deviceId);
    if (!entry) {
      const device = (await this.options.links.others()).find(
        ({ id }) => id === deviceId,
      );
      if (!device) throw new Error("No such device.");
      entry = this.entries.get(deviceId) ?? this.add(device);
    }
    if (!entry.tabs.has(key)) {
      entry.tabs.set(
        key,
        this.options.links.connect(deviceId, () => this.changed()),
      );
      // The tab may have shown another device until now.
      this.releaseTabs((held, other) => held === key && other !== entry);
    }
    return this.viewOf(entry);
  }

  release(clientId: number, holder: string): void {
    this.releaseTabs((key) => key === tabKey(clientId, holder));
  }

  /** The window closed, or loads its page anew. */
  releaseClient(clientId: number): void {
    this.watchers.delete(clientId);
    this.releaseTabs((key) => key.startsWith(tabKey(clientId, "")));
  }

  retry(deviceId: string): void {
    const entry = this.entries.get(deviceId);
    const [tab] = entry?.tabs.values() ?? [];
    (tab ?? entry?.follower)?.connect();
  }

  /** A person uses a page of the device, which keeps Pine Cloud awake. */
  use(deviceId: string): void {
    const [tab] = this.entries.get(deviceId)?.tabs.values() ?? [];
    tab?.use();
  }

  /** Copies files to the device, for a draft that goes on there. */
  async sendFiles(
    deviceId: string,
    projectId: string,
    files: Array<{ name: string; read(): Promise<Uint8Array<ArrayBuffer>> }>,
  ): Promise<PineAttachment[]> {
    const entry = this.entries.get(deviceId);
    const [tab] = entry?.tabs.values() ?? [];
    const use = tab ?? entry?.follower;
    if (use?.state.state !== "connected")
      throw new Error("The device is not connected.");
    const attachments: PineAttachment[] = [];
    for (const file of files) {
      const body = await file.read();
      if (body.byteLength > MAX_TUNNEL_REQUEST_BYTES)
        throw new Error(`"${file.name}" is too large to send.`);
      const query = new URLSearchParams({ projectId, name: file.name });
      const answer = await use.handle(
        new Request(`https://device.invalid/api/upload?${query}`, {
          method: "POST",
          body,
        }),
        { wakes: true },
      );
      const { attachment } = uploadSchema.parse(await answer.json());
      if (!answer.ok || attachment.size !== body.byteLength)
        throw new Error(`"${file.name}" did not arrive.`);
      attachments.push(attachment);
    }
    return attachments;
  }

  origin(deviceId: string): string {
    return `${DEVICE_PROTOCOL}://${this.host(deviceId)}`;
  }

  /** Answers a frame of this app with the Pine of the device it is for. */
  async handle(request: Request): Promise<Response> {
    const { host } = new URL(request.url);
    for (const entry of this.entries.values()) {
      if (this.host(entry.deviceId) !== host) continue;
      const [tab] = entry.tabs.values();
      // Only a tab may show a device, however it came by the address.
      return tab ? tab.handle(request) : new Response(null, { status: 503 });
    }
    return new Response(null, { status: 404 });
  }

  close(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.watchers.clear();
    for (const entry of [...this.entries.values()]) this.drop(entry);
  }

  /** Lets a deleted file go before the process ends. */
  settled(): Promise<void> {
    return this.saving;
  }

  private host(deviceId: string): string {
    return createHash("sha256")
      .update(`${this.options.scope}\n${deviceId}`)
      .digest("hex")
      .slice(0, 32);
  }

  private releaseTabs(match: (key: string, entry: Entry) => boolean): void {
    for (const entry of this.entries.values())
      for (const [key, use] of [...entry.tabs])
        if (match(key, entry)) {
          entry.tabs.delete(key);
          this.options.links.disconnect(use);
        }
    this.sync();
  }

  private add({
    id,
    name,
    kind = id === PINE_CLOUD_ID ? "cloud" : undefined,
  }: {
    id: string;
    name: string;
    kind?: Kept["kind"];
  }): Entry {
    const entry: Entry = {
      deviceId: id,
      name,
      kind: kind ?? "desktop",
      canEmbed: "unknown",
      conversations: [],
      tabs: new Map(),
    };
    this.entries.set(id, entry);
    return entry;
  }

  private drop(entry: Entry): void {
    this.entries.delete(entry.deviceId);
    this.unfollow(entry);
    for (const use of entry.tabs.values()) this.options.links.disconnect(use);
    entry.tabs.clear();
  }

  /** Brings the devices in line with who is signed in and what is paired. */
  private sync(): void {
    const { links } = this.options;
    const userId = this.options.userId();
    if (!this.loaded) {
      // Signing out leaves nothing behind, also when nobody looked at it.
      if (!userId)
        this.saving = this.saving
          .then(() => rm(this.options.filePath, { force: true }))
          .catch(() => undefined);
      return;
    }
    if (userId !== this.ownerId) {
      // Tabs stay and say why; what was on the devices is not theirs to see.
      for (const entry of [...this.entries.values()]) {
        if (entry.tabs.size === 0) this.drop(entry);
        else {
          entry.conversations = [];
          entry.listedAt = undefined;
        }
      }
      this.ownerId = userId;
    }
    const paired = new Map(links.paired().map((host) => [host.id, host]));
    for (const host of paired.values())
      if (!this.entries.has(host.id)) this.add(host);
    for (const entry of [...this.entries.values()]) {
      if (!paired.has(entry.deviceId) && entry.tabs.size === 0) {
        this.drop(entry);
        continue;
      }
      const isFollowed =
        paired.has(entry.deviceId) &&
        (this.watchers.size > 0 || entry.tabs.size > 0);
      if (!isFollowed) this.unfollow(entry);
      else if (!entry.follower) this.follow(entry);
    }
    this.changed();
  }

  private follow(entry: Entry): void {
    const use = this.options.links.connect(
      entry.deviceId,
      (state) => {
        if (state.state === "connected") this.read(entry);
        else this.stopReading(entry);
        this.changed();
      },
      { isWanted: false },
    );
    entry.follower = use;
    // A tab may have it connected already.
    if (use.state.state === "connected") this.read(entry);
  }

  private unfollow(entry: Entry): void {
    this.stopReading(entry);
    const { follower } = entry;
    entry.follower = undefined;
    if (follower) this.options.links.disconnect(follower);
  }

  private stopReading(entry: Entry): void {
    clearTimeout(entry.again);
    entry.reading?.abort();
    entry.reading = undefined;
  }

  private read(entry: Entry): void {
    if (entry.reading || !entry.follower) return;
    const reading = new AbortController();
    entry.reading = reading;
    void this.readFrom(entry, entry.follower, reading.signal)
      .catch(() => undefined)
      .finally(() => {
        if (entry.reading !== reading) return;
        entry.reading = undefined;
        // An older Pine has no list, which trying again does not change.
        if (entry.canEmbed === "no") return;
        entry.again = setTimeout(() => {
          if (entry.follower?.state.state === "connected") this.read(entry);
        }, READ_AGAIN_MS);
        entry.again.unref?.();
      });
  }

  private async readFrom(
    entry: Entry,
    use: DeviceUse,
    signal: AbortSignal,
  ): Promise<void> {
    const answer = await use.handle(
      new Request(`https://device.invalid${CONVERSATIONS_PATH}`, { signal }),
    );
    if (signal.aborted)
      return void answer.body?.cancel().catch(() => undefined);
    if (answer.status === 404) {
      entry.canEmbed = "no";
      this.changed();
      return;
    }
    if (!answer.ok || !answer.body) return;
    const reader = answer.body.getReader();
    signal.addEventListener(
      "abort",
      () => void reader.cancel().catch(() => undefined),
      { once: true },
    );
    const decoder = new TextDecoder();
    let pending = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) return;
      const lines = (pending + decoder.decode(value, { stream: true })).split(
        "\n",
      );
      pending = lines.pop() ?? "";
      if (pending.length > MAX_LINE_LENGTH) {
        void reader.cancel().catch(() => undefined);
        return;
      }
      const latest = lines.filter(Boolean).at(-1);
      if (latest) this.take(entry, latest);
    }
  }

  private take(entry: Entry, line: string): void {
    const parsed = lineSchema.safeParse(JSON.parse(line));
    if (!parsed.success) return;
    entry.canEmbed = "yes";
    entry.conversations = parsed.data.conversations;
    entry.listedAt = (this.options.now ?? Date.now)();
    this.changed();
  }

  /** Names and kinds as the account has them; the last ones do meanwhile. */
  private async readNames(): Promise<void> {
    const devices = await this.options.links.others().catch(() => []);
    for (const { id, name, kind } of devices) {
      const entry = this.entries.get(id);
      if (entry) Object.assign(entry, { name, kind });
    }
    this.changed();
  }

  private view(): DeviceConversations[] {
    return [...this.entries.values()]
      .map((entry) => this.viewOf(entry))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  private viewOf(entry: Entry): DeviceConversations {
    const use = [...entry.tabs.values()][0] ?? entry.follower;
    const connection: DeviceConnection = use?.state ?? {
      state: "failed",
      problem: "offline",
    };
    const isNear =
      connection.state === "connected" || connection.state === "reconnecting";
    const cloud =
      entry.deviceId === PINE_CLOUD_ID
        ? this.options.links.cloud?.status
        : undefined;
    const isAsleep = cloud !== undefined && cloud.state !== "awake";
    return {
      deviceId: entry.deviceId,
      name: entry.name,
      kind: entry.kind,
      origin: this.origin(entry.deviceId),
      connection,
      canEmbed: entry.canEmbed,
      // What a device was doing when it went away says nothing about now. A
      // machine that sleeps runs nothing, but still has what it asked.
      conversations: isNear
        ? isAsleep
          ? entry.conversations.map((conversation) =>
              conversation.status === "running"
                ? { ...conversation, status: "idle" }
                : conversation,
            )
          : entry.conversations
        : entry.conversations.map((conversation) => ({
            ...conversation,
            status: conversation.status === "unread" ? "unread" : "idle",
          })),
      ...(entry.listedAt === undefined ? {} : { listedAt: entry.listedAt }),
      ...(cloud ? { cloud } : {}),
    };
  }

  private changed(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.save();
      if (this.watchers.size > 0)
        this.onChange?.(this.view(), [...this.watchers]);
    }, this.options.settleMs ?? SETTLE_MS);
    this.timer.unref?.();
  }

  private load(): Promise<void> {
    this.loaded ??= (async () => {
      this.ownerId = this.options.userId();
      try {
        this.saved = await readFile(this.options.filePath, "utf8");
        const kept = keptSchema.parse(JSON.parse(this.saved));
        if (kept.userId !== this.ownerId) return;
        const paired = new Set(this.options.links.paired().map(({ id }) => id));
        for (const device of kept.devices)
          if (paired.has(device.deviceId) && !this.entries.has(device.deviceId))
            this.entries.set(device.deviceId, {
              ...device,
              tabs: new Map(),
            });
      } catch {
        // Without the last lists, devices show theirs once connected.
      }
    })();
    return this.loaded;
  }

  private save(): void {
    const { filePath } = this.options;
    const paired = new Set(this.options.links.paired().map(({ id }) => id));
    const devices = [...this.entries.values()]
      .filter(({ deviceId }) => paired.has(deviceId))
      .map(
        ({
          deviceId,
          name,
          kind,
          canEmbed,
          conversations,
          listedAt,
        }): Kept => ({
          deviceId,
          name,
          kind,
          canEmbed,
          conversations,
          ...(listedAt === undefined ? {} : { listedAt }),
        }),
      );
    const content =
      this.ownerId && devices.length > 0
        ? JSON.stringify({ userId: this.ownerId, devices })
        : "";
    if (content === this.saved) return;
    this.saved = content;
    this.saving = this.saving
      .then(async () => {
        if (!content) return rm(filePath, { force: true });
        await mkdir(path.dirname(filePath), { recursive: true });
        const temporary = `${filePath}.${process.pid}.tmp`;
        await writeFile(temporary, content, { mode: 0o600 });
        await rename(temporary, filePath);
      })
      .catch(() => undefined);
  }
}

function tabKey(clientId: number, holder: string): string {
  return `${clientId}\n${holder}`;
}
