import { createHash } from "node:crypto";
import {
  constants,
  copyFile,
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { z } from "zod";
import {
  attachmentFilePaths,
  parseAttachmentMessage,
} from "../../shared/attachments";
import {
  PINE_SESSION_MOVED_ENTRY,
  pathAfterMoves,
  sessionMovesOf,
  type MovedPlace,
  type SessionMove,
} from "../../shared/movedSessions";
import { projectSessionDirectory } from "../../shared/sessionPaths";
import {
  artifactStoreRoot,
  exportVersions,
  importVersion,
} from "../artifactVersions";
import type { ProjectDataPaths } from "../projects/projectRepository";
import { sideChatsDirectory } from "../sideChats";

const INFO_FILE = "conversation.json";
export const LIVE_CONTEXT_DIRECTORY = "live-context";
/** Larger attachments stay behind; the message still names them. */
const MOST_ATTACHMENT_BYTES = 200 * 1024 * 1024;
/**
 * Conversations only grow at their end. In parts of about this size, one more
 * turn sends the last part again and not all of it.
 */
const PART_BYTES = 256 * 1024;
const compress = promisify(gzip);
const decompress = promisify(gunzip);

const FileName = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/);
const SessionFileName = FileName.regex(/\.jsonl$/);
const SessionId = z.uuid();
const Device = z.object({ name: z.string(), platform: z.string() });

const InfoSchema = z.object({
  version: z.literal(1),
  device: Device,
  /** The working directory there. */
  cwd: z.string().min(1),
  folders: z.array(z.object({ id: z.string(), path: z.string().min(1) })),
  /** The moved conversation first, then its sub-sessions. */
  sessions: z
    .array(
      z.object({
        id: SessionId,
        name: SessionFileName,
        /** How many parts it comes in; without it, in one plain file. */
        parts: z.number().int().positive().optional(),
        sideChats: z.array(SessionFileName),
        liveContext: z.array(FileName),
      }),
    )
    .min(1),
  attachments: z.array(
    z.object({ file: FileName, name: z.string().min(1), path: z.string() }),
  ),
  versions: z.array(
    z.object({
      file: FileName,
      metadata: z.object({
        kind: z.enum(["submission", "backup"]),
        sessionId: SessionId,
        path: z.string(),
        time: z.number(),
        toolCallId: z.string().optional(),
        backupId: z.string().optional(),
      }),
    }),
  ),
});
type PackageInfo = z.infer<typeof InfoSchema>;

/** One side of a move: a project as this device has it. */
export interface PackagePlace {
  device: SessionMove["from"];
  dataPaths: ProjectDataPaths;
  /** The project's default folder. */
  cwd: string;
  /** The folders by the id they have in the workspace. */
  folders: ReadonlyArray<{ id: string; path: string }>;
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
}

async function namesIn(directory: string): Promise<string[]> {
  try {
    return await readdir(directory);
  } catch (error) {
    if (isMissing(error)) return [];
    throw error;
  }
}

export async function headerIdOf(file: string): Promise<string | undefined> {
  const handle = await open(file, "r");
  try {
    for await (const line of handle.readLines()) {
      const header = JSON.parse(line) as { type?: unknown; id?: unknown };
      return header.type === "session" && typeof header.id === "string"
        ? header.id
        : undefined;
    }
    return undefined;
  } catch {
    return undefined;
  } finally {
    await handle.close().catch(() => undefined);
  }
}

/** Where these sessions are stored, whether or not the project is open. */
export async function findSessionFiles(
  sessionsRoot: string,
  ids: ReadonlySet<string>,
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  for (const directory of (await namesIn(sessionsRoot)).sort())
    for (const name of (
      await namesIn(path.join(sessionsRoot, directory)).catch(() => [])
    ).sort()) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(sessionsRoot, directory, name);
      const id = await headerIdOf(file);
      if (id && ids.has(id) && !found.has(id)) found.set(id, file);
    }
  return found;
}

