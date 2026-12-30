import { sessionMovesOf } from "./movedSessions";

/**
 * Folders outside the project that the user opens for one conversation, on
 * the agent's request. Pure, so main, worker and renderer share it.
 */
export const REQUEST_FOLDER_ACCESS_TOOL_NAME = "request_folder_access" as const;
export const REVOKE_FOLDER_ACCESS_CHANNEL =
  "sessions:revoke-folder-access" as const;
/** Session entry with everything the user decided so far; the newest counts. */
export const PINE_FOLDER_ACCESS_ENTRY = "pine.folder-access" as const;
export const MAX_REQUESTED_FOLDERS = 10;

export type FolderAccessLevel = "read-only" | "read-write";

export interface FolderGrant {
  /** Canonical absolute path. */
  path: string;
  access: FolderAccessLevel;
}

/** What the approval card shows. */
export interface FolderAccessRequest {
  folders: FolderGrant[];
  /** False in a conversation without a project. */
  canAddToProject: boolean;
}

/** What the user chose on the card. */
export interface FolderAccessAnswer {
  /** The folders to open; those left out are refused. */
  folders: FolderGrant[];
  /** Also make them folders of the conversation's project. */
  addToProject?: boolean;
}

export interface RevokeFolderAccessRequest {
  sessionId: string;
  path: string;
}

export interface FolderAccessState {
  granted: FolderGrant[];
  /**
   * What not to ask for again: "read-only" is the whole folder, "read-write"
   * only writing in it.
   */
  refused: FolderGrant[];
}

interface FolderAccessRecord extends FolderAccessState {
  /** A copy of the conversation has another id, and starts without grants. */
  sessionId: string;
  /** How often it had moved between devices; paths are one device's own. */
  moves: number;
  revision: number;
}

export function isFolderGrant(value: unknown): value is FolderGrant {
  if (typeof value !== "object" || value === null) return false;
  const { access, path } = value as Record<string, unknown>;
  return (
    typeof path === "string" &&
    path.length > 0 &&
    (access === "read-only" || access === "read-write")
  );
}

function folderAccessRecord(
  entries: readonly unknown[],
  sessionId: string,
): FolderAccessRecord | undefined {
  let newest: FolderAccessRecord | undefined;
  for (const entry of entries) {
    const { type, customType, data } = entry as {
      type?: unknown;
      customType?: unknown;
      data?: Partial<FolderAccessRecord>;
    };
    if (
      type !== "custom" ||
      customType !== PINE_FOLDER_ACCESS_ENTRY ||
      data?.sessionId !== sessionId ||
      typeof data.revision !== "number" ||
      typeof data.moves !== "number" ||
      !Array.isArray(data.granted) ||
      !Array.isArray(data.refused)
    )
      continue;
    // By revision, not position: deleting a turn can reorder the file.
    if (!newest || data.revision > newest.revision)
      newest = data as FolderAccessRecord;
  }
  return newest;
}

/** The user's decisions, from every entry of the session's file. */
export function folderAccessFromEntries(
  entries: readonly unknown[],
  sessionId: string,
): FolderAccessState {
  const record = folderAccessRecord(entries, sessionId);
  if (!record || record.moves !== sessionMovesOf(entries).length)
    return { granted: [], refused: [] };
  return {
    granted: record.granted.filter(isFolderGrant),
    refused: record.refused.filter(isFolderGrant),
  };
}

/** The entry that makes `state` the session's current one. */
export function folderAccessEntryData(
  entries: readonly unknown[],
  sessionId: string,
  state: FolderAccessState,
): FolderAccessRecord {
  return {
    ...state,
    sessionId,
    moves: sessionMovesOf(entries).length,
    revision: (folderAccessRecord(entries, sessionId)?.revision ?? 0) + 1,
  };
}

/**
 * An answer never opens more than was asked: unknown folders are dropped and
 * access is at most what the request named. No answer accepts all of it.
 */
export function answeredFolders(
  requested: readonly FolderGrant[],
  answer?: readonly FolderGrant[],
): FolderGrant[] {
  if (!answer) return requested.map((folder) => ({ ...folder }));
  return requested.flatMap(({ access, path }) => {
    const chosen = answer.find((folder) => folder.path === path);
    if (!chosen) return [];
    return [{ path, access: access === "read-only" ? access : chosen.access }];
  });
}
