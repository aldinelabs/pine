import {
  parseFileReveal,
  type FilePreviewTarget,
  type FileReveal,
} from "@/shared/projectFiles";
import {
  clampWorkbenchSplit,
  clampWorkbenchWidth,
  isWorkbenchPanel,
  WORKBENCH_MAX_WIDTH,
  type WorkbenchCommand,
  type WorkbenchPanel,
  type WorkbenchPosition,
  type WorkbenchWidthChoice,
  type WorkbenchWidthMode,
} from "@/shared/workbench";

/**
 * The file in the preview card, the tool call that presented or submitted it,
 * and where the agent asked the preview to open.
 */
export interface WorkbenchPreview {
  target: FilePreviewTarget;
  toolCallId?: string;
  /** Set for a submitted artifact: the path its `ui_submit_artifact` result recorded. */
  artifactPath?: string;
  /**
   * The absolute path the agent presented or the artifact recorded, so the
   * Artifacts list can mark the row the preview shows.
   */
  path?: string;
  reveal?: FileReveal;
}

/**
 * One session's workbench. A single card always sits on top; `split` is the
 * top card's share of the column when both cards show.
 */
export interface WorkbenchLayout {
  open: boolean;
  top: WorkbenchPanel | null;
  bottom: WorkbenchPanel | null;
  split: number;
  /**
   * This session's own column width, once the agent widened it. Without one
   * the column has the width all sessions share.
   */
  width?: number;
  /** The user last sized the column here, so the agent leaves it alone. */
  widthByUser?: boolean;
  preview: WorkbenchPreview | null;
}

export const DEFAULT_WORKBENCH_LAYOUT: Readonly<WorkbenchLayout> = {
  open: false,
  top: "artifacts",
  bottom: "preview",
  split: 50,
  preview: null,
};

/** A single card moves up, duplicates collapse, and no cards means closed. */
function normalize(layout: WorkbenchLayout): WorkbenchLayout {
  let { top, bottom } = layout;
  if (bottom === top) bottom = null;
  if (!top) [top, bottom] = [bottom, null];
  return {
    ...layout,
    top,
    bottom,
    open: layout.open && top !== null,
    split: clampWorkbenchSplit(layout.split),
  };
}

export function panelPosition(
  layout: WorkbenchLayout,
  panel: WorkbenchPanel,
): WorkbenchPosition | null {
  if (layout.top === panel) return "top";
  if (layout.bottom === panel) return "bottom";
  return null;
}

/** Shows a panel; see `ui_workbench_open` for the placement rules. */
export function openPanel(
  layout: WorkbenchLayout,
  panel: WorkbenchPanel,
  position?: WorkbenchPosition,
): WorkbenchLayout {
  const current = panelPosition(layout, panel);
  const next = { ...layout, open: true };
  if (current && (!position || position === current)) return normalize(next);
  if (current && position) {
    // Swap with whatever shows at the requested position.
    const other = layout[position];
    next[position] = panel;
    next[current] = other;
    return normalize(next);
  }
  const target: WorkbenchPosition =
    position ?? (!layout.top ? "top" : !layout.bottom ? "bottom" : "bottom");
  next[target] = panel;
  return normalize(next);
}

export function closePanel(
  layout: WorkbenchLayout,
  panel?: WorkbenchPanel,
): WorkbenchLayout {
  if (!panel) return { ...layout, open: false };
  const position = panelPosition(layout, panel);
  if (!position) return layout;
  const next = normalize({ ...layout, [position]: null });
  // Closing the last card collapses the workbench; it opens next time with
  // the default cards, still holding the file it previewed.
  return next.top
    ? next
    : { ...DEFAULT_WORKBENCH_LAYOUT, preview: layout.preview };
}

export function setWorkbenchOpen(
  layout: WorkbenchLayout,
  open: boolean,
): WorkbenchLayout {
  return normalize({
    ...layout,
    top: layout.top ?? DEFAULT_WORKBENCH_LAYOUT.top,
    open,
  });
}

