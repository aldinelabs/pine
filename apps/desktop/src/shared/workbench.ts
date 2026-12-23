/**
 * The workbench is the column beside the conversation. It stacks at most two
 * cards; each card shows one panel. The agent arranges it with the `ui_`
 * workbench tools, and the user with the card headers. The agent can also
 * highlight a card to point the user at it, the way presented tabs pulse.
 */
export const WORKBENCH_PANELS = [
  "artifacts",
  "tasks",
  "preview",
  "files",
] as const;
/** The panels the agent can arrange with the `ui_workbench_*` tools. */
export type AgentWorkbenchPanel = (typeof WORKBENCH_PANELS)[number];
/**
 * The side chat card. Only the user opens it, from a card menu or the
 * conversation, and it is never saved with the layout: its side chat does
 * not outlive the window.
 */
export const SIDE_CHAT_PANEL = "side-chat" as const;
/**
 * The Live Context card (desktop only). The user opens it from a card
 * menu; the agent's approved `live_context_capture` start opens it too,
 * though it is not one of the `ui_workbench_*` panels. Like the side chat,
 * it is not saved with the layout yet.
 */
export const LIVE_CONTEXT_PANEL = "live-context" as const;
/**
 * The cards beside a file tab: the file's details on top and its comments
 * below. They replace the session's cards while a file tab is active, and
 * neither the card menus nor the agent can pick them.
 */
export const FILE_DETAILS_PANEL = "file-details" as const;
export const FILE_COMMENTS_PANEL = "file-comments" as const;
export type FileWorkbenchPanel =
  typeof FILE_DETAILS_PANEL | typeof FILE_COMMENTS_PANEL;
export type WorkbenchPanel =
  | AgentWorkbenchPanel
  | typeof SIDE_CHAT_PANEL
  | typeof LIVE_CONTEXT_PANEL
  | FileWorkbenchPanel;
/** Every panel a card can show, in the order the card menus list them. */
export const WORKBENCH_CARD_PANELS = [
  ...WORKBENCH_PANELS,
  SIDE_CHAT_PANEL,
  LIVE_CONTEXT_PANEL,
] as const satisfies readonly WorkbenchPanel[];

export const WORKBENCH_POSITIONS = ["top", "bottom"] as const;
export type WorkbenchPosition = (typeof WORKBENCH_POSITIONS)[number];

/** The top card's share of the column, in percent. */
export const WORKBENCH_MIN_SPLIT = 20;
export const WORKBENCH_MAX_SPLIT = 80;

export const UI_WORKBENCH_OPEN_TOOL_NAME = "ui_workbench_open" as const;
export const UI_WORKBENCH_STATE_TOOL_NAME = "ui_workbench_state" as const;
export const UI_WORKBENCH_CLOSE_TOOL_NAME = "ui_workbench_close" as const;
export const UI_WORKBENCH_ARRANGE_TOOL_NAME = "ui_workbench_arrange" as const;
export const UI_WORKBENCH_TOOL_NAMES = [
  UI_WORKBENCH_STATE_TOOL_NAME,
  UI_WORKBENCH_OPEN_TOOL_NAME,
  UI_WORKBENCH_CLOSE_TOOL_NAME,
  UI_WORKBENCH_ARRANGE_TOOL_NAME,
] as const;

/** The widths the agent can choose for its conversation's workbench. */
export const WORKBENCH_WIDTH_CHOICES = ["standard", "wide"] as const;
export type WorkbenchWidthChoice = (typeof WORKBENCH_WIDTH_CHOICES)[number];
/** What the agent reads back; `custom` is a width the user dragged to. */
export const WORKBENCH_WIDTH_MODES = [
  ...WORKBENCH_WIDTH_CHOICES,
  "custom",
] as const;
export type WorkbenchWidthMode = (typeof WORKBENCH_WIDTH_MODES)[number];

export const WORKBENCH_STATE_RESPONSE_CHANNEL =
  "workbench:state-response" as const;

/** This session's current layout, including edits the user made. */
export interface WorkbenchState {
  open: boolean;
  /** False for a background conversation, even if its saved layout is open. */
  visible: boolean;
  top: AgentWorkbenchPanel | null;
  bottom: AgentWorkbenchPanel | null;
  split: number;
  width: WorkbenchWidthMode;
}

export interface WorkbenchStateResponse {
  requestId: string;
  state: WorkbenchState;
}

export type WorkbenchCommand =
  /**
   * Shows a panel, at the given position or in the first free card, and can
   * highlight its card until the user acknowledges it.
   */
  | {
      kind: "open";
      panel: WorkbenchPanel;
      position?: WorkbenchPosition;
      highlight?: boolean;
    }
  /** Closes the card showing a panel, or the whole workbench without one. */
  | { kind: "close"; panel?: WorkbenchPanel }
  /** Replaces both cards at once; no cards closes the workbench. */
  | {
      kind: "arrange";
      top: WorkbenchPanel | null;
      bottom: WorkbenchPanel | null;
      split?: number;
      /** Leaves the column's width as it is when absent. */
      width?: WorkbenchWidthChoice;
      /** A card of the new arrangement to highlight. */
      highlight?: WorkbenchPanel;
    };

/** The panel whose card a command highlights, if any. */
export function highlightedPanel(
  command: WorkbenchCommand,
): WorkbenchPanel | undefined {
  if (command.kind === "open")
    return command.highlight ? command.panel : undefined;
  if (command.kind === "arrange") return command.highlight;
  return undefined;
}

/** Whether a value names a panel the agent may use or a layout may store. */
export function isWorkbenchPanel(value: unknown): value is AgentWorkbenchPanel {
  return (WORKBENCH_PANELS as readonly unknown[]).includes(value);
}

export function isWorkbenchPosition(
  value: unknown,
): value is WorkbenchPosition {
  return (WORKBENCH_POSITIONS as readonly unknown[]).includes(value);
}

export function clampWorkbenchSplit(split: number): number {
  return Math.round(
    Math.min(Math.max(split, WORKBENCH_MIN_SPLIT), WORKBENCH_MAX_SPLIT),
  );
}

/** The column's width in CSS pixels; the user drags its leading edge. */
export const WORKBENCH_DEFAULT_WIDTH = 400;
export const WORKBENCH_MIN_WIDTH = 320;
export const WORKBENCH_MAX_WIDTH = 720;
/** The conversation never narrows below this while the column widens. */
export const WORKBENCH_MIN_CONVERSATION_WIDTH = 480;

export function clampWorkbenchWidth(width: number): number {
  if (!Number.isFinite(width)) return WORKBENCH_DEFAULT_WIDTH;
  return Math.round(
    Math.min(Math.max(width, WORKBENCH_MIN_WIDTH), WORKBENCH_MAX_WIDTH),
  );
}
