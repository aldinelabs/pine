// The Orchestrator sending a session's file to WeChat: only the session's
// artifacts (the files `.o` lists), only with the file switch on, and only
// while the file on disk is still the one that was submitted, the same
// checks as `.o N`.

import { readFile, stat } from "node:fs/promises";
import type { AssistantSessionFile } from "../../shared/assistant";
import type { ChannelSendResult } from "./channel";
import { FILE_MAX_BYTES } from "./constants";
import { checkFile } from "./fileCheck";
import type { ArtifactFile } from "./sessionDirectory";

export interface AssistantFileDeps {
  /** Bound and not paused. */
  listening(): boolean;
  /** Settings › WeChat › Allow sending files to WeChat. */
  allowFileSending(): boolean;
  files(sessionId: string, projectId: string): Promise<ArtifactFile[]>;
  sendFile(file: { name: string; data: Buffer }): Promise<ChannelSendResult>;
}

export const NOT_LISTENING =
  "WeChat is not connected, or is paused, so nothing can be sent there now. Tell the user which session has the file instead.";
export const SWITCH_OFF =
  'Sending files to WeChat is off. The user can turn on "Allow sending files to WeChat" in Pine\'s WeChat settings; until then, tell them which session has the file.';

async function sizeOf(file: ArtifactFile): Promise<number | undefined> {
  try {
    const info = await stat(file.path);
    return info.isFile() ? info.size : undefined;
  } catch {
    return undefined;
  }
}

/** A session's files, newest first, as the Orchestrator sees them. */
export async function listSessionFiles(
  deps: AssistantFileDeps,
  sessionId: string,
  projectId: string,
): Promise<AssistantSessionFile[]> {
  const files = await deps.files(sessionId, projectId);
  const sizes = await Promise.all(files.map(sizeOf));
  return files.map((file, index) => ({
    name: file.name,
    ...(file.title ? { title: file.title } : {}),
    ...(sizes[index] === undefined ? {} : { sizeBytes: sizes[index] }),
  }));
}

/** The newest of the session's files whose name or title is `ref`. */
export function pickSessionFile(
  files: readonly ArtifactFile[],
  ref: string,
): ArtifactFile | undefined {
  const wanted = ref.trim().toLowerCase();
  if (!wanted) return undefined;
  return (
    files.find((file) => file.name.toLowerCase() === wanted) ??
    files.find((file) => file.title?.trim().toLowerCase() === wanted)
  );
}

/** Sends one of a session's files to WeChat, or throws why it cannot. */
export async function sendSessionFile(
  deps: AssistantFileDeps,
  sessionId: string,
  projectId: string,
  ref: string,
): Promise<{ name: string; sizeBytes: number }> {
  // The switch comes first: with it off nothing is resolved or read.
  if (!deps.listening()) throw new Error(NOT_LISTENING);
  if (!deps.allowFileSending()) throw new Error(SWITCH_OFF);
  const files = await deps.files(sessionId, projectId);
  const file = pickSessionFile(files, ref);
  if (!file) {
    const names = files.map((candidate) => candidate.name);
    throw new Error(
      names.length
        ? `That session has no file named “${ref}”. Its files: ${names.join(", ")}.`
        : "That session has no files to send.",
    );
  }
  const check = await checkFile(file.path);
  if (check.kind === "gone")
    throw new Error(`${file.name} is no longer on disk.`);
  if (check.kind === "changed")
    throw new Error(
      `${file.name} changed on disk since the session made it, so it is not sent.`,
    );
  if (check.kind === "size")
    throw new Error(
      `${file.name} is too large for WeChat (${check.size} bytes; the limit is ${FILE_MAX_BYTES}).`,
    );
  const data = await readFile(check.path);
  if (data.length !== check.size || data.length > FILE_MAX_BYTES)
    throw new Error(`${file.name} changed while it was read; it was not sent.`);
  const result = await deps.sendFile({ name: file.name, data });
  if (!result.ok)
    throw new Error(
      `WeChat did not take ${file.name} (${result.reason}). Tell the user which session has it.`,
    );
  return { name: file.name, sizeBytes: data.length };
}