/** The layout back at the width all sessions share. */
export function withSharedWidth(layout: WorkbenchLayout): WorkbenchLayout {
  const next = { ...layout };
  delete next.width;
  delete next.widthByUser;
  return next;
}

/** A wide column that a smaller window squeezed is not wide any more. */
export function widthMode(
  layout: WorkbenchLayout,
  sharedWidth: number,
): WorkbenchWidthMode {
  if (layout.widthByUser) return "custom";
  return layout.width === undefined ||
    (layout.width <= sharedWidth && layout.width < WORKBENCH_MAX_WIDTH)
    ? "standard"
    : "wide";
}

function withWidthChoice(
  layout: WorkbenchLayout,
  choice: WorkbenchWidthChoice | undefined,
): WorkbenchLayout {
  if (!choice) return layout;
  const shared = withSharedWidth(layout);
  return choice === "wide" ? { ...shared, width: WORKBENCH_MAX_WIDTH } : shared;
}

export function applyWorkbenchCommand(
  layout: WorkbenchLayout,
  command: WorkbenchCommand,
): WorkbenchLayout {
  switch (command.kind) {
    case "open":
      return openPanel(layout, command.panel, command.position);
    case "close":
      return closePanel(layout, command.panel);
    case "arrange": {
      if (!command.top && !command.bottom) return { ...layout, open: false };
      return normalize({
        ...withWidthChoice(layout, command.width),
        open: true,
        top: command.top,
        bottom: command.bottom,
        split: command.split ?? layout.split,
      });
    }
  }
}

/**
 * Shows a file in the preview card. A new preview card leaves the file tree in
 * place, since the user picks files there to preview them.
 */
export function presentInWorkbench(
  layout: WorkbenchLayout,
  preview: WorkbenchPreview,
): WorkbenchLayout {
  const keepsFiles =
    layout.top &&
    layout.bottom === "files" &&
    !panelPosition(layout, "preview");
  return openPanel(
    { ...layout, preview },
    "preview",
    keepsFiles ? "top" : undefined,
  );
}

function isPreviewTarget(value: unknown): value is FilePreviewTarget {
  if (typeof value !== "object" || value === null) return false;
  const target = value as Record<string, unknown>;
  if (target.source === "presented") return typeof target.path === "string";
  return (
    target.source === "project" &&
    typeof target.projectId === "string" &&
    typeof target.folderId === "string" &&
    typeof target.relativePath === "string"
  );
}

/** Reads a stored layout, dropping anything malformed. */
export function parseWorkbenchLayout(value: unknown): WorkbenchLayout | null {
  if (typeof value !== "object" || value === null) return null;
  const stored = value as Record<string, unknown>;
  const slot = (key: "top" | "bottom") =>
    isWorkbenchPanel(stored[key]) ? stored[key] : null;
  const preview = stored.preview as Record<string, unknown> | null | undefined;
  const reveal = parseFileReveal(preview?.reveal);
  return normalize({
    open: stored.open === true,
    top: slot("top"),
    bottom: slot("bottom"),
    split:
      typeof stored.split === "number" && Number.isFinite(stored.split)
        ? stored.split
        : DEFAULT_WORKBENCH_LAYOUT.split,
    ...(typeof stored.width === "number" && Number.isFinite(stored.width)
      ? {
          // A small window may have squeezed the agent's wide column; only a
          // width the user picked is worth keeping as it was.
          width:
            stored.widthByUser === true
              ? clampWorkbenchWidth(stored.width)
              : WORKBENCH_MAX_WIDTH,
        }
      : {}),
    ...(stored.widthByUser === true ? { widthByUser: true } : {}),
    preview:
      preview && isPreviewTarget(preview.target)
        ? {
            target: preview.target,
            ...(typeof preview.toolCallId === "string"
              ? { toolCallId: preview.toolCallId }
              : {}),
            ...(typeof preview.artifactPath === "string" && preview.artifactPath
              ? { artifactPath: preview.artifactPath }
              : {}),
            ...(typeof preview.path === "string" && preview.path
              ? { path: preview.path }
              : {}),
            ...(reveal ? { reveal } : {}),
          }
        : null,
  });
}
