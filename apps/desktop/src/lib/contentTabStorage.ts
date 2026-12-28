import { z } from "zod";
import { isWebClient } from "@/lib/clientRuntime";
import { fileTargetKey } from "@/lib/filePreviewTarget";
import type { ProjectContentTab } from "@/stores/contentTabs";
import { preferenceStorage } from "@/lib/preferenceStorage";

/**
 * One tab list per window. sessionStorage survives a reload of this window;
 * localStorage carries the most recently changed window into the next launch.
 * The per-project v1 lists are intentionally not migrated.
 */
export const CONTENT_TABS_STORAGE_KEY = "pine.content-tabs.v2";
const id = z.string().min(1);
const stateSchema = z.object({
  activeTabId: z.string().nullable(),
  tabs: z.array(
    z.union([
      z.object({
        id,
        kind: z.literal("file"),
        source: z.literal("project"),
        label: z.string(),
        projectId: id,
        folderId: id,
        relativePath: id,
        artifact: z
          .object({ sessionId: id, path: z.string().min(1).max(4096) })
          .optional(),
      }),
      // Accepted so a single presented tab cannot invalidate the whole saved
      // state; the restore pass below drops it deliberately.
      z.object({
        id,
        kind: z.literal("file"),
        source: z.literal("presented"),
        label: z.string(),
        path: z.string().min(1),
        projectId: id,
      }),
      z.object({
        id,
        kind: z.literal("session"),
        state: z.literal("bound"),
        sessionId: id,
        label: z.string().optional(),
        projectId: id,
        orchestrator: z.literal(true).optional(),
      }),
      z.object({
        id,
        kind: z.literal("session"),
        state: z.enum(["draft", "creating"]),
        projectId: id,
        orchestrator: z.literal(true).optional(),
      }),
      z.object({
        id,
        kind: z.literal("device"),
        label: z.string().optional(),
        projectId: id,
        device: z.object({
          id,
          name: z.string(),
          kind: z.enum(["desktop", "server", "cloud", "web"]),
        }),
        sessionId: id.optional(),
        deviceProjectId: id.optional(),
      }),
    ]),
  ),
});

export interface ContentTabState {
  tabs: ProjectContentTab[];
  activeTabId: string | null;
}

function readStored(storage: () => Pick<Storage, "getItem">): unknown {
  try {
    return JSON.parse(storage().getItem(CONTENT_TABS_STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

function parseSaved() {
  return stateSchema.safeParse(
    readStored(() => window.sessionStorage) ??
      readStored(() => preferenceStorage),
  );
}

/**
 * Keys of the presented files' tabs that were open, which `readContentTabs`
 * leaves out. A browser may bring them back once the computer, which may
 * still be in the run that presented them, offers the same files again.
 */
export function readPresentedTabKeys(): Set<string> {
  const parsed = parseSaved();
  return new Set(
    parsed.success
      ? parsed.data.tabs.flatMap((tab) =>
          tab.kind === "file" && tab.source === "presented"
            ? [fileTargetKey(tab)]
            : [],
        )
      : [],
  );
}

export function readContentTabs(): ContentTabState | null {
  try {
    const parsed = parseSaved();
    if (!parsed.success) return null;
    const ids = new Set<string>();
    const entries = new Set<string>();
    const tabs: ProjectContentTab[] = [];
    for (const saved of parsed.data.tabs) {
      // A presented file's access grant only covers the run that presented it,
      // so a restart cannot resume that tab without widening what this window
      // may read. Drop it instead of restoring a tab that could never load.
      if (saved.kind === "file" && saved.source === "presented") continue;
      if (ids.has(saved.id)) continue;
      // A process restart cannot continue an unbound in-flight prompt.
      // Nor is a draft on another device still there.
      const tab: ProjectContentTab =
        (saved.kind === "session" && saved.state !== "bound") ||
        (saved.kind === "device" && !saved.sessionId)
          ? {
              id: saved.id,
              kind: "session",
              projectId: saved.projectId,
              state: "draft",
              ...("orchestrator" in saved && saved.orchestrator
                ? { orchestrator: true as const }
                : {}),
            }
          : saved;
      const identity =
        tab.kind === "file"
          ? fileTargetKey(tab)
          : tab.kind === "device"
            ? `device:${tab.device.id}:${tab.sessionId}`
            : tab.state === "bound"
              ? `session:${tab.sessionId}`
              : `draft:${tab.id}`;
      if (entries.has(identity)) continue;
      ids.add(tab.id);
      entries.add(identity);
      tabs.push(tab);
    }
    if (parsed.data.tabs.length && !tabs.length) return null;
    return {
      tabs,
      activeTabId: tabs.some((tab) => tab.id === parsed.data.activeTabId)
        ? parsed.data.activeTabId
        : (tabs[0]?.id ?? null),
    };
  } catch {
    return null;
  }
}

function readRaw(storage: () => Pick<Storage, "getItem">): string | null {
  try {
    return storage().getItem(CONTENT_TABS_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** What the user arranged; a tab's label follows its session by itself. */
function arrangementOf(state: ContentTabState): string {
  return JSON.stringify(state, (key, value: unknown) =>
    key === "label" ? undefined : value,
  );
}

/**
 * Saves one window's tabs. Pages of the same browser share the copy the next
 * launch starts from, and an older page left open still hears about its
 * sessions. Such an update must not put back tabs closed in a newer page, so
 * once another page has saved its tabs, only the user rearranging tabs here
 * replaces them. Desktop windows always save both copies.
 */
export function createContentTabWriter(
  initial: ContentTabState,
): (state: ContentTabState) => void {
  const loaded = readRaw(() => window.sessionStorage);
  const shared = readRaw(() => preferenceStorage);
  let lastShared = loaded === null || loaded === shared ? shared : undefined;
  let arrangement = arrangementOf(initial);

  return (state) => {
    const value = JSON.stringify(state);
    try {
      window.sessionStorage.setItem(CONTENT_TABS_STORAGE_KEY, value);
    } catch {
      // Storage failures must not interrupt tab navigation.
    }
    const previous = arrangement;
    arrangement = arrangementOf(state);
    if (
      isWebClient() &&
      readRaw(() => preferenceStorage) !== lastShared &&
      (arrangement === previous || document.visibilityState === "hidden")
    )
      return;
    try {
      preferenceStorage.setItem(CONTENT_TABS_STORAGE_KEY, value);
      lastShared = value;
    } catch {
      // As above.
    }
  };
}
