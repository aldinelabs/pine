import {
  defineTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import {
  UI_PRESENT_FILE_TOOL_NAME,
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
} from "../shared/agent";
import {
  UI_WORKBENCH_ARRANGE_TOOL_NAME,
  UI_WORKBENCH_CLOSE_TOOL_NAME,
  UI_WORKBENCH_OPEN_TOOL_NAME,
  UI_WORKBENCH_STATE_TOOL_NAME,
  WORKBENCH_MAX_SPLIT,
  WORKBENCH_MIN_SPLIT,
  clampWorkbenchSplit,
  type WorkbenchCommand,
  type WorkbenchPosition,
  type WorkbenchState,
} from "../shared/workbench";

export interface PineWorkbenchToolContext {
  /** Reads the live layout from the session's owning window. */
  readState(): Promise<WorkbenchState>;
  /** Applies the command to this session's workbench in the user's window. */
  sendCommand(toolCallId: string, command: WorkbenchCommand): void;
}

const PANEL_DESCRIPTIONS = `artifacts: the session's deliverables, the files submitted with ${UI_SUBMIT_ARTIFACT_TOOL_NAME}; tasks: background processes started with bg_run, with their output (not the todo checklist); preview: the file last presented or picked from artifacts; files: the project's file tree`;

// Spelled out rather than mapped so the schemas keep their literal types.
function panelSchema(description: string) {
  return Type.Union(
    [
      Type.Literal("artifacts"),
      Type.Literal("tasks"),
      Type.Literal("preview"),
      Type.Literal("files"),
    ],
    {
      description,
    },
  );
}

function positionSchema(description: string) {
  return Type.Union([Type.Literal("top"), Type.Literal("bottom")], {
    description,
  });
}

function slotSchema(position: WorkbenchPosition) {
  return Type.Union(
    [
      Type.Literal("artifacts"),
      Type.Literal("tasks"),
      Type.Literal("preview"),
      Type.Literal("files"),
      Type.Null(),
    ],
    {
      description: `The panel for the ${position} card, or null for no ${position} card.`,
    },
  );
}

function done(text: string, command: WorkbenchCommand) {
  return Promise.resolve({
    content: [{ type: "text" as const, text }],
    details: { command },
  });
}

/**
 * Lets the agent arrange the workbench beside its conversation. Commands are
 * fire-and-forget: they only change what the user sees next to this session,
 * so nothing about applying them can fail in a way the agent must handle.
 */
export function createWorkbenchToolDefinitions(
  context: PineWorkbenchToolContext,
): ToolDefinition[] {
  const stateTool = defineTool({
    name: UI_WORKBENCH_STATE_TOOL_NAME,
    label: "Read Workbench State",
    description:
      "Read the current layout of this conversation's workbench, the column beside the conversation, including changes the user made: whether it is open, whether it is on screen now, the panels in the top and bottom cards, the top card's height as a percentage, and the column's width: standard, wide, or custom when the user dragged it to a size of their own. It reads the layout only, not what the panels show. A conversation in the background can have an open workbench that is not on screen; do not tell the user its layout is in front of them then.",
    promptSnippet: `Use ${UI_WORKBENCH_STATE_TOOL_NAME} to check the workbench, then arrange it so the user can see the current work and progress`,
    promptGuidelines: [
      `For substantial work, read ${UI_WORKBENCH_STATE_TOOL_NAME} at the start, at meaningful phase changes, and before showing results. Read it again when the user may have changed the layout, because your last command may no longer describe it.`,
      `Keep the workbench a useful view of the work: show tasks while background commands or builds run, files while exploring a project, and artifacts or preview when a result is ready to inspect. Use ${UI_WORKBENCH_ARRANGE_TOOL_NAME} to place panels that belong together, and close cards that no longer matter when the focus shifts. Make routine layout changes directly, without asking.`,
      `When the work settles on one file that the user reads while you keep revising it, give that file the workbench without waiting to be asked: use ${UI_WORKBENCH_ARRANGE_TOOL_NAME} with preview as the only card and width wide, because judging a revision takes full pages and comfortable line lengths. Do it as soon as the first version is ready to show, and keep it through the revisions, which ${UI_PRESENT_FILE_TOOL_NAME} shows in that same card. When the focus moves on to several files, background work or the conversation itself, set the width back to standard and arrange the panels that work needs.`,
      `A custom width is the user's own choice for this conversation: change it only when they ask for a different size.`,
      `Keep the layout stable while it is still useful: do not read the state after every tool call or rearrange the same panels repeatedly, and keep a layout the user explicitly asked for. Commands affect only this conversation.`,
      `The tasks panel shows background processes from bg_run, not the todo checklist. Track step-by-step progress with todo and keep its statuses truthful; opening tasks does not create or update todos.`,
    ],
    parameters: Type.Object({}),
    execute: async () => {
      const state = await context.readState();
      return {
        content: [{ type: "text", text: JSON.stringify(state, null, 2) }],
        details: { state },
      };
    },
  });
  const openParams = Type.Object({
    panel: panelSchema(`The panel to show. ${PANEL_DESCRIPTIONS}.`),
    position: Type.Optional(
      positionSchema(
        "The card to show it in. Without one, an already visible panel stays where it is, and a new one takes the first free card or else replaces the bottom card.",
      ),
    ),
    highlight: Type.Optional(
      Type.Boolean({
        description:
          "Pulse the panel's card until the user looks at it. Pass it with an already visible panel to point the user at that panel without moving anything.",
      }),
    ),
  });
  const openTool = defineTool({
    name: UI_WORKBENCH_OPEN_TOOL_NAME,
    label: "Open Workbench Panel",
    description: `Show a panel in the workbench, the column beside this conversation that stacks up to two cards. Opens the workbench if it is closed. ${UI_PRESENT_FILE_TOOL_NAME} opens its own preview, so do not open a preview card for a file you present. Panels: ${PANEL_DESCRIPTIONS}.`,
    promptSnippet: `Use ${UI_WORKBENCH_OPEN_TOOL_NAME} to show background progress, project files and results beside the conversation when they help the user follow the work`,
    promptGuidelines: [
      `${UI_PRESENT_FILE_TOOL_NAME} opens the requested sidebar or fullscreen preview itself; do not open a separate preview card for it.`,
      `A card you open pulses on its own until the user looks at it. Pass highlight only to point at a panel that is already visible, such as output in tasks the user should check.`,
      `After reading ${UI_WORKBENCH_STATE_TOOL_NAME}, open the panels that help the user follow the current phase of the work. Keep panels that are still useful, and keep a layout the user explicitly asked for.`,
    ],
    parameters: openParams,
    prepareArguments: (args) => args as Static<typeof openParams>,
    execute: (toolCallId, params) => {
      const command: WorkbenchCommand = {
        kind: "open",
        panel: params.panel,
        ...(params.position ? { position: params.position } : {}),
        ...(params.highlight ? { highlight: true } : {}),
      };
      context.sendCommand(toolCallId, command);
      return done(
        `${params.highlight ? "Highlighting" : "Showing"} the ${params.panel} panel in the workbench${params.position ? ` (${params.position} card)` : ""}.`,
        command,
      );
    },
  });

  const closeParams = Type.Object({
    panel: Type.Optional(
      panelSchema(
        "The panel whose card to close. Omit it to close the whole workbench.",
      ),
    ),
  });
  const closeTool = defineTool({
    name: UI_WORKBENCH_CLOSE_TOOL_NAME,
    label: "Close Workbench Panel",
    description:
      "Close one workbench card, or the whole workbench when no panel is given. Closing the last card closes the workbench and gives the window its width back.",
    parameters: closeParams,
    prepareArguments: (args) => args as Static<typeof closeParams>,
    execute: (toolCallId, params) => {
      const command: WorkbenchCommand = params.panel
        ? { kind: "close", panel: params.panel }
        : { kind: "close" };
      context.sendCommand(toolCallId, command);
      return done(
        params.panel
          ? `Closed the ${params.panel} card.`
          : "Closed the workbench.",
        command,
      );
    },
  });

  const arrangeParams = Type.Object({
    top: slotSchema("top"),
    bottom: slotSchema("bottom"),
    split: Type.Optional(
      Type.Number({
        minimum: WORKBENCH_MIN_SPLIT,
        maximum: WORKBENCH_MAX_SPLIT,
        description: `Height of the top card as a percentage of the column, ${WORKBENCH_MIN_SPLIT}-${WORKBENCH_MAX_SPLIT}; used only with two cards. Omit it to keep the user's current sizing.`,
      }),
    ),
    width: Type.Optional(
      Type.Union([Type.Literal("standard"), Type.Literal("wide")], {
        description:
          "Width of the whole column in this conversation. standard: the width the user normally keeps. wide: room for full pages; the window grows to fit it, and where the screen has no more space the conversation narrows but stays readable. Omit it to keep the current width.",
      }),
    ),
    highlight: Type.Optional(
      panelSchema(
        "One of the arranged panels, whose card pulses until the user looks at it.",
      ),
    ),
  });
  const arrangeTool = defineTool({
    name: UI_WORKBENCH_ARRANGE_TOOL_NAME,
    label: "Arrange Workbench",
    description: `Set both workbench cards, their split and the column's width in one step, optionally highlighting one of them. It replaces the current layout, so read ${UI_WORKBENCH_STATE_TOOL_NAME} first. A single panel fills the column; null for both closes the workbench. Panels: ${PANEL_DESCRIPTIONS}.`,
    promptSnippet: `Use ${UI_WORKBENCH_ARRANGE_TOOL_NAME} to keep the workbench in step with the current phase of the work and its visible results`,
    promptGuidelines: [
      `Choose panels from what is actually happening: tasks with preview while a background process produces results to inspect, or files with preview while browsing and editing. A changed layout is not progress; do not report it as such.`,
      `Read ${UI_WORKBENCH_STATE_TOOL_NAME} before replacing the current layout. Omit split to keep the user's sizing; set it when the content needs a different balance.`,
    ],
    parameters: arrangeParams,
    prepareArguments: (args) => args as Static<typeof arrangeParams>,
    execute: (toolCallId, params) => {
      const bottom = params.bottom === params.top ? null : params.bottom;
      const highlight =
        params.highlight &&
        (params.highlight === params.top || params.highlight === bottom)
          ? params.highlight
          : undefined;
      const command: WorkbenchCommand = {
        kind: "arrange",
        top: params.top,
        bottom,
        ...(params.split === undefined
          ? {}
          : { split: clampWorkbenchSplit(params.split) }),
        ...(params.width && (params.top || bottom)
          ? { width: params.width }
          : {}),
        ...(highlight ? { highlight } : {}),
      };
      context.sendCommand(toolCallId, command);
      const cards = [command.top, command.bottom].filter(Boolean);
      const shown = cards.length
        ? `Workbench now shows ${cards.join(" above ")}${command.width ? ` at ${command.width} width` : ""}.`
        : "Closed the workbench.";
      return done(
        highlight
          ? `${shown} Highlighting the ${highlight} card.`
          : params.highlight
            ? `${shown} Did not highlight ${params.highlight}: it is not one of the arranged cards.`
            : shown,
        command,
      );
    },
  });

  return [stateTool, openTool, closeTool, arrangeTool];
}