/** Whole lines, so that a part never changes once another one follows it. */
function partsOf(text: string): string[] {
  const parts: string[] = [];
  let part: string[] = [];
  let size = 0;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    part.push(`${line}\n`);
    size += line.length + 1;
    if (size < PART_BYTES) continue;
    parts.push(part.join(""));
    part = [];
    size = 0;
  }
  if (part.length > 0) parts.push(part.join(""));
  return parts;
}

function partFile(directory: string, id: string, index: number): string {
  return path.join(directory, "sessions", `${id}.${index + 1}.jsonl.gz`);
}

async function writeParts(
  directory: string,
  id: string,
  text: string,
): Promise<number> {
  const parts = partsOf(text);
  await mkdir(path.join(directory, "sessions"), { recursive: true });
  for (const [index, part] of parts.entries())
    await writeFile(partFile(directory, id, index), await compress(part));
  return parts.length;
}

async function readTranscript(
  directory: string,
  { id, parts }: PackageInfo["sessions"][number],
): Promise<string> {
  if (parts === undefined)
    return readFile(path.join(directory, "sessions", `${id}.jsonl`), "utf8");
  const texts: string[] = [];
  for (let index = 0; index < parts; index += 1)
    texts.push(
      (
        await decompress(await readFile(partFile(directory, id, index)))
      ).toString("utf8"),
    );
  return texts.join("");
}

export function entriesOf(text: string): Array<Record<string, unknown>> {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

function userText(entry: Record<string, unknown>): string | undefined {
  const message = entry.message as
    { role?: unknown; content?: unknown } | undefined;
  if (entry.type !== "message" || message?.role !== "user") return undefined;
  if (typeof message.content === "string") return message.content;
  return Array.isArray(message.content)
    ? message.content
        .map((block: { type?: unknown; text?: unknown }) =>
          block.type === "text" && typeof block.text === "string"
            ? block.text
            : "",
        )
        .join("")
    : undefined;
}

/** The files a conversation's messages attached, where they are now. */
function attachedFiles(entries: Array<Record<string, unknown>>): string[] {
  const moves = sessionMovesOf(entries);
  return entries.flatMap((entry, index) => {
    const text = userText(entry);
    if (text === undefined) return [];
    const later = moves
      .filter((item) => item.index > index)
      .map(({ move }) => move);
    return attachmentFilePaths(parseAttachmentMessage(text).attachments).map(
      (file) => pathAfterMoves(file, later),
    );
  });
}

function contains(folder: string, file: string): boolean {
  const relative = path.relative(folder, file);
  return (
    relative === "" ||
    (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..")
  );
}

/** Attachments that came along are named by this; see `unpackSession`. */
const MOVED_NAME = /^moved-[0-9a-f]{8}-[0-9a-z]+-(?:\d+-)?/;

async function contentName(file: string): Promise<string> {
  const hash = createHash("sha256");
  const handle = await open(file, "r");
  try {
    for await (const piece of handle.createReadStream({ autoClose: false }))
      hash.update(piece as Buffer);
  } finally {
    await handle.close();
  }
  return hash.digest("hex").slice(0, 32);
}

/**
 * Copies a stopped conversation and all that belongs to it into an empty
 * directory. The files in the project's folders come through file sync.
 */
export async function packSession(
  source: PackagePlace,
  sessionIds: readonly string[],
  directory: string,
  { inParts = true } = {},
): Promise<{ left: string[] }> {
  const { dataPaths } = source;
  const files = await findSessionFiles(
    dataPaths.sessionsRoot,
    new Set(sessionIds),
  );
  if (!files.has(sessionIds[0]))
    throw new Error("Session not found in the active project.");
  const attached = new Set<string>();
  const sessions: PackageInfo["sessions"] = [];
  const take = async (from: string) => {
    const text = await readFile(from, "utf8");
    // Also finds a line that is only half written, before it goes anywhere.
    for (const file of attachedFiles(entriesOf(text))) attached.add(file);
    return text;
  };
  for (const id of sessionIds) {
    const file = files.get(id);
    // A sub-session deleted since it was linked.
    if (!file) continue;
    const session: PackageInfo["sessions"][number] = {
      id,
      name: path.basename(file),
      sideChats: [],
      liveContext: [],
    };
    const text = await take(file);
    if (inParts) session.parts = await writeParts(directory, id, text);
    else {
      await mkdir(path.join(directory, "sessions"), { recursive: true });
      await writeFile(path.join(directory, "sessions", `${id}.jsonl`), text);
    }
    const sideChats = sideChatsDirectory(dataPaths.projectRoot, id);
    for (const name of (await namesIn(sideChats)).sort()) {
      if (!name.endsWith(".jsonl")) continue;
      const to = path.join(directory, "side-chats", id, name);
      await mkdir(path.dirname(to), { recursive: true });
      await writeFile(to, await take(path.join(sideChats, name)));
      session.sideChats.push(name);
    }
    const live = path.join(dataPaths.projectRoot, LIVE_CONTEXT_DIRECTORY);
    for (const name of (await namesIn(live)).sort()) {
      if (!name.startsWith(`${id}.`)) continue;
      await mkdir(path.join(directory, LIVE_CONTEXT_DIRECTORY), {
        recursive: true,
      });
      await copyFile(
        path.join(live, name),
        path.join(directory, LIVE_CONTEXT_DIRECTORY, name),
      );
      session.liveContext.push(name);
    }
    sessions.push(session);
  }

  const attachments: PackageInfo["attachments"] = [];
  const left: string[] = [];
  for (const file of attached) {
    if (source.folders.some((folder) => contains(folder.path, file))) continue;
    const stats = path.isAbsolute(file)
      ? await stat(file).catch(() => undefined)
      : undefined;
    if (!stats?.isFile() || stats.size > MOST_ATTACHMENT_BYTES) {
      left.push(file);
      continue;
    }
    const name = await contentName(file);
    await mkdir(path.join(directory, "attachments"), { recursive: true });
    await copyFile(
      file,
      path.join(directory, "attachments", name),
      constants.COPYFILE_FICLONE,
    );
    attachments.push({
      file: name,
      name: path.basename(file).replace(MOVED_NAME, "") || "file",
      path: file,
    });
  }

  const info: PackageInfo = {
    version: 1,
    device: source.device,
    cwd: source.cwd,
    folders: source.folders.map(({ id, path: folder }) => ({
      id,
      path: folder,
    })),
    sessions,
    attachments,
    // In an order of their own, so the same conversation packs the same.
    versions: (
      await exportVersions(
        artifactStoreRoot(dataPaths),
        new Set(sessionIds),
        path.join(directory, "versions"),
      )
    ).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)),
  };
  await writeFile(path.join(directory, INFO_FILE), JSON.stringify(info));
  return { left };
}

