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
const LIVE_CONTEXT_DIRECTORY = "live-context";
/** Larger attachments stay behind; the message still names them. */
const MOST_ATTACHMENT_BYTES = 200 * 1024 * 1024;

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

async function headerIdOf(file: string): Promise<string | undefined> {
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

function entriesOf(text: string): Array<Record<string, unknown>> {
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

/**
 * Copies a stopped conversation and all that belongs to it into an empty
 * directory. The files in the project's folders come through file sync.
 */
export async function packSession(
  source: PackagePlace,
  sessionIds: readonly string[],
  directory: string,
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
  const take = async (from: string, to: string) => {
    const text = await readFile(from, "utf8");
    for (const file of attachedFiles(entriesOf(text))) attached.add(file);
    await mkdir(path.dirname(to), { recursive: true });
    await writeFile(to, text);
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
    await take(file, path.join(directory, "sessions", `${id}.jsonl`));
    const sideChats = sideChatsDirectory(dataPaths.projectRoot, id);
    for (const name of await namesIn(sideChats)) {
      if (!name.endsWith(".jsonl")) continue;
      await take(
        path.join(sideChats, name),
        path.join(directory, "side-chats", id, name),
      );
      session.sideChats.push(name);
    }
    const live = path.join(dataPaths.projectRoot, LIVE_CONTEXT_DIRECTORY);
    for (const name of await namesIn(live)) {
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
    const name = String(attachments.length + 1);
    await mkdir(path.join(directory, "attachments"), { recursive: true });
    await copyFile(
      file,
      path.join(directory, "attachments", name),
      constants.COPYFILE_FICLONE,
    );
    attachments.push({ file: name, name: path.basename(file), path: file });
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
    versions: await exportVersions(
      artifactStoreRoot(dataPaths),
      new Set(sessionIds),
      path.join(directory, "versions"),
    ),
  };
  await writeFile(path.join(directory, INFO_FILE), JSON.stringify(info));
  return { left };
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
  for (const { id, sideChats, liveContext } of info.sessions) {
    const files = [
      path.join("sessions", `${id}.jsonl`),
      ...sideChats.map((name) => path.join("side-chats", id, name)),
    ];
    for (const file of files)
      entriesOf(await readFile(path.join(directory, file), "utf8"));
    if ((await headerIdOf(path.join(directory, files[0]))) !== id)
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
 */
export async function unpackSession(
  target: PackagePlace,
  directory: string,
  since: number,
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
  const prefix = `moved-${root.slice(0, 8)}-${since.toString(36)}`;
  for (const { file, name, path: from } of info.attachments) {
    // Pine serves attachments that lie directly in this folder.
    const to = path.join(
      dataPaths.attachmentsRoot,
      `${prefix}-${file}-${safeName(name)}`,
    );
    const source = path.join(directory, "attachments", file);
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
    if (await hasMove(file, since)) continue;
    const put = async (from: string, to: string) => {
      const text = await readFile(from, "utf8");
      await putFile(to, (temporary) =>
        writeFile(temporary, withMove(text, move)),
      );
    };
    const sideChats = sideChatsDirectory(dataPaths.projectRoot, id);
    for (const old of await namesIn(sideChats))
      if (!session.sideChats.includes(old))
        await rm(path.join(sideChats, old), { force: true });
    for (const sideChat of session.sideChats)
      await put(
        path.join(directory, "side-chats", id, sideChat),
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
    await put(path.join(directory, "sessions", `${id}.jsonl`), file);
  }
  return info.sessions.map(({ id }) => id);
}
