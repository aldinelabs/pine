import { createHash } from "node:crypto";
import {
  lstat,
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  CHUNK_BYTES,
  MOST_CHANGES_PER_COMMIT,
  MOST_TRANSFER_BYTES,
  SESSIONS_FOLDER,
  SyncError,
  type AccountCipher,
  type FileChange,
  type FileMeta,
  type RemoteFile,
  type SealedChunk,
  type SessionPlace,
  type SyncService,
} from "@pine/account-sync";

const PLACE_FILE = "place.json";
const LIST_FILE = "files.json";
const PREFIX = `${SESSIONS_FOLDER}/sessions/`;
/** Leaves room for what sealing adds. */
const BATCH_BYTES = MOST_TRANSFER_BYTES - 2 * 1024 * 1024;
const MOST_BATCH_CHUNKS = 256;
/** File sync commits to the same workspace, so being behind is ordinary. */
const COMMIT_ATTEMPTS = 40;
/**
 * A device renews its `running` well within this time. After it, the device
 * is taken to be gone, so its conversations are not out of reach for good.
 */
export const RUNNING_LASTS_MS = 15 * 60_000;
const PLACE_PATH = new RegExp(`^${PREFIX}[^/]+/${PLACE_FILE}$`);
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
// eslint-disable-next-line no-control-regex
const INVALID_NAME = /[<>:"\\|?*\u0000-\u001f]|[. ]$/;
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i;

export type SessionMoveFailure =
  /** Another device has the conversation. */
  | "not-here"
  /** It is no longer on its way to this device. */
  | "withdrawn"
  /** What the cloud holds is incomplete or was changed. */
  | "damaged"
  /** No room left in the cloud. */
  | "full"
  /** The device that has it works on it right now. */
  | "running"
  /** The last step may have happened; ask the cloud before going on. */
  | "unsettled"
  /** The workspace changed too often to commit. */
  | "busy";

export class SessionMoveError extends Error {
  constructor(
    readonly reason: SessionMoveFailure,
    message: string = reason,
  ) {
    super(message);
  }
}

/** What was retrieved; only this exact handover can be taken with it. */
export interface SessionHandover {
  from: string;
  since: number;
}

/** A version of a conversation as it was read, whoever has it. */
export interface SessionVersion {
  content: number;
  place: SessionPlace;
}

export interface SessionMoverOptions {
  workspaceId: string;
  deviceId: string;
  /** Tells other devices whose conversations these are. */
  deviceName?: string;
  service: SyncService;
  cipher: AccountCipher;
  /** Remembers what was read, so a start does not read the workspace again. */
  statePath?: string;
  now?: () => number;
}

export interface SessionTransferOptions {
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

interface KnownFile {
  meta: FileMeta;
  file: RemoteFile;
}

interface FileList {
  since: number;
  files: Record<string, { size: number; hash: string }>;
}

/** Whether the device that has the conversation works on it right now. */
export function isRunning(place: SessionPlace, now = Date.now()): boolean {
  return (
    place.state === "here" &&
    place.running !== undefined &&
    now - place.running < RUNNING_LASTS_MS
  );
}

/**
 * Keeps conversations in the workspace they belong to, for the account's
 * other devices to read, and hands them from one device to another.
 * `place.json` beside a conversation names the one device that may go on with
 * it, and every change of it is one atomic commit, so taking a
 * conversation over and taking it back never both succeed.
 */
export class SessionMover {
  private head = 0;
  private known = new Map<string, KnownFile>();
  /** Decoded places and lists, by name and content. */
  private readonly records = new Map<string, unknown>();
  private isLoaded = false;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: SessionMoverOptions) {}

  /**
   * Where the conversations of the workspace are, as the cloud has it now.
   * Undefined stands for a place that cannot be read.
   */
  places(): Promise<Map<string, SessionPlace | undefined>> {
    return this.run(async () => {
      await this.refresh();
      const found = [...this.known.values()].filter(({ meta }) =>
        PLACE_PATH.test(meta.path),
      );
      const unread = found
        .filter(({ meta }) => !this.records.has(recordId(meta)))
        .flatMap(({ file }) => file.chunks);
      const contents = new Map<string, Uint8Array>();
      for (let start = 0; start < unread.length; start += MOST_BATCH_CHUNKS)
        for (const [id, content] of await this.fetch(
          unread.slice(start, start + MOST_BATCH_CHUNKS),
        ).catch((error: unknown) => {
          // Read one by one below, to find the damaged one.
          if (error instanceof SessionMoveError)
            return new Map<string, Uint8Array>();
          throw error;
        }))
          contents.set(id, content);
      const places = new Map<string, SessionPlace | undefined>();
      for (const { meta } of found) {
        const id = meta.path.split("/")[2]!;
        try {
          const place = await this.readPlace(id, contents);
          if (place) places.set(id, place);
        } catch (error) {
          // One damaged conversation must not hide the others.
          if (!(error instanceof SessionMoveError)) throw error;
          places.set(id, undefined);
        }
      }
      return places;
    });
  }

  /** Undefined for a conversation that never left its device. */
  place(sessionId: string): Promise<SessionPlace | undefined> {
    return this.run(async () => {
      await this.refresh();
      return this.readPlace(sessionId);
    });
  }

  /**
   * Uploads a conversation and hands it over with the last commit. Until then
   * nothing changes for anyone. `beforeHandover` runs right before that
   * commit; once it ran, an `unsettled` failure leaves open who has it, and
   * `cancel` or `place` tells.
   */
  handOver(
    sessionId: string,
    directory: string,
    to: string,
    options: SessionTransferOptions & {
      beforeHandover?: () => Promise<void>;
    } = {},
  ): Promise<SessionPlace> {
    return this.run(async () => {
      const folder = folderOf(sessionId);
      const { deviceId } = this.options;
      await this.refresh();
      this.assertHere(await this.readPlace(sessionId));

      const { files, sources, changes } = await this.send(
        sessionId,
        directory,
        options,
      );

      const stillHere = async () =>
        this.assertHere(await this.readPlace(sessionId));
      for (
        let start = 0;
        start < changes.length;
        start += MOST_CHANGES_PER_COMMIT
      ) {
        options.signal?.throwIfAborted();
        await this.commit(
          changes.slice(start, start + MOST_CHANGES_PER_COMMIT),
          sources,
          stillHere,
        );
      }

      const since = await this.nextSince(sessionId);
      const place: SessionPlace = {
        state: "moving",
        from: deviceId,
        to,
        since,
        content: since,
      };
      const list: FileList = { since, files };
      /** The other device may have gone on with it before this one knows. */
      const isHandedOver = (now: SessionPlace | undefined) =>
        now?.state === "moving"
          ? now.since === since && now.from === deviceId
          : now?.deviceId === to && now.since > since;
      let handedOver: SessionPlace | undefined;
      const last = [
        await this.sealRecord(`${folder}${LIST_FILE}`, list, sources),
        await this.sealRecord(`${folder}${PLACE_FILE}`, place, sources),
      ];
      await this.upload(sources, { ...options, onProgress: undefined });
      options.signal?.throwIfAborted();
      await options.beforeHandover?.();
      try {
        await this.commit(last, sources, async () => {
          const now = await this.readPlace(sessionId);
          if (isHandedOver(now)) handedOver = now;
          this.assertHere(now);
        });
      } catch (error) {
        if (handedOver) return handedOver;
        if (error instanceof SessionMoveError && error.reason !== "busy")
          throw error;
        // The reply may be all that was lost.
        const current = await this.refresh().then(
          () => this.readPlace(sessionId),
          () => undefined,
        );
        if (current && isHandedOver(current)) return current;
        throw new SessionMoveError("unsettled", messageOf(error));
      }
      return place;
    });
  }

  /**
   * Puts the conversation as it is on this device beside the others, for all
   * devices to read. It stays this device's. What changed becomes visible at
   * once, with the last commit.
   */
  publish(
    sessionId: string,
    directory: string,
    options: SessionTransferOptions & { hasTasks?: boolean } = {},
  ): Promise<SessionPlace & { content: number }> {
    return this.run(async () => {
      const folder = folderOf(sessionId);
      await this.refresh();
      const before = await this.readPlace(sessionId);
      this.assertHere(before);
      const { files, sources, changes } = await this.send(
        sessionId,
        directory,
        options,
      );
      const stillHere = async () =>
        this.assertHere(await this.readPlace(sessionId));
      // Nothing refers to new files yet, so many of them may go ahead.
      const known = new Set(
        [...this.known.values()].map(({ file }) => file.key),
      );
      changes.sort(
        (a, b) => Number(known.has(a.key)) - Number(known.has(b.key)),
      );
      while (changes.length > MOST_CHANGES_PER_COMMIT - 2) {
        options.signal?.throwIfAborted();
        await this.commit(
          changes.splice(0, MOST_CHANGES_PER_COMMIT),
          sources,
          stillHere,
        );
      }
      const list = await this.readList(sessionId).catch(() => undefined);
      const isSame =
        changes.length === 0 &&
        before?.content !== undefined &&
        list?.since === before.content &&
        sameFiles(list.files, files);
      const since = isSame ? before.since : await this.nextSince(sessionId);
      const content = isSame ? before.content! : since;
      const place = this.placeHere(since, content, options.hasTasks);
      if (isSame && JSON.stringify(place) === JSON.stringify(before))
        return { ...place, content };
      if (!isSame)
        changes.push(
          await this.sealRecord(
            `${folder}${LIST_FILE}`,
            { since, files } satisfies FileList,
            sources,
          ),
        );
      changes.push(
        await this.sealRecord(`${folder}${PLACE_FILE}`, place, sources),
      );
      await this.upload(sources, { signal: options.signal });
      options.signal?.throwIfAborted();
      await this.commit(changes, sources, stillHere);
      return { ...place, content };
    });
  }

  /**
   * Tells the other devices that this one works on the conversation, so none
   * of them goes on with it. Does nothing for one the cloud does not have.
   */
  setRunning(
    sessionId: string,
    isRunning: boolean,
  ): Promise<SessionPlace | undefined> {
    return this.run(async () => {
      await this.refresh();
      const place = await this.readPlace(sessionId);
      this.assertHere(place);
      if (place?.state !== "here") return undefined;
      if (!isRunning && place.running === undefined) return place;
      const next: SessionPlace = { ...place };
      delete next.running;
      if (isRunning) next.running = (this.options.now ?? Date.now)();
      return this.writePlace(sessionId, next, async () =>
        this.assertHere(await this.readPlace(sessionId)),
      );
    });
  }

  /**
   * Reads the conversation as the cloud has it, whichever device it is on.
   * Undefined when the cloud has no version of it.
   */
  read(
    sessionId: string,
    directory: string,
    options: SessionTransferOptions = {},
  ): Promise<SessionVersion | undefined> {
    return this.run(async () => {
      await this.refresh();
      const place = await this.readPlace(sessionId);
      if (place?.content === undefined) return undefined;
      const { content } = place;
      await this.fetchFiles(sessionId, content, directory, options);
      return { content, place };
    });
  }

  /**
   * Makes this device the one that goes on, without asking the one that had
   * it. Only the exact version that was read here can be taken this way, and
   * not while the other device works on it. Throws `withdrawn` when somebody
   * was faster.
   */
  claim(
    sessionId: string,
    version: Pick<SessionVersion, "content">,
  ): Promise<SessionPlace> {
    return this.run(async () => {
      await this.refresh();
      const before = await this.readPlace(sessionId);
      if (before && this.isHere(before)) return before;
      const check = async () => {
        const place = await this.readPlace(sessionId);
        if (
          place?.state !== "here" ||
          place.content !== version.content ||
          place.since !== before?.since
        )
          throw new SessionMoveError("withdrawn");
        if (isRunning(place, (this.options.now ?? Date.now)()))
          throw new SessionMoveError("running");
      };
      await check();
      return this.setPlace(sessionId, check);
    });
  }

  /**
   * Takes a conversation back that this device handed over. Always commits,
   * so a handover whose reply was lost cannot take effect afterwards. The
   * result says who has the conversation.
   */
  cancel(sessionId: string): Promise<SessionPlace> {
    return this.run(async () => {
      const { deviceId } = this.options;
      await this.refresh();
      let taken: SessionPlace | undefined;
      const check = async () => {
        const place = await this.readPlace(sessionId);
        taken = place && ownerOf(place) !== deviceId ? place : undefined;
        if (taken) throw new SessionMoveError("not-here");
      };
      try {
        await check();
        return await this.setPlace(sessionId, check);
      } catch (error) {
        if (taken) return taken;
        throw error;
      }
    });
  }

  /**
   * Retrieves and checks a conversation on its way to this device. Files that
   * are there from an earlier attempt are kept.
   */
  retrieve(
    sessionId: string,
    directory: string,
    options: SessionTransferOptions = {},
  ): Promise<SessionHandover> {
    return this.run(async () => {
      await this.refresh();
      const place = await this.readPlace(sessionId);
      if (place?.state !== "moving" || place.to !== this.options.deviceId)
        throw new SessionMoveError("withdrawn");
      await this.fetchFiles(sessionId, place.since, directory, options);
      return { from: place.from, since: place.since };
    });
  }

  /**
   * Makes this device the one that goes on. Throws `withdrawn` when the
   * handover was taken back, also when it was made anew since then. Doing it
   * again after a lost reply is safe.
   */
  take(sessionId: string, handover: SessionHandover): Promise<SessionPlace> {
    return this.run(async () => {
      const { deviceId } = this.options;
      await this.refresh();
      let mine: SessionPlace | undefined;
      const check = async () => {
        const place = await this.readPlace(sessionId);
        if (place?.state === "here" && place.deviceId === deviceId) {
          mine = place;
          throw new SessionMoveError("not-here");
        }
        if (
          place?.state !== "moving" ||
          place.to !== deviceId ||
          place.from !== handover.from ||
          place.since !== handover.since
        )
          throw new SessionMoveError("withdrawn");
      };
      try {
        await check();
        return await this.setPlace(sessionId, check);
      } catch (error) {
        if (mine) return mine;
        throw error;
      }
    });
  }

  /** Removes the cloud's copy of a conversation deleted on this device. */
  remove(sessionId: string): Promise<void> {
    return this.run(async () => {
      const folder = folderOf(sessionId);
      await this.refresh();
      for (;;) {
        const place = await this.readPlace(sessionId);
        if (place && ownerOf(place) !== this.options.deviceId) return;
        const files = [...this.known.values()].filter(({ meta }) =>
          meta.path.startsWith(folder),
        );
        if (files.length === 0) return;
        // The place goes last, so an interruption leaves nothing unowned.
        files.sort(
          (a, b) =>
            Number(a.meta.path === `${folder}${PLACE_FILE}`) -
            Number(b.meta.path === `${folder}${PLACE_FILE}`),
        );
        await this.commit(
          files
            .slice(0, MOST_CHANGES_PER_COMMIT)
            .map(({ file }) => ({ key: file.key, file: null })),
          new Map(),
          async () => this.assertHere(await this.readPlace(sessionId)),
        );
      }
    });
  }

  /** One step at a time: they share what is known of the workspace. */
  private run<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /** Uploads what the cloud lacks of a conversation; commits nothing. */
  private async send(
    sessionId: string,
    directory: string,
    options: SessionTransferOptions,
  ): Promise<{
    files: FileList["files"];
    sources: Map<string, ChunkSource>;
    changes: FileChange[];
  }> {
    const folder = folderOf(sessionId);
    const names = await listFiles(directory);
    checkNames(names);
    const files: FileList["files"] = {};
    const changes: FileChange[] = [];
    const wanted = new Set([PLACE_FILE, LIST_FILE]);
    const sources = new Map<string, ChunkSource>();
    let total = 0;
    let done = 0;
    const scanned = [];
    for (const name of names) {
      options.signal?.throwIfAborted();
      const file = await this.scan(path.join(directory, name));
      scanned.push({ name, ...file });
      total += file.size;
    }
    options.onProgress?.(0, total);
    for (const { name, size, mtimeMs, hash, chunks, absolute } of scanned) {
      wanted.add(name);
      files[name] = { size, hash };
      chunks.forEach((id, index) => sources.set(id, { absolute, index }));
      const remotePath = `${folder}${name}`;
      const known = this.known.get(remotePath);
      if (known?.meta.hash === hash && sameList(known.file.chunks, chunks)) {
        done += size;
        options.onProgress?.(done, total);
        continue;
      }
      changes.push(
        await this.sealFile({ path: remotePath, size, mtimeMs, hash }, chunks),
      );
    }
    await this.upload(sources, {
      ...options,
      onProgress: (bytes) =>
        options.onProgress?.(Math.min(done + bytes, total), total),
    });
    for (const { meta, file } of this.known.values())
      if (
        meta.path.startsWith(folder) &&
        !wanted.has(meta.path.slice(folder.length))
      )
        changes.push({ key: file.key, file: null });
    return { files, sources, changes };
  }

  private async readList(sessionId: string): Promise<FileList | undefined> {
    const list = await this.readRecord<FileList>(
      `${folderOf(sessionId)}${LIST_FILE}`,
    );
    return list && isFileList(list) ? list : undefined;
  }

  private async fetchFiles(
    sessionId: string,
    content: number,
    directory: string,
    options: SessionTransferOptions,
  ): Promise<void> {
    const folder = folderOf(sessionId);
    const list = await this.readList(sessionId);
    if (list?.since !== content)
      throw new SessionMoveError("damaged", "The list of files is missing.");
    const names = Object.keys(list.files);
    checkNames(names);

    const wanted = [];
    let total = 0;
    for (const name of names) {
      const expected = list.files[name]!;
      const known = this.known.get(`${folder}${name}`);
      if (
        known?.meta.hash !== expected.hash ||
        known.meta.size !== expected.size ||
        known.file.chunks.length !== Math.ceil(expected.size / CHUNK_BYTES)
      )
        throw new SessionMoveError("damaged", `${name} is missing.`);
      total += expected.size;
      wanted.push({ name, ...expected, chunks: known.file.chunks });
    }
    await mkdir(directory, { recursive: true });
    const extra = new Set(await listFiles(directory));
    let done = 0;
    options.onProgress?.(0, total);
    const pending = [];
    for (const item of wanted) {
      options.signal?.throwIfAborted();
      const target = path.join(directory, item.name);
      extra.delete(item.name);
      if (await isSameFile(target, item)) done += item.size;
      else pending.push({ ...item, target });
    }
    for (const name of extra)
      await rm(path.join(directory, name), { force: true });
    options.onProgress?.(done, total);
    await this.download(pending, options.signal, (bytes) =>
      options.onProgress?.(done + bytes, total),
    );
  }

  private isHere(place: SessionPlace): boolean {
    return place.state === "here" && place.deviceId === this.options.deviceId;
  }

  private assertHere(place: SessionPlace | undefined): void {
    if (place && !this.isHere(place)) throw new SessionMoveError("not-here");
  }

  private placeHere(
    since: number,
    content: number | undefined,
    hasTasks = false,
  ): SessionPlace {
    const { deviceId, deviceName } = this.options;
    return {
      state: "here",
      deviceId,
      since,
      ...(content !== undefined ? { content } : {}),
      ...(deviceName ? { name: deviceName } : {}),
      ...(hasTasks ? { tasks: true as const } : {}),
    };
  }

  private async setPlace(
    sessionId: string,
    check: () => Promise<void>,
  ): Promise<SessionPlace> {
    const { content } = (await this.readPlace(sessionId)) ?? {};
    return this.writePlace(
      sessionId,
      this.placeHere(await this.nextSince(sessionId), content),
      check,
    );
  }

  private async writePlace(
    sessionId: string,
    place: SessionPlace,
    check: () => Promise<void>,
  ): Promise<SessionPlace> {
    const sources = new Map<string, ChunkSource>();
    const change = await this.sealRecord(
      `${folderOf(sessionId)}${PLACE_FILE}`,
      place,
      sources,
    );
    await this.upload(sources, {});
    await this.commit([change], sources, check);
    return place;
  }

  /** Later than what is there, also when the clocks of the devices differ. */
  private async nextSince(sessionId: string): Promise<number> {
    const place = await this.readPlace(sessionId);
    return Math.max((this.options.now ?? Date.now)(), (place?.since ?? 0) + 1);
  }

  private async readPlace(
    id: string,
    contents?: ReadonlyMap<string, Uint8Array>,
  ): Promise<SessionPlace | undefined> {
    const name = `${folderOf(id)}${PLACE_FILE}`;
    const value = await this.readRecord<SessionPlace>(name, contents);
    if (value === undefined) {
      // An unreadable place may be another device's; nobody may go on then.
      if (this.known.has(name)) throw new SessionMoveError("damaged");
      return undefined;
    }
    if (!isPlace(value)) throw new SessionMoveError("damaged");
    return value;
  }

  private async readRecord<T>(
    name: string,
    contents?: ReadonlyMap<string, Uint8Array>,
  ): Promise<T | undefined> {
    const known = this.known.get(name);
    if (!known) return undefined;
    const id = recordId(known.meta);
    if (this.records.has(id)) return this.records.get(id) as T;
    const parts: Uint8Array[] = [];
    for (const chunk of known.file.chunks)
      parts.push(
        contents?.get(chunk) ?? (await this.fetch([chunk])).get(chunk)!,
      );
    const content = Buffer.concat(parts);
    if (hashOf(content) !== known.meta.hash)
      throw new SessionMoveError("damaged", `${name} is damaged.`);
    let value: unknown;
    try {
      value = JSON.parse(content.toString("utf8"));
    } catch {
      throw new SessionMoveError("damaged", `${name} is damaged.`);
    }
    for (const old of this.records.keys())
      if (old.startsWith(`${name}\0`)) this.records.delete(old);
    this.records.set(id, value);
    return value as T;
  }

  private async sealRecord(
    name: string,
    value: unknown,
    sources: Map<string, ChunkSource>,
  ): Promise<FileChange> {
    const content = Buffer.from(JSON.stringify(value));
    const chunks: string[] = [];
    for (let at = 0; at < content.byteLength; at += CHUNK_BYTES) {
      const piece = content.subarray(at, at + CHUNK_BYTES);
      const id = await this.options.cipher.chunkId(
        this.options.workspaceId,
        piece,
      );
      chunks.push(id);
      sources.set(id, { content: piece });
    }
    return this.sealFile(
      {
        path: name,
        size: content.byteLength,
        mtimeMs: (this.options.now ?? Date.now)(),
        hash: hashOf(content),
      },
      chunks,
    );
  }

  private async sealFile(
    meta: FileMeta,
    chunks: string[],
  ): Promise<FileChange> {
    const { cipher, workspaceId } = this.options;
    const key = await cipher.fileKey(workspaceId, meta.path);
    return {
      key,
      file: {
        key,
        meta: await cipher.seal(
          `workspace/${workspaceId}/file/${key}`,
          new TextEncoder().encode(JSON.stringify(meta)),
        ),
        chunks,
      },
    };
  }

  /**
   * `check` runs again whenever others committed in between. That may also
   * have been this very commit, sent again after its reply was lost.
   */
  private async commit(
    changes: FileChange[],
    sources: Map<string, ChunkSource>,
    check: () => Promise<void>,
  ): Promise<void> {
    const { service, workspaceId } = this.options;
    for (let attempt = 0; attempt < COMMIT_ATTEMPTS; attempt++) {
      const base = this.head;
      const result = await service
        .commit(workspaceId, base, changes)
        .catch(fullError);
      switch (result.kind) {
        case "committed":
          // Reading it back also brings what this commit did.
          await this.refresh().catch(async (error: unknown) => {
            if (!(error instanceof SyncError)) throw error;
            await this.apply(changes);
          });
          return;
        case "behind":
          await this.refresh();
          if (this.isCommitted(changes)) return;
          await check();
          break;
        case "missing-chunks":
          await this.upload(sources, {}, result.chunks);
          break;
        case "full":
          throw new SessionMoveError("full");
      }
    }
    throw new SessionMoveError("busy");
  }

  /** Each sealing differs, so the same one can only be from this commit. */
  private isCommitted(changes: FileChange[]): boolean {
    const files = new Map(
      [...this.known.values()].map(({ file }) => [file.key, file]),
    );
    return changes.every(
      ({ key, file }) => files.get(key)?.meta === file?.meta,
    );
  }

  private async refresh(): Promise<void> {
    await this.load();
    const { service, workspaceId } = this.options;
    const { head, isComplete, changes } = await service.changes(
      workspaceId,
      this.head,
    );
    if (isComplete) this.known.clear();
    const isNew = isComplete || head !== this.head;
    await this.apply(changes);
    this.head = head;
    if (isNew) await this.save();
  }

  private async apply(changes: FileChange[]): Promise<void> {
    const { cipher, workspaceId } = this.options;
    const paths = new Map(
      [...this.known].map(([name, { file }]) => [file.key, name]),
    );
    for (const { key, file } of changes) {
      const before = paths.get(key);
      if (before !== undefined) this.known.delete(before);
      if (!file) continue;
      let meta: FileMeta;
      try {
        meta = JSON.parse(
          new TextDecoder().decode(
            await cipher.unseal(
              `workspace/${workspaceId}/file/${key}`,
              file.meta,
            ),
          ),
        ) as FileMeta;
      } catch {
        // A place that cannot be read counts as somebody else's.
        if (before === undefined) continue;
        this.known.set(before, {
          meta: { path: before, size: 0, mtimeMs: 0, hash: "" },
          file: { ...file, chunks: [] },
        });
        continue;
      }
      if (
        typeof meta.path !== "string" ||
        !meta.path.startsWith(PREFIX) ||
        (await cipher.fileKey(workspaceId, meta.path)) !== key
      )
        continue;
      this.known.set(meta.path, { meta, file });
    }
  }

  private async load(): Promise<void> {
    if (this.isLoaded) return;
    this.isLoaded = true;
    const { statePath, workspaceId, cipher } = this.options;
    if (!statePath) return;
    try {
      const state = JSON.parse(await readFile(statePath, "utf8")) as {
        workspaceId: string;
        keyId: string;
        head: number;
        files: KnownFile[];
      };
      if (state.workspaceId !== workspaceId || state.keyId !== cipher.keyId)
        return;
      this.known = new Map(state.files.map((file) => [file.meta.path, file]));
      this.head = state.head;
    } catch {
      // Without it everything is read again.
    }
  }

  private async save(): Promise<void> {
    const { statePath, workspaceId, cipher } = this.options;
    if (!statePath) return;
    await mkdir(path.dirname(statePath), { recursive: true });
    const temporary = `${statePath}.tmp`;
    await writeFile(
      temporary,
      JSON.stringify({
        workspaceId,
        keyId: cipher.keyId,
        head: this.head,
        files: [...this.known.values()],
      }),
    );
    await rename(temporary, statePath);
  }

  private async scan(absolute: string): Promise<ScannedFile> {
    const { cipher, workspaceId } = this.options;
    const hash = createHash("sha256");
    const chunks: string[] = [];
    let size = 0;
    const handle = await open(absolute, "r");
    try {
      const { mtimeMs } = await handle.stat();
      for (;;) {
        const piece = await readPiece(handle, size);
        if (piece.byteLength === 0) break;
        size += piece.byteLength;
        hash.update(piece);
        chunks.push(await cipher.chunkId(workspaceId, piece));
        if (piece.byteLength < CHUNK_BYTES) break;
      }
      return {
        absolute,
        size,
        mtimeMs: Math.round(mtimeMs),
        hash: hash.digest("base64url"),
        chunks,
      };
    } finally {
      await handle.close();
    }
  }

  private async upload(
    sources: Map<string, ChunkSource>,
    options: { signal?: AbortSignal; onProgress?: (bytes: number) => void },
    only?: string[],
  ): Promise<void> {
    const { service, cipher, workspaceId } = this.options;
    const ids = only ?? [...sources.keys()];
    let done = 0;
    for (let start = 0; start < ids.length; start += MOST_BATCH_CHUNKS) {
      options.signal?.throwIfAborted();
      const asked = ids.slice(start, start + MOST_BATCH_CHUNKS);
      const missing = await service.missingChunks(workspaceId, asked);
      let batch: SealedChunk[] = [];
      let bytes = 0;
      const send = async () => {
        if (batch.length === 0) return;
        options.signal?.throwIfAborted();
        await service.uploadChunks(workspaceId, batch).catch(fullError);
        done += bytes;
        options.onProgress?.(done);
        batch = [];
        bytes = 0;
      };
      for (const id of missing) {
        const source = sources.get(id);
        if (!source)
          throw new SessionMoveError("damaged", "A part is missing.");
        const content = await contentOf(source);
        if ((await cipher.chunkId(workspaceId, content)) !== id)
          throw new SessionMoveError("damaged", "A file changed meanwhile.");
        if (bytes + content.byteLength > BATCH_BYTES) await send();
        batch.push({
          id,
          data: await cipher.sealChunk(workspaceId, id, content),
        });
        bytes += content.byteLength;
      }
      await send();
    }
  }

  private async fetch(ids: string[]): Promise<Map<string, Uint8Array>> {
    const { service, cipher, workspaceId } = this.options;
    const contents = new Map<string, Uint8Array>();
    const left = new Set(ids);
    while (left.size > 0) {
      const chunks = await service
        .downloadChunks(workspaceId, [...left])
        .catch((error: unknown) => {
          if (error instanceof SyncError && error.message === "not_found")
            throw new SessionMoveError("damaged", "A part is missing.");
          throw error;
        });
      const before = left.size;
      for (const { id, data } of chunks) {
        if (!left.delete(id)) continue;
        try {
          contents.set(id, await cipher.unsealChunk(workspaceId, id, data));
        } catch (error) {
          throw new SessionMoveError("damaged", messageOf(error));
        }
      }
      if (left.size === before)
        throw new SessionMoveError("damaged", "A part is missing.");
    }
    return contents;
  }

  private async download(
    items: Array<{
      target: string;
      name: string;
      size: number;
      hash: string;
      chunks: string[];
    }>,
    signal: AbortSignal | undefined,
    onBytes: (bytes: number) => void,
  ): Promise<void> {
    let done = 0;
    // Artifact versions are many small files; they come in shared requests.
    let small = new Map<string, Uint8Array>();
    const fetchFrom = async (index: number) => {
      const ids = new Set<string>();
      for (let at = index, bytes = 0; at < items.length; at++) {
        const { size, chunks } = items[at]!;
        bytes += size;
        if (
          chunks.length > 1 ||
          bytes > BATCH_BYTES ||
          ids.size >= MOST_BATCH_CHUNKS
        )
          break;
        for (const id of chunks) ids.add(id);
      }
      small = await this.fetch([...ids]);
    };
    for (const [index, item] of items.entries()) {
      const partial = `${item.target}.part`;
      await mkdir(path.dirname(item.target), { recursive: true });
      const hash = createHash("sha256");
      const handle = await open(partial, "w");
      try {
        let written = 0;
        for (let start = 0; start < item.chunks.length; start += 3) {
          signal?.throwIfAborted();
          const ids = item.chunks.slice(start, start + 3);
          if (item.chunks.length === 1 && !small.has(ids[0]!))
            await fetchFrom(index);
          const contents =
            item.chunks.length === 1 ? small : await this.fetch(ids);
          for (const id of ids) {
            const content = contents.get(id)!;
            await handle.writeFile(content);
            hash.update(content);
            written += content.byteLength;
            done += content.byteLength;
            onBytes(done);
          }
        }
        if (written !== item.size || hash.digest("base64url") !== item.hash)
          throw new SessionMoveError("damaged", `${item.name} is damaged.`);
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(partial, item.target);
    }
  }
}

interface ScannedFile {
  absolute: string;
  size: number;
  mtimeMs: number;
  hash: string;
  chunks: string[];
}

type ChunkSource =
  { absolute: string; index: number } | { content: Uint8Array };

async function contentOf(source: ChunkSource): Promise<Uint8Array> {
  if ("content" in source) return source.content;
  const handle = await open(source.absolute, "r");
  try {
    return await readPiece(handle, source.index * CHUNK_BYTES);
  } finally {
    await handle.close();
  }
}

async function readPiece(
  handle: Awaited<ReturnType<typeof open>>,
  position: number,
): Promise<Buffer> {
  const buffer = Buffer.allocUnsafe(CHUNK_BYTES);
  let filled = 0;
  while (filled < buffer.byteLength) {
    const { bytesRead } = await handle.read(
      buffer,
      filled,
      buffer.byteLength - filled,
      position + filled,
    );
    if (bytesRead === 0) break;
    filled += bytesRead;
  }
  return buffer.subarray(0, filled);
}

/** Relative paths with forward slashes; links and the like are left out. */
async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(directory, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join("/"),
    )
    .sort();
}

async function isSameFile(
  target: string,
  expected: { size: number; hash: string },
): Promise<boolean> {
  try {
    const stats = await lstat(target);
    if (!stats.isFile() || stats.size !== expected.size) return false;
    const hash = createHash("sha256");
    const handle = await open(target, "r");
    try {
      for (let at = 0; ;) {
        const piece = await readPiece(handle, at);
        if (piece.byteLength === 0) break;
        hash.update(piece);
        at += piece.byteLength;
      }
    } finally {
      await handle.close();
    }
    return hash.digest("base64url") === expected.hash;
  } catch {
    return false;
  }
}

function folderOf(sessionId: string): string {
  if (!SESSION_ID.test(sessionId))
    throw new SessionMoveError("damaged", "The conversation id is not valid.");
  return `${PREFIX}${sessionId}/`;
}

/** Names from the cloud become paths here, so none may lead elsewhere. */
function checkNames(names: string[]): void {
  const folded = new Set<string>();
  for (const name of names) {
    const segments = name.split("/");
    if (
      name === PLACE_FILE ||
      name === LIST_FILE ||
      name.endsWith(".part") ||
      name !== name.normalize("NFC") ||
      segments.some(
        (segment) =>
          segment === "" ||
          segment === "." ||
          segment === ".." ||
          INVALID_NAME.test(segment) ||
          WINDOWS_DEVICE.test(segment) ||
          Buffer.byteLength(segment) > 200,
      )
    )
      throw new SessionMoveError("damaged", `${name} is not a valid name.`);
    const key = name.toLowerCase();
    if (folded.has(key))
      throw new SessionMoveError("damaged", `${name} is there twice.`);
    folded.add(key);
  }
}

function recordId(meta: FileMeta): string {
  return `${meta.path}\0${meta.hash}`;
}

function ownerOf(place: SessionPlace): string {
  return place.state === "here" ? place.deviceId : place.from;
}

function isPlace(value: unknown): value is SessionPlace {
  if (typeof value !== "object" || value === null) return false;
  const place = value as Record<string, unknown>;
  return (
    typeof place.since === "number" &&
    ["undefined", "number"].includes(typeof place.content) &&
    ["undefined", "number"].includes(typeof place.running) &&
    ["undefined", "string"].includes(typeof place.name) &&
    ((place.state === "here" && typeof place.deviceId === "string") ||
      (place.state === "moving" &&
        typeof place.from === "string" &&
        typeof place.to === "string"))
  );
}

function isFileList(value: FileList): boolean {
  return (
    typeof value.files === "object" &&
    value.files !== null &&
    Object.values(value.files).every(
      (file) =>
        typeof file?.hash === "string" &&
        Number.isSafeInteger(file.size) &&
        file.size >= 0,
    )
  );
}

function sameFiles(a: FileList["files"], b: FileList["files"]): boolean {
  const names = Object.keys(a);
  return (
    names.length === Object.keys(b).length &&
    names.every(
      (name) =>
        a[name]!.hash === b[name]?.hash && a[name]!.size === b[name].size,
    )
  );
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function hashOf(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("base64url");
}

/** Running out of room arrives in two ways. */
function fullError(error: unknown): never {
  if (error instanceof SyncError && error.message === "storage_full")
    throw new SessionMoveError("full");
  throw error;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