/** The conversation as it was before it was put here. */
function withoutLastMove(text: string): string {
  const lines = text.split("\n").filter((line) => line.trim());
  const last = lines.at(-1);
  if (last && sessionMovesOf([JSON.parse(last)]).length > 0) lines.pop();
  return `${lines.join("\n")}\n`;
}

/**
 * Lays out what this device has of a conversation the way a package has it,
 * so only the rest has to be downloaded. Whatever differs is replaced then.
 */
export async function seedPackage(
  target: PackagePlace,
  sessionIds: readonly string[],
  directory: string,
): Promise<void> {
  const { dataPaths } = target;
  const files = await findSessionFiles(
    dataPaths.sessionsRoot,
    new Set(sessionIds),
  );
  for (const [id, file] of files)
    await writeParts(
      directory,
      id,
      withoutLastMove(await readFile(file, "utf8")),
    );
  const prefix = `moved-${sessionIds[0].slice(0, 8)}-`;
  for (const name of await namesIn(dataPaths.attachmentsRoot)) {
    if (!name.startsWith(prefix)) continue;
    const content = name.slice(prefix.length).split("-")[0];
    await mkdir(path.join(directory, "attachments"), { recursive: true });
    await copyFile(
      path.join(dataPaths.attachmentsRoot, name),
      path.join(directory, "attachments", content),
      constants.COPYFILE_FICLONE,
    );
  }
  await exportVersions(
    artifactStoreRoot(dataPaths),
    new Set(sessionIds),
    path.join(directory, "versions"),
  );
}

