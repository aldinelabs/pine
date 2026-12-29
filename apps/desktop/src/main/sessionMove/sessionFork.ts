import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { parseAttachmentMessage } from "../../shared/attachments";
import {
  PINE_USER_TITLE_ENTRY,
  contentBlocksToText,
  parseMessageBlocks,
} from "../../shared/sessions";
import { PINE_SIDE_CHAT_ENTRY } from "../../shared/sideChats";
import type { ProjectDataPaths } from "../projects/projectRepository";
import { sideChatsDirectory } from "../sideChats";
import {
  LIVE_CONTEXT_DIRECTORY,
  entriesOf,
  findSessionFiles,
} from "./sessionPackage";

const TITLE_LENGTH = 60;

/** The same input names the same copy, so doing it again adds none. */
function idFrom(seed: string): string {
  const hex = createHash("sha256").update(seed).digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

type Entry = Record<string, unknown>;

function titleOf(entries: Entry[]): string {
  const named = entries
    .filter(
      ({ type, name }) => type === "session_info" && typeof name === "string",
    )
    .at(-1);
  if (named) return named.name as string;
  const first = entries.find(
    ({ type, message }) =>
      type === "message" &&
      (message as { role?: unknown } | undefined)?.role === "user",
  );
  if (!first) return "";
  const text = contentBlocksToText(parseMessageBlocks(first.message));
  return parseAttachmentMessage(text)
    .prompt.replace(/\s+/g, " ")
    .trim()
    .slice(0, TITLE_LENGTH);
}

async function writeEntries(file: string, entries: Entry[]): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.moving`;
  await writeFile(
    temporary,
    `${entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`,
  );
  await rename(temporary, file);
}

/**
 * Keeps what this device added to a conversation that another one went on
 * with: a copy under new ids, with its sub-sessions and side chats. The
 * messages stay as they were written. Returns the new ids, in the same order.
 */
export async function forkSession(
  dataPaths: ProjectDataPaths,
  sessionIds: readonly string[],
  device: string,
): Promise<string[]> {
  const files = await findSessionFiles(
    dataPaths.sessionsRoot,
    new Set(sessionIds),
  );
  const forked: string[] = [];
  const live = path.join(dataPaths.projectRoot, LIVE_CONTEXT_DIRECTORY);
  const liveNames = await readdir(live).catch(() => [] as string[]);
  // The conversation itself goes last: once it is there, all of it is.
  for (const id of [...sessionIds].reverse()) {
    const file = files.get(id);
    if (!file) continue;
    const entries = entriesOf(await readFile(file, "utf8"));
    const last = entries.at(-1);
    const copy = idFrom(`${id}/${String(last?.id)}/${entries.length}`);
    const header = entries[0];
    const time = new Date().toISOString();
    const base = {
      parentId: last && last.type !== "session" ? last.id : null,
      timestamp: time,
    };
    const name = [titleOf(entries), `(${device})`].filter(Boolean).join(" ");
    const titleId = idFrom(`${copy}/title`).slice(0, 8);
    const sideChats = sideChatsDirectory(dataPaths.projectRoot, id);
    for (const chat of await readdir(sideChats).catch(() => [] as string[])) {
      if (!chat.endsWith(".jsonl")) continue;
      const chatEntries = entriesOf(
        await readFile(path.join(sideChats, chat), "utf8"),
      );
      const chatId = idFrom(`${copy}/${chat}`);
      await writeEntries(
        path.join(
          sideChatsDirectory(dataPaths.projectRoot, copy),
          `${chatId}.jsonl`,
        ),
        chatEntries.map((entry) =>
          entry.type === "session"
            ? { ...entry, id: chatId }
            : entry.type === "custom" &&
                entry.customType === PINE_SIDE_CHAT_ENTRY
              ? {
                  ...entry,
                  data: { ...(entry.data as Entry), parentSessionId: copy },
                }
              : entry,
        ),
      );
    }
    for (const liveName of liveNames)
      if (liveName.startsWith(`${id}.`))
        await copyFile(
          path.join(live, liveName),
          path.join(live, `${copy}${liveName.slice(id.length)}`),
        );
    await writeEntries(
      path.join(
        path.dirname(file),
        `${path.basename(file, ".jsonl")}-${copy.slice(0, 8)}.jsonl`,
      ),
      [
        { ...header, id: copy },
        ...entries.slice(1),
        ...(id === sessionIds[0]
          ? [
              {
                type: "custom",
                customType: PINE_USER_TITLE_ENTRY,
                data: { name },
                id: titleId,
                ...base,
              },
              {
                type: "session_info",
                name,
                id: idFrom(`${copy}/name`).slice(0, 8),
                ...base,
                parentId: titleId,
              },
            ]
          : []),
      ],
    );
    forked.unshift(copy);
  }
  return forked;
}