/**
 * Names every message by its session, side chat and id. Messages are only
 * ever added, so these tell which of two copies has what the other lacks.
 */
function messageIdsOf(scope: string, text: string): string[] {
  return entriesOf(text)
    .filter(({ type }) => type === "message")
    .map(({ id }) => `${scope}/${String(id)}`);
}

export async function messagesHere(
  dataPaths: ProjectDataPaths,
  sessionIds: readonly string[],
): Promise<Set<string>> {
  const ids = new Set<string>();
  const add = async (scope: string, file: string) => {
    for (const id of messageIdsOf(scope, await readFile(file, "utf8")))
      ids.add(id);
  };
  for (const [id, file] of await findSessionFiles(
    dataPaths.sessionsRoot,
    new Set(sessionIds),
  ))
    await add(id, file);
  for (const id of sessionIds) {
    const sideChats = sideChatsDirectory(dataPaths.projectRoot, id);
    for (const name of await namesIn(sideChats))
      if (name.endsWith(".jsonl"))
        await add(`${id}/${name}`, path.join(sideChats, name));
  }
  return ids;
}

export async function messagesPackaged(
  directory: string,
): Promise<Set<string>> {
  const info = await readPackage(directory);
  const ids = new Set<string>();
  for (const session of info.sessions) {
    for (const id of messageIdsOf(
      session.id,
      await readTranscript(directory, session),
    ))
      ids.add(id);
    for (const name of session.sideChats)
      for (const id of messageIdsOf(
        `${session.id}/${name}`,
        await readFile(
          path.join(directory, "side-chats", session.id, name),
          "utf8",
        ),
      ))
        ids.add(id);
  }
  return ids;
}

/** A name every system can hold, for a file that came from another one. */
function safeName(name: string): string {
  const cleaned = name
    .normalize("NFC")

    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/^\.+|[. ]+$/g, "")
    .slice(-120);
  return cleaned || "file";
}

async function putFile(
  target: string,
  write: (temporary: string) => Promise<void>,
): Promise<void> {
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.moving`;
  await write(temporary);
  await rename(temporary, target);
}

/** The conversation with the entry that says it moved, as its last one. */
function withMove(text: string, move: SessionMove): string {
  const entries = entriesOf(text);
  const last = entries.at(-1);
  const ids = new Set(entries.map(({ id }) => id));
  let id = "";
  for (let attempt = 0; !id || ids.has(id); attempt += 1)
    id = createHash("sha256")
      .update(`${move.since}/${attempt}`)
      .digest("hex")
      .slice(0, 8);
  const entry = {
    type: "custom",
    customType: PINE_SESSION_MOVED_ENTRY,
    data: move,
    id,
    parentId: last && last.type !== "session" ? last.id : null,
    timestamp: new Date(move.since).toISOString(),
  };
  return `${text.replace(/\n+$/, "")}\n${JSON.stringify(entry)}\n`;
}

async function hasMove(file: string, since: number): Promise<boolean> {
  try {
    return sessionMovesOf(entriesOf(await readFile(file, "utf8"))).some(
      ({ move }) => move.since === since,
    );
  } catch (error) {
    if (isMissing(error)) return false;
    throw error;
  }
}

/** Checks that a retrieved conversation can be put in place, before it is taken. */
export async function readPackage(directory: string): Promise<PackageInfo> {
  const info = InfoSchema.parse(
    JSON.parse(await readFile(path.join(directory, INFO_FILE), "utf8")),
  );
  const ids = new Set(info.sessions.map(({ id }) => id));
  for (const session of info.sessions) {
    const { id, sideChats, liveContext } = session;
    for (const name of sideChats)
      entriesOf(
        await readFile(path.join(directory, "side-chats", id, name), "utf8"),
      );
    const [header] = entriesOf(await readTranscript(directory, session));
    if (header?.type !== "session" || header.id !== id)
      throw new Error("The conversation has another id.");
    for (const name of liveContext) {
      if (!name.startsWith(`${id}.`))
        throw new Error("A transcript belongs to another conversation.");
      await stat(path.join(directory, LIVE_CONTEXT_DIRECTORY, name));
    }
  }
  for (const { file } of info.attachments)
    await stat(path.join(directory, "attachments", file));
  for (const { file, metadata } of info.versions) {
    if (!ids.has(metadata.sessionId))
      throw new Error("A version belongs to another conversation.");
    await stat(path.join(directory, "versions", file));
  }
  return info;
}

/**
 * Puts a taken conversation into the project. It can be interrupted at any
 * point and done again: what is in place already, and may have been
 * continued since, is left alone. Returns the ids, the conversation first.
 *
 * With `replaces`, what is there gives way in any case, and a version this
 * very device wrote comes back as it was.
 */
export async function unpackSession(
  target: PackagePlace,
  directory: string,
  since: number,
  { replaces = false } = {},
): Promise<string[]> {
  const { dataPaths } = target;
  const info = await readPackage(directory);
  const root = info.sessions[0].id;

  const places: MovedPlace[] = [];
  const paths = new Map(target.folders.map((item) => [item.id, item.path]));
  for (const { id, path: from } of info.folders) {
    const to = paths.get(id);
    if (to) places.push({ from, to });
  }
  if (!places.some(({ from }) => from === info.cwd))
    places.push({ from: info.cwd, to: target.cwd });
  const isFromHere =
    replaces &&
    info.device.name === target.device.name &&
    info.device.platform === target.device.platform &&
    info.cwd === target.cwd &&
    places.every(({ from, to }) => from === to);
  for (const { file, name, path: from } of info.attachments) {
    if (isFromHere && (await contentName(from).catch(() => undefined)) === file)
      continue;
    // Pine serves attachments that lie directly in this folder.
    const to = path.join(
      dataPaths.attachmentsRoot,
      `moved-${root.slice(0, 8)}-${file}-${safeName(name)}`,
    );
    const source = path.join(directory, "attachments", file);
    // Named by its content, so an earlier version brought the same one.
    const there = await stat(to).catch(() => undefined);
    if (there?.size !== (await stat(source)).size)
      await putFile(to, (temporary) =>
        copyFile(source, temporary, constants.COPYFILE_FICLONE),
      );
    places.push({ from, to });
  }

  const move: SessionMove = {
    since,
    from: info.device,
    to: target.device,
    cwd: info.cwd,
    places,
  };
  for (const { file, metadata } of info.versions)
    await importVersion(
      artifactStoreRoot(dataPaths),
      path.join(directory, "versions", file),
      { ...metadata, path: pathAfterMoves(metadata.path, [move]) },
    );

  const isAsItWas = isFromHere && places.every(({ from, to }) => from === to);
  const existing = await findSessionFiles(
    dataPaths.sessionsRoot,
    new Set(info.sessions.map(({ id }) => id)),
  );
  // The conversation itself goes last: once it is there, all of it is.
  for (const session of [...info.sessions].reverse()) {
    const { id, name } = session;
    const file =
      existing.get(id) ??
      path.join(
        projectSessionDirectory(dataPaths.sessionsRoot, target.cwd),
        name,
      );
    if (!replaces && (await hasMove(file, since))) continue;
    const put = async (text: string, to: string) => {
      await putFile(to, (temporary) =>
        writeFile(temporary, isAsItWas ? text : withMove(text, move)),
      );
    };
    const sideChats = sideChatsDirectory(dataPaths.projectRoot, id);
    for (const old of await namesIn(sideChats))
      if (!session.sideChats.includes(old))
        await rm(path.join(sideChats, old), { force: true });
    for (const sideChat of session.sideChats)
      await put(
        await readFile(
          path.join(directory, "side-chats", id, sideChat),
          "utf8",
        ),
        path.join(sideChats, sideChat),
      );
    for (const live of session.liveContext)
      await putFile(
        path.join(dataPaths.projectRoot, LIVE_CONTEXT_DIRECTORY, live),
        (temporary) =>
          copyFile(
            path.join(directory, LIVE_CONTEXT_DIRECTORY, live),
            temporary,
          ),
      );
    await put(await readTranscript(directory, session), file);
  }
  return info.sessions.map(({ id }) => id);
}
