import {
  defineTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import {
  UI_PROJECT_LIST_TOOL_NAME,
  UI_SESSION_DELETE_TOOL_NAME,
  UI_SESSION_NEW_TOOL_NAME,
  UI_SESSION_ORGANIZE_TOOL_NAME,
  UI_SESSION_READ_TOOL_NAME,
  UI_SESSION_RELATIVES_TOOL_NAME,
  UI_SESSION_RENAME_TOOL_NAME,
  UI_SESSION_SEARCH_TOOL_NAME,
  UI_SESSION_SEND_TOOL_NAME,
  UI_SESSION_STOP_TOOL_NAME,
  UI_SESSION_TREE_TOOL_NAME,
  UI_LIST_MODELS_TOOL_NAME,
  approvalModeWithin,
  type PineApprovalMode,
} from "../shared/agent";
import type {
  AgentHostRequest,
  AgentHostResponse,
  AgentHostRelative,
  AgentHostSession,
  AgentHostSessionTree,
  AgentHostTreeSession,
  GateDecision,
  SessionHostOperation,
  SessionHostResult,
  SessionTreeOperation,
} from "./protocol";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../shared/octavo";
import { sessionSearchQuery } from "../shared/sessions";
import type { AttachedSession } from "../shared/attachments";
import type { PineModelSelection, PineThinkingLevel } from "../shared/models";
import type { listUsableModels } from "./modelTools";

export interface SubSessionPlan {
  model?: { providerId: string; modelId: string };
  /** How many sub-sessions the plan runs at once; set when this one waits. */
  queuedAt?: number;
}

/** The chat models the user can pick, as `ui_list_models` lists them. */
export type UsableModels = ReturnType<typeof listUsableModels>;

export interface PineSessionToolContext {
  /** Ask main, which owns session storage and the project library. */
  requestHost(request: AgentHostRequest): Promise<AgentHostResponse>;
  getApprovalMode(): PineApprovalMode;
  getLocale(): "en-US" | "zh-CN";
  /**
   * Renames the asking session itself. A title the user chose is not
   * replaced: the new one waits for the user's answer, unless the user asked
   * for no more suggestions.
   */
  renameCurrentSession(title: string): RenameCurrentSessionResult;
  /** Set when this session is a sub-session of another. */
  getParentSessionId(): string | undefined;
  /** Sessions the user attached to their messages in this session. */
  attachedSessions(): readonly AttachedSession[];
  /** The models a new session can run on, and the one this session uses. */
  usableModels(): Promise<UsableModels>;
  /**
   * What the user's Octavo plan says about a sub-session started now: the
   * model to use when none is asked for, and the limit when as many already
   * run. Undefined while this session runs on something else.
   */
  subSessionPlan(usable: UsableModels): Promise<SubSessionPlan | undefined>;
  /**
   * Reviews access past the session tools' own scope, such as reading a
   * session that is not this one's parent, sub-session or sibling, the way
   * the approval mode reviews other out-of-scope access.
   */
  reviewOutOfScope(input: {
    toolCallId: string;
    toolName: string;
    subject: string;
    description: string;
    evidence: string;
    signal?: AbortSignal;
  }): Promise<GateDecision>;
  /** Let Me Review: the user approves starting a session. */
  requestApproval(input: {
    toolCallId: string;
    toolName: string;
    subject: string;
    description: string;
    evidence: string;
    signal?: AbortSignal;
  }): Promise<GateDecision>;
}

export type RenameCurrentSessionResult =
  | { renamed: true; title: string }
  | { renamed: false; reason: "suggested"; title: string }
  | { renamed: false; reason: "declined" | "unchanged" | "invalid" };

const DEFAULT_SEARCH_LIMIT = 20;
const MAX_SEARCH_LIMIT = 50;

export async function callSessionHost<Op extends SessionHostOperation["op"]>(
  context: Pick<PineSessionToolContext, "requestHost">,
  operation: Extract<SessionHostOperation, { op: Op }>,
): Promise<Extract<SessionHostResult, { op: Op }>> {
  const response = await context.requestHost({ kind: "session", operation });
  if (response.kind !== "session" || response.result.op !== operation.op)
    throw new Error("Pine returned an unexpected session result.");
  return response.result as Extract<SessionHostResult, { op: Op }>;
}

function describeSession(session: AgentHostSession): string {
  const flags = [
    session.current ? "current session" : undefined,
    session.automationRun ? "automation run" : undefined,
  ].filter(Boolean);
  const header = `- ${session.title ?? "(untitled)"} (id: ${session.id}; project: ${session.projectName}, ${session.projectId}; updated ${session.updatedAt}; ${session.messageCount} messages${flags.length ? `; ${flags.join(", ")}` : ""})`;
  const snippet = session.snippet?.replace(/\s+/g, " ").trim();
  return snippet ? `${header}\n  ${snippet}` : header;
}

/** A session's state and, while it runs, the part of its turn it is in. */
function describeState({
  state,
  activity,
}: Pick<AgentHostRelative, "state" | "activity">): string {
  if (!activity) return state;
  switch (activity.kind) {
    case "waiting":
      return `${state}, waiting for the model`;
    case "thinking":
      return `${state}, thinking`;
    case "writing":
      return `${state}, writing a message`;
    case "calling-tool":
      return `${state}, writing a call to ${activity.tool}`;
    case "running-tools":
      return `${state}, waiting for ${activity.tools.join(", ")} to finish`;
    case "compacting":
      return `${state}, compacting its context`;
  }
}

/**
 * One page of a session as its reader's model sees it: what the session is
 * doing, its messages, and last the one it has not finished writing.
 */
export function describeSessionPage(
  page: Extract<SessionHostResult, { op: "read" }>,
): string {
  const messages = [
    ...page.messages.map(
      (message) => `[${message.role} · ${message.createdAt}]\n${message.text}`,
    ),
    ...(page.unfinished
      ? [`[assistant · unfinished, still writing]\n${page.unfinished}`]
      : []),
  ];
  return [
    `Session ${page.title ?? "(untitled)"} (id: ${page.sessionId}; ${describeState(page)})`,
    ...(messages.length ? messages : ["(no messages)"]),
    ...(page.olderCursor
      ? [`Older messages exist: read again with before "${page.olderCursor}".`]
      : []),
  ].join("\n\n");
}

function describeTreeSession(session: AgentHostTreeSession): string {
  const notes = [
    `id: ${session.id}`,
    session.updatedAt ? `updated ${session.updatedAt}` : undefined,
    session.current ? "current session" : undefined,
  ].filter(Boolean);
  return `  - ${session.title ?? "(untitled)"} (${notes.join("; ")})`;
}

/** The tree as compact text: folders with their sessions, then the rest. */
export function describeSessionTree(tree: AgentHostSessionTree): string {
  const lines = [
    `Project ${tree.projectName} (id: ${tree.projectId}; revision: ${tree.revision})`,
  ];
  for (const folder of tree.folders) {
    lines.push(`Folder "${folder.name}" (id: ${folder.id})`);
    lines.push(
      ...(folder.sessions.length
        ? folder.sessions.map(describeTreeSession)
        : ["  (empty)"]),
    );
  }
  lines.push(tree.folders.length ? "Not in a folder:" : "Sessions:");
  lines.push(
    ...(tree.unfiled.length
      ? tree.unfiled.map(describeTreeSession)
      : ["  (none)"]),
  );
  if (tree.moreUnfiled)
    lines.push(`  …and ${tree.moreUnfiled} older; raise limit to see them.`);
  return lines.join("\n");
}

/** Names the session in the transcript while the call is still running. */
function sessionProgress(sessionId: string, title: string | undefined) {
  return { content: [], details: { sessionId, title } as never };
}

function denied(decision: GateDecision, what: string) {
  return {
    content: [
      {
        type: "text" as const,
        text: `The user did not ${what}.${decision.kind === "deny" && decision.reason ? ` ${decision.reason}` : ""}`,
      },
    ],
    details: { done: false },
  };
}

const THINKING_LEVELS: readonly PineThinkingLevel[] = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

function modelReference(model: { providerId: string; modelId: string }) {
  return `${model.providerId}/${model.modelId}`;
}

/** A model a new session runs on, with the name the user knows it by. */
export interface ChosenModel extends PineModelSelection {
  name?: string;
}

/**
 * The model and thinking level a new session asked for, checked against the
 * models the user configured. Neither given: undefined, which leaves the
 * user's default. A bad choice throws with the valid ones, instead of quietly
 * starting on another model.
 */
export function resolveSessionModel(
  usable: UsableModels,
  model: string | undefined,
  thinkingLevel: PineThinkingLevel | undefined,
): ChosenModel | undefined {
  const reference = model?.trim();
  if (!reference && !thinkingLevel) return undefined;
  const choices = () =>
    usable.models.length
      ? usable.models.map((candidate) => modelReference(candidate)).join(", ")
      : "(none; the user has no provider set up)";
  let chosen: UsableModels["models"][number] | undefined;
  if (reference) {
    const exact = usable.models.find(
      (candidate) => modelReference(candidate) === reference,
    );
    const byId = usable.models.filter(
      (candidate) => candidate.modelId === reference,
    );
    if (!exact && byId.length > 1)
      throw new Error(
        `Model "${reference}" is offered by more than one provider. Use one of: ${byId.map((candidate) => modelReference(candidate)).join(", ")}.`,
      );
    chosen = exact ?? byId[0];
    if (!chosen)
      throw new Error(
        `Model "${reference}" is not one the user can use. Use providerId/modelId from ${UI_LIST_MODELS_TOOL_NAME}: ${choices()}.`,
      );
  } else {
    const current = usable.current ?? usable.userDefault;
    chosen = current
      ? usable.models.find(
          (candidate) =>
            candidate.providerId === current.providerId &&
            candidate.modelId === current.modelId,
        )
      : undefined;
    if (!chosen)
      throw new Error(
        `This session's model is no longer available, so pass model as well: ${choices()}.`,
      );
  }
  const supported = chosen.thinkingLevels;
  let level: PineThinkingLevel;
  if (thinkingLevel) {
    if (!supported.includes(thinkingLevel))
      throw new Error(
        `${modelReference(chosen)} does not support thinking level ${thinkingLevel}. It supports: ${supported.join(", ") || "off"}.`,
      );
    level = thinkingLevel;
  } else {
    // Keep this session's level where the model has it, else the closest
    // level below it, so a cheaper model is not pushed to think harder.
    const wanted = usable.current?.thinkingLevel ?? "off";
    const rank = THINKING_LEVELS.indexOf(wanted);
    level =
      [...supported]
        .filter((candidate) => THINKING_LEVELS.indexOf(candidate) <= rank)
        .sort((a, b) => THINKING_LEVELS.indexOf(b) - THINKING_LEVELS.indexOf(a))
        .at(0) ??
      supported[0] ??
      "off";
  }
  return {
    providerId: chosen.providerId,
    modelId: chosen.modelId,
    thinkingLevel: level,
    ...(chosen.name ? { name: chosen.name } : {}),
  };
}

const approvalModeSchema = Type.Union(
  [
    Type.Literal("let-me-review"),
    Type.Literal("auto-approve"),
    Type.Literal("autonomous"),
    Type.Literal("YOLO"),
  ],
  {
    description:
      "The new session's approval mode; defaults to this session's. It cannot be less supervised than this session's mode, in the order let-me-review < auto-approve < autonomous < YOLO.",
  },
);

/**
 * Pine managing its own sessions: finding past conversations and starting
 * new ones. A new session never runs with less supervision than the one
 * that starts it; main checks that again before creating it.
 */
export function createSessionToolDefinitions(
  context: PineSessionToolContext,
): ToolDefinition[] {
  const searchParams = Type.Object({
    query: Type.String({
      description:
        'Words to find in session titles and message text. "*" lists the most recently updated sessions instead.',
    }),
    projectId: Type.Optional(
      Type.String({
        description: `Search only this project's sessions; the id comes from ${UI_PROJECT_LIST_TOOL_NAME}. Omit it to search all projects.`,
      }),
    ),
    limit: Type.Optional(
      Type.Integer({
        minimum: 1,
        maximum: MAX_SEARCH_LIMIT,
        description: `Maximum number of results; default ${DEFAULT_SEARCH_LIMIT}.`,
      }),
    ),
  });
  const searchTool = defineTool({
    name: UI_SESSION_SEARCH_TOOL_NAME,
    label: "Search Sessions",
    description:
      'Search the user\'s Pine sessions in all projects by title and message text. Returns matches newest first, each with its id, project and a matching snippet. Use it when the user refers to an earlier conversation or asks what they worked on; pass "*" to list the most recent sessions.',
    promptSnippet: `Use ${UI_SESSION_SEARCH_TOOL_NAME} when the user refers to an earlier conversation or asks what they worked on. When a new user message has nothing to do with this conversation and reads like a reply or instruction meant for another session (it answers a question this session never asked, or names work that happens elsewhere), find the session it fits with ${UI_SESSION_RELATIVES_TOOL_NAME} and recent sessions ("*"), forward it there with ${UI_SESSION_SEND_TOOL_NAME}, and tell the user where it went. A message that only starts a new topic belongs to this session`,
    parameters: searchParams,
    prepareArguments: (args) => args as Static<typeof searchParams>,
    execute: async (_toolCallId, params) => {
      const projectId = params.projectId?.trim();
      const { sessions } = await callSessionHost(context, {
        op: "search",
        query: sessionSearchQuery(params.query),
        ...(projectId ? { projectId } : {}),
        limit: Math.min(
          Math.max(Math.trunc(params.limit ?? DEFAULT_SEARCH_LIMIT), 1),
          MAX_SEARCH_LIMIT,
        ),
      });
      return {
        content: [
          {
            type: "text" as const,
            text: sessions.length
              ? sessions.map(describeSession).join("\n")
              : "No sessions match.",
          },
        ],
        details: { sessions },
      };
    },
  });

  const newParams = Type.Object({
    title: Type.Optional(
      Type.String({
        description:
          "A short sidebar title of a few words that names the new session's task, so the user can tell sessions apart. Write it in the user's language and in words the reader described in the user profile would use. Without a title, the sidebar shows the first message until Pine titles the session.",
      }),
    ),
    message: Type.String({
      description:
        "The new session's first message. The new session has no memory of this conversation, so include everything it needs and say what to report back.",
    }),
    relation: Type.Optional(
      Type.Union([Type.Literal("child"), Type.Literal("sibling")], {
        description:
          "child: a sub-session of this one, shown under it in the sidebar, that reports back when it finishes the work you give it; the default for a top-level session. sibling: a separate session beside this one. For a sub-session, sibling means another sub-session of the same parent, and it is the only choice.",
      }),
    ),
    projectId: Type.Optional(
      Type.String({
        description: `For a top-level sibling: the project to run in, with the id from ${UI_PROJECT_LIST_TOOL_NAME}. Sub-sessions always run in this session's project.`,
      }),
    ),
    approvalMode: Type.Optional(approvalModeSchema),
    model: Type.Optional(
      Type.String({
        description: `Only when the user explicitly asks for a lighter or a different model: the model the new session runs on, as providerId/modelId from ${UI_LIST_MODELS_TOOL_NAME}. A modelId alone works when only one provider offers it. Leave it out otherwise, so that Pine picks the model the user's default or subscription calls for.`,
      }),
    ),
    thinkingLevel: Type.Optional(
      Type.Union(
        THINKING_LEVELS.map((level) => Type.Literal(level)),
        {
          description:
            "Only when the user explicitly asks for one: the new session's thinking level, which the model must support. Leave it out otherwise. When model is given without it, the new session keeps this session's level, or the closest lower level the model supports.",
        },
      ),
    ),
  });
  const newTool = defineTool({
    name: UI_SESSION_NEW_TOOL_NAME,
    label: "Start Session",
    // Pine passes its own system prompt, so pi does not render promptSnippet
    // or promptGuidelines: the description has to carry the guidance.
    description: [
      "Start a Pine session that works on its own in the background, beginning with the given message. By default it is a sub-session of this one: it works like a subagent, appears under this session in the sidebar, and reports back when it finishes the work you give it. Returns the new session's id at once, without waiting for it. Use it on your own judgment when splitting the work gives a better or faster result; the user does not need to ask.",
      "",
      "Good uses:",
      "- Parallel work: pieces that need nothing from each other, such as separate research questions, changes to separate files or modules, or broad searches of a large codebase or the web. Start them all in the same step, one call each.",
      "- A long side investigation whose details would crowd this conversation when only its conclusion matters here.",
      "- Background research on a substantial task, when web_search is available: one sub-session that finds how others do this kind of task (established practices, references, prior art, common pitfalls) and reports the useful findings with sources, while you start on the task yourself.",
      "",
      "Do the work directly here instead when it is quick or a single lookup, when its steps must run in order, or when splitting saves little time. Keep the count small, usually one to three. Start a separate top-level session only when the user asks for one.",
      "",
      "- A sub-session has no memory of this conversation, so its first message must include everything it needs and say what to report back.",
      "- Give each sub-session a short title that names its task, so the user can tell them apart in the sidebar.",
      `- Keep working here on what is left instead of waiting. Pine delivers a notice each time a sub-session finishes, fails or waits for approval on work you gave it, so do not poll or sleep to wait; end your turn when nothing else is left. When the user talks with a sub-session directly, what was said reaches you in a <sub-session-updates> block with the next message here, or before your next step while you work. Use ${UI_SESSION_READ_TOOL_NAME} for more of its messages and ${UI_SESSION_SEND_TOOL_NAME} to give it follow-up work.`,
      "- A sub-session's report is a lead, not a verified fact. Check what a sub-session reports against the files or sources before relying on it.",
      `- Leave model and thinkingLevel out unless the user explicitly asks for a lighter or a different model or thinking level; then pick one from ${UI_LIST_MODELS_TOOL_NAME}.`,
    ].join("\n"),
    parameters: newParams,
    prepareArguments: (args) => args as Static<typeof newParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal) => {
      const message = params.message.trim();
      if (!message)
        throw new Error(
          "The first message is empty. Pass the task, with everything the new session needs, in message.",
        );
      const callerMode = context.getApprovalMode();
      const approvalMode = params.approvalMode ?? callerMode;
      if (!approvalModeWithin(approvalMode, callerMode))
        throw new Error(
          `This session is in ${callerMode}; a session it starts cannot use ${approvalMode}. Use ${callerMode} or a more supervised mode.`,
        );
      const isSubSession = context.getParentSessionId() !== undefined;
      const relation = params.relation ?? (isSubSession ? "sibling" : "child");
      if (relation === "child" && isSubSession)
        throw new Error(
          "This session is a sub-session, and sub-sessions go one level deep. Start a sibling instead.",
        );
      const projectId = params.projectId?.trim();
      const title = params.title?.trim().slice(0, 80);
      const usable = await context.usableModels();
      const plan =
        relation === "child" || isSubSession
          ? await context.subSessionPlan(usable)
          : undefined;
      const model = resolveSessionModel(
        usable,
        params.model?.trim() || (plan?.model && modelReference(plan.model)),
        params.thinkingLevel,
      );
      if (callerMode === "let-me-review") {
        const decision = await context.requestApproval({
          toolCallId,
          toolName: UI_SESSION_NEW_TOOL_NAME,
          subject: `New ${approvalMode} ${relation === "child" || isSubSession ? "sub-session" : "session"}${projectId ? ` in project ${projectId}` : ""}${model ? ` on ${model.name ?? modelReference(model)} (thinking ${model.thinkingLevel})` : ""}`,
          description: "Start a new session",
          evidence: message,
          signal,
        });
        if (decision.kind !== "allow")
          return {
            content: [
              {
                type: "text" as const,
                text: `The user did not start the session.${decision.reason ? ` ${decision.reason}` : ""}`,
              },
            ],
            details: { started: false },
          };
      }
      if (signal?.aborted) throw new Error("aborted");
      const result = await callSessionHost(context, {
        op: "start",
        ...(projectId ? { projectId } : {}),
        relation,
        ...(title ? { title } : {}),
        message,
        approvalMode,
        locale: context.getLocale(),
        ...(model
          ? {
              model: {
                providerId: model.providerId,
                modelId: model.modelId,
                thinkingLevel: model.thinkingLevel,
              },
            }
          : {}),
      });
      const on = model
        ? `, on ${modelReference(model)} with thinking ${model.thinkingLevel}`
        : "";
      const queued =
        plan?.queuedAt !== undefined &&
        model?.providerId === OCTAVO_ACCOUNT_PROVIDER_ID
          ? ` It waits in line, because the user's Octavo plan runs ${plan.queuedAt === 1 ? "one sub-session" : `${plan.queuedAt} sub-sessions`} at a time, and begins on its own when an earlier one finishes.`
          : "";
      return {
        content: [
          {
            type: "text" as const,
            text: result.parentSessionId
              ? `Started sub-session ${result.sessionId} (${result.approvalMode}${on}).${queued} Pine tells ${isSubSession ? "the parent session" : "you"} when it finishes this work or waits for approval; do not poll it, and keep working on what is left here.`
              : `Started session ${result.sessionId} in ${result.projectName} (${result.approvalMode}${on}). It runs on its own and does not report back; find it later with ${UI_SESSION_SEARCH_TOOL_NAME}.`,
          },
        ],
        details: { started: true, ...result, ...(model ? { model } : {}) },
      };
    },
  });

  const treeParams = Type.Object({
    projectId: Type.Optional(
      Type.String({
        description: "The project to show; defaults to this session's project.",
      }),
    ),
    limit: Type.Optional(
      Type.Integer({
        minimum: 1,
        maximum: MAX_SEARCH_LIMIT,
        description: `Maximum number of sessions outside folders to list, most recent first; default ${DEFAULT_SEARCH_LIMIT}.`,
      }),
    ),
  });
  const treeTool = defineTool({
    name: UI_SESSION_TREE_TOOL_NAME,
    label: "Show Session Folders",
    description: `Show a project's session folders as the sidebar shows them, with the sessions in each folder and the most recent sessions outside folders. Returns the revision that ${UI_SESSION_ORGANIZE_TOOL_NAME} needs.`,
    parameters: treeParams,
    prepareArguments: (args) => args as Static<typeof treeParams>,
    execute: async (_toolCallId, params) => {
      const projectId = params.projectId?.trim();
      const { tree } = await callSessionHost(context, {
        op: "tree",
        ...(projectId ? { projectId } : {}),
        limit: Math.min(
          Math.max(Math.trunc(params.limit ?? DEFAULT_SEARCH_LIMIT), 1),
          MAX_SEARCH_LIMIT,
        ),
      });
      return {
        content: [{ type: "text" as const, text: describeSessionTree(tree) }],
        details: { tree },
      };
    },
  });

  const organizeParams = Type.Object({
    projectId: Type.String({
      description: `The project whose folders and sessions to edit, as ${UI_SESSION_TREE_TOOL_NAME} shows it.`,
    }),
    revision: Type.String({
      description: `The revision from ${UI_SESSION_TREE_TOOL_NAME}. The edits are refused if the project's sessions changed since then; read the tree again and redo them.`,
    }),
    operations: Type.Array(
      Type.Object({
        op: Type.Union([
          Type.Literal("create_folder"),
          Type.Literal("rename_folder"),
          Type.Literal("delete_folder"),
          Type.Literal("move"),
          Type.Literal("rename_session"),
        ]),
        folderId: Type.Optional(
          Type.String({
            description:
              'Needed by rename_folder and delete_folder; optional for move. A folder created earlier in this call is "new:1", "new:2", … in creation order. For move, omit it to take the session out of its folder.',
          }),
        ),
        sessionId: Type.Optional(
          Type.String({ description: "Needed by move and rename_session." }),
        ),
        name: Type.Optional(
          Type.String({
            description:
              "Needed by create_folder, rename_folder and rename_session: the new folder or session name the user sees in the sidebar. Write it in the user's language and in words the reader described in the user profile would use.",
          }),
        ),
      }),
      {
        minItems: 1,
        maxItems: 100,
        description: "The edits, applied in order.",
      },
    ),
  });
  const organizeTool = defineTool({
    name: UI_SESSION_ORGANIZE_TOOL_NAME,
    label: "Organize Sessions",
    description: `Edit one project's session folders and session titles in one call: create, rename or delete folders, move sessions into or out of folders, and rename sessions the user asks about. Deleting a folder moves its sessions back to the project without deleting them. Sessions stay in their project. Use it when the user asks to tidy, file or rename their sessions, after reading the current layout with ${UI_SESSION_TREE_TOOL_NAME}. To retitle this session, use ${UI_SESSION_RENAME_TOOL_NAME} instead.`,
    promptSnippet: `Use ${UI_SESSION_TREE_TOOL_NAME} and then ${UI_SESSION_ORGANIZE_TOOL_NAME} when the user asks to tidy, file or rename their sessions`,
    parameters: organizeParams,
    prepareArguments: (args) => args as Static<typeof organizeParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal) => {
      const operations = params.operations.map(
        (edit, index): SessionTreeOperation => {
          const need = (value: string | undefined, field: string): string => {
            const trimmed = value?.trim();
            if (!trimmed)
              throw new Error(
                `Operation ${index + 1} (${edit.op}) needs ${field}.`,
              );
            return trimmed;
          };
          switch (edit.op) {
            case "create_folder":
              return { op: "create-folder", name: need(edit.name, "name") };
            case "rename_folder":
              return {
                op: "rename-folder",
                folderId: need(edit.folderId, "folderId"),
                name: need(edit.name, "name"),
              };
            case "delete_folder":
              return {
                op: "delete-folder",
                folderId: need(edit.folderId, "folderId"),
              };
            case "move":
              return {
                op: "move",
                sessionId: need(edit.sessionId, "sessionId"),
                folderId: edit.folderId?.trim() || null,
              };
            case "rename_session":
              return {
                op: "rename-session",
                sessionId: need(edit.sessionId, "sessionId"),
                name: need(edit.name, "name"),
              };
          }
        },
      );
      if (context.getApprovalMode() === "let-me-review") {
        const decision = await context.requestApproval({
          toolCallId,
          toolName: UI_SESSION_ORGANIZE_TOOL_NAME,
          subject: `Organize sessions (${operations.length} ${operations.length === 1 ? "change" : "changes"})`,
          description: "Edit session folders and titles",
          evidence: params.operations
            .map((edit) =>
              [edit.op, edit.folderId, edit.sessionId, edit.name]
                .filter(Boolean)
                .join(" "),
            )
            .join("\n"),
          signal,
        });
        if (decision.kind !== "allow")
          return denied(decision, "make these changes");
      }
      if (signal?.aborted) throw new Error("aborted");
      const { tree, createdFolderIds } = await callSessionHost(context, {
        op: "organize",
        projectId: params.projectId.trim(),
        revision: params.revision,
        operations,
      });
      return {
        content: [
          {
            type: "text" as const,
            text: `Done.${createdFolderIds.length ? ` New folder ids: ${createdFolderIds.join(", ")}.` : ""}\n${describeSessionTree(tree)}`,
          },
        ],
        details: { done: true, tree, createdFolderIds },
      };
    },
  });

  const renameParams = Type.Object({
    title: Type.String({
      description:
        "What this session is working on now: a short, specific phrase of at most 60 characters that names the work, not the wording of the request. Write it in the user's language and in words the reader described in the user profile would use.",
    }),
  });
  const renameTool = defineTool({
    name: UI_SESSION_RENAME_TOOL_NAME,
    label: "Retitle Session",
    description:
      "Set this session's title in the sidebar and tab to what it is working on now. If the user chose the current title themselves, Pine asks them before changing it.",
    promptSnippet: `Use ${UI_SESSION_RENAME_TOOL_NAME} to keep this session's title in step with the task it is working on`,
    promptGuidelines: [
      `When the user's message starts a new task or moves to a different area and the current title no longer describes the work, call ${UI_SESSION_RENAME_TOOL_NAME} once you understand what the new work is. Name the work, not the wording of the request.`,
      `Retitle at most once per new task, and not for follow-ups, corrections or steps within the same task. Pine titles a new session after its first exchange, so do not call ${UI_SESSION_RENAME_TOOL_NAME} in the first turn.`,
      `Call it alongside other work, without mentioning it in the reply. If it reports that the user will decide, do not suggest another title for the same task; if it reports that the user declined suggestions, leave the title alone for the rest of the session.`,
    ],
    parameters: renameParams,
    prepareArguments: (args) => args as Static<typeof renameParams>,
    execute: (_toolCallId, params) => {
      const result = context.renameCurrentSession(params.title);
      const text = result.renamed
        ? `Title set to "${result.title}".`
        : result.reason === "suggested"
          ? `The user chose this session's title, so Pine asks them whether to use "${result.title}" instead; the title changes only if they accept. Do not suggest another title for this task.`
          : result.reason === "declined"
            ? "The user asked for no title suggestions in this session; the title stays. Do not retitle this session again."
            : result.reason === "unchanged"
              ? "The title already says that."
              : "The title is empty, so nothing changed. Pass a short phrase naming the work.";
      return Promise.resolve({
        content: [{ type: "text" as const, text }],
        details: result,
      });
    },
  });

  const describeRelative = (session: AgentHostRelative, role: string) =>
    `- ${role}: ${session.title ?? "(untitled)"} (id: ${session.id}; ${describeState(session)}${session.updatedAt ? `; updated ${session.updatedAt}` : ""})`;
  const relativesTool = defineTool({
    name: UI_SESSION_RELATIVES_TOOL_NAME,
    label: "List Related Sessions",
    description:
      "List this session's parent, its sub-sessions and its siblings (the parent's other sub-sessions), with what each is doing now: its state and, while it runs, whether it is thinking, writing a message, calling a tool or waiting for one. These sessions can be read and messaged without review, so check here first when a user message seems meant for another session.",
    parameters: Type.Object({}),
    execute: async () => {
      const result = await callSessionHost(context, { op: "relatives" });
      const lines = [
        ...(result.parent ? [describeRelative(result.parent, "parent")] : []),
        ...result.children.map((child) =>
          describeRelative(child, "sub-session"),
        ),
        ...result.siblings.map((sibling) =>
          describeRelative(sibling, "sibling"),
        ),
      ];
      return {
        content: [
          {
            type: "text" as const,
            text: lines.length
              ? lines.join("\n")
              : "This session has no parent, sub-sessions or siblings.",
          },
        ],
        details: result,
      };
    },
  });

  /** Sessions past the relatives scope whose reading was approved; later pages need no new review. */
  const approvedReads = new Set<string>();
  const readParams = Type.Object({
    sessionId: Type.String({
      description: `The session to read: a parent, sub-session or sibling from ${UI_SESSION_RELATIVES_TOOL_NAME}, or any session from ${UI_SESSION_SEARCH_TOOL_NAME}.`,
    }),
    projectId: Type.Optional(
      Type.String({
        description: `The session's project id, from ${UI_SESSION_SEARCH_TOOL_NAME}. Needed for a session that is not this one's parent, sub-session or sibling.`,
      }),
    ),
    limit: Type.Optional(
      Type.Integer({
        minimum: 1,
        maximum: 50,
        description:
          "Maximum number of messages to read, counting back from the latest; default 10.",
      }),
    ),
    before: Type.Optional(
      Type.String({
        description:
          "The cursor an earlier read returned, to read the messages before it.",
      }),
    ),
  });
  const readTool = defineTool({
    name: UI_SESSION_READ_TOOL_NAME,
    label: "Read Session",
    description:
      'Read the latest messages of a session, as text with tool calls named in brackets, and what it is doing now. While it is writing a message, the latest page ends with the unfinished text so far, marked as such; treat that text as provisional, because the rest can change its meaning. Read without review: this session\'s parent, sub-sessions and siblings, and a session the user attached, which appears as an entry of kind "session" in a <pine_attachments> block (pass its session.sessionId and session.projectId here; its path is not a file). Any other session, found with ' +
      `${UI_SESSION_SEARCH_TOOL_NAME}, needs its projectId and is reviewed first, like other access beyond the current work: the user or the approval reviewer decides, depending on the approval mode. Read another session only when the user's request needs it.`,
    parameters: readParams,
    prepareArguments: (args) => args as Static<typeof readParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal, onUpdate) => {
      const before = params.before?.trim();
      const sessionId = params.sessionId.trim();
      const limit = Math.min(Math.max(Math.trunc(params.limit ?? 10), 1), 50);
      const relatives = await callSessionHost(context, { op: "relatives" });
      const isRelative = [
        relatives.parent,
        ...relatives.children,
        ...relatives.siblings,
      ].some((relative) => relative?.id === sessionId);
      // The user attaching a session is their consent to reading it.
      const attached = context
        .attachedSessions()
        .find((session) => session.sessionId === sessionId);
      let projectId: string | undefined;
      if (!isRelative) {
        projectId = params.projectId?.trim() || attached?.projectId;
        if (!projectId)
          throw new Error(
            `That session is not this session's parent, sub-session or sibling. Pass its projectId from ${UI_SESSION_SEARCH_TOOL_NAME} to read it.`,
          );
        if (
          !approvedReads.has(sessionId) &&
          attached?.projectId !== projectId
        ) {
          const { session } = await callSessionHost(context, {
            op: "describe",
            projectId,
            sessionId,
          });
          onUpdate?.(sessionProgress(sessionId, session.title));
          if (!session.current) {
            const decision = await context.reviewOutOfScope({
              toolCallId,
              toolName: UI_SESSION_READ_TOOL_NAME,
              subject: `Read session “${session.title ?? "Untitled"}” in ${session.projectName}`,
              description: "Read another session's messages",
              evidence: [
                "The session is not this session's parent, sub-session or sibling.",
                `Project: ${session.projectName}`,
                `${session.messageCount} messages, last updated ${session.updatedAt}`,
                session.snippet?.replace(/\s+/g, " ").trim(),
              ]
                .filter(Boolean)
                .join("\n"),
              signal,
            });
            if (decision.kind !== "allow")
              return {
                content: [
                  {
                    type: "text" as const,
                    text: `Reading that session was not approved, so nothing was read.${decision.kind === "deny" && decision.reason ? ` ${decision.reason}` : ""}`,
                  },
                ],
                details: { sessionId, title: session.title },
              };
          }
          approvedReads.add(sessionId);
        }
      }
      if (signal?.aborted) throw new Error("aborted");
      const result = await callSessionHost(context, {
        op: "read",
        sessionId,
        ...(projectId ? { projectId } : {}),
        limit,
        ...(before ? { before } : {}),
      });
      return {
        content: [{ type: "text" as const, text: describeSessionPage(result) }],
        details: { sessionId: result.sessionId, title: result.title },
      };
    },
  });

  type SendDelivery = "steer" | "turn" | undefined;
  const sendParams = Type.Object({
    sessionId: Type.String({
      description: `The session to message: a parent, sub-session or sibling from ${UI_SESSION_RELATIVES_TOOL_NAME}, or any session from ${UI_SESSION_SEARCH_TOOL_NAME}.`,
    }),
    projectId: Type.Optional(
      Type.String({
        description: `The session's project id, from ${UI_SESSION_SEARCH_TOOL_NAME}. Needed for a session that is not this one's parent, sub-session or sibling.`,
      }),
    ),
    message: Type.String({
      description:
        "What to tell the session. A running session reads it at its next step; an idle one starts a new turn with it.",
    }),
  });
  const sendTool = defineTool({
    name: UI_SESSION_SEND_TOOL_NAME,
    label: "Message Session",
    description:
      "Send a message to another session, such as follow-up work for a sub-session. The message is marked as coming from this session. This session's parent, sub-sessions and siblings are messaged without review; any other session, found with " +
      `${UI_SESSION_SEARCH_TOOL_NAME}, needs its projectId, and every message to it is reviewed first: the user or the approval reviewer decides, depending on the approval mode. When a user message plainly belongs to another session rather than this conversation, read the likely session first to confirm the fit, then forward the user's words unchanged, say they come from the user, and tell the user where the message went. When the fit is unclear, ask the user instead.`,
    parameters: sendParams,
    prepareArguments: (args) => args as Static<typeof sendParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal, onUpdate) => {
      const message = params.message.trim();
      if (!message)
        throw new Error("The message is empty. Pass what to tell the session.");
      const sessionId = params.sessionId.trim();
      const relatives = await callSessionHost(context, { op: "relatives" });
      const relative = [
        relatives.parent,
        ...relatives.children,
        ...relatives.siblings,
      ].find((candidate) => candidate?.id === sessionId);
      let projectId: string | undefined;
      let title = relative?.title;
      if (!relative) {
        projectId = params.projectId?.trim();
        if (!projectId)
          throw new Error(
            `That session is not this session's parent, sub-session or sibling. Pass its projectId from ${UI_SESSION_SEARCH_TOOL_NAME} to message it.`,
          );
        const { session } = await callSessionHost(context, {
          op: "describe",
          projectId,
          sessionId,
        });
        if (session.current)
          throw new Error("A session cannot message itself.");
        title = session.title;
        onUpdate?.(sessionProgress(sessionId, title));
        // Each message is new work for that session, so each one is reviewed.
        const decision = await context.reviewOutOfScope({
          toolCallId,
          toolName: UI_SESSION_SEND_TOOL_NAME,
          subject: `Message session “${session.title ?? "Untitled"}” in ${session.projectName}`,
          description: "Send a message to another session",
          evidence: [
            "The session is not this session's parent, sub-session or sibling.",
            `Project: ${session.projectName}`,
            `Last updated ${session.updatedAt}`,
            `Message: ${message}`,
          ].join("\n"),
          signal,
        });
        if (decision.kind !== "allow")
          return {
            content: [
              {
                type: "text" as const,
                text: `Messaging that session was not approved, so nothing was sent.${decision.kind === "deny" && decision.reason ? ` ${decision.reason}` : ""}`,
              },
            ],
            details: { sessionId, title, delivered: undefined as SendDelivery },
          };
      }
      if (signal?.aborted) throw new Error("aborted");
      const result = await callSessionHost(context, {
        op: "send",
        sessionId,
        ...(projectId ? { projectId } : {}),
        message,
        locale: context.getLocale(),
      });
      return {
        content: [
          {
            type: "text" as const,
            text:
              result.delivered === "steer"
                ? `Delivered to ${sessionId}; it reads the message at its next step.`
                : `Sent to ${sessionId}, which started a new turn.`,
          },
        ],
        details: { sessionId, title, delivered: result.delivered },
      };
    },
  });

  const stopParams = Type.Object({
    sessionId: Type.String({
      description: `The session to stop: one of this session's sub-sessions from ${UI_SESSION_RELATIVES_TOOL_NAME}, or another session from ${UI_SESSION_RELATIVES_TOOL_NAME} or ${UI_SESSION_SEARCH_TOOL_NAME}.`,
    }),
    projectId: Type.Optional(
      Type.String({
        description: `The session's project id, from ${UI_SESSION_SEARCH_TOOL_NAME}. Needed for a session that is not this one's parent, sub-session or sibling.`,
      }),
    ),
  });
  interface StopDetails {
    sessionId: string;
    title: string | undefined;
    stopped: boolean;
    idle?: boolean;
    declined?: boolean;
  }
  const stopTool = defineTool({
    name: UI_SESSION_STOP_TOOL_NAME,
    label: "Stop Session",
    description:
      "Stop another session's current turn, as the user's Stop button does; its pending approvals and questions end unanswered. The session stays in the sidebar with its messages and can be messaged again. This session's own sub-sessions are stopped without review; stopping any other session is reviewed first, because it interrupts work the user may be following: the user or the approval reviewer decides, depending on the approval mode. " +
      `Stop a sub-session that is off track, stuck or no longer needed instead of waiting for it; to redirect one without stopping it, use ${UI_SESSION_SEND_TOOL_NAME}. This session cannot stop itself.`,
    parameters: stopParams,
    prepareArguments: (args) => args as Static<typeof stopParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal) => {
      const sessionId = params.sessionId.trim();
      const relatives = await callSessionHost(context, { op: "relatives" });
      const child = relatives.children.find(
        (relative) => relative.id === sessionId,
      );
      const relative =
        child ??
        [relatives.parent, ...relatives.siblings].find(
          (candidate) => candidate?.id === sessionId,
        );
      const notRunning = (title: string | undefined) => ({
        content: [
          {
            type: "text" as const,
            text: `Session ${title ?? sessionId} has no turn running; there was nothing to stop.`,
          },
        ],
        details: {
          sessionId,
          title,
          stopped: false,
          idle: true,
        } as StopDetails,
      });
      let projectId: string | undefined;
      let title = relative?.title;
      let state = relative?.state;
      let projectName: string | undefined;
      if (!relative) {
        projectId = params.projectId?.trim();
        if (!projectId)
          throw new Error(
            `That session is not this session's parent, sub-session or sibling. Pass its projectId from ${UI_SESSION_SEARCH_TOOL_NAME} to stop it.`,
          );
        const described = await callSessionHost(context, {
          op: "describe",
          projectId,
          sessionId,
        });
        if (described.session.current)
          throw new Error(
            "A session cannot stop itself. End this turn instead.",
          );
        title = described.session.title;
        state = described.state;
        projectName = described.session.projectName;
      }
      if (state === "idle") return notRunning(title);
      // Stopping interrupts work the user may be following elsewhere, so
      // only this session's own sub-sessions skip the review.
      if (!child) {
        const decision = await context.reviewOutOfScope({
          toolCallId,
          toolName: UI_SESSION_STOP_TOOL_NAME,
          subject: `Stop session “${title ?? "Untitled"}”${projectName ? ` in ${projectName}` : ""}`,
          description: "Stop another session's current turn",
          evidence: [
            relative
              ? "The session is this session's parent or sibling, not a sub-session it started."
              : "The session is not this session's parent, sub-session or sibling.",
            ...(projectName ? [`Project: ${projectName}`] : []),
            `It is ${state === "awaiting-approval" ? "waiting for an approval" : "running"}; stopping ends its current turn, and it can be messaged again later.`,
          ].join("\n"),
          signal,
        });
        if (decision.kind !== "allow")
          return {
            content: [
              {
                type: "text" as const,
                text: `Stopping that session was not approved; it keeps running.${decision.kind === "deny" && decision.reason ? ` ${decision.reason}` : ""}`,
              },
            ],
            details: {
              sessionId,
              title,
              stopped: false,
              declined: true,
            },
          };
      }
      if (signal?.aborted) throw new Error("aborted");
      const { stopped } = await callSessionHost(context, {
        op: "stop",
        sessionId,
        ...(projectId ? { projectId } : {}),
      });
      if (!stopped) return notRunning(title);
      return {
        content: [
          {
            type: "text" as const,
            text: `Stopped the current turn of session ${title ?? sessionId}. It stays in the sidebar; use ${UI_SESSION_SEND_TOOL_NAME} to give it more work.`,
          },
        ],
        details: { sessionId, title, stopped: true },
      };
    },
  });

  const deleteParams = Type.Object({
    projectId: Type.String({
      description: `The session's project id, from ${UI_SESSION_SEARCH_TOOL_NAME} or ${UI_SESSION_TREE_TOOL_NAME}.`,
    }),
    sessionId: Type.String({ description: "The session to delete." }),
  });
  const deleteTool = defineTool({
    name: UI_SESSION_DELETE_TOOL_NAME,
    label: "Delete Session",
    description:
      "Permanently delete one of the user's sessions, together with its sub-sessions. Unless the permission mode is YOLO, Pine asks the user to confirm every deletion. The current session cannot be deleted; a session open in a tab is stopped and its tab closes.",
    parameters: deleteParams,
    prepareArguments: (args) => args as Static<typeof deleteParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal) => {
      const projectId = params.projectId.trim();
      const sessionId = params.sessionId.trim();
      const { session, subSessionCount } = await callSessionHost(context, {
        op: "describe",
        projectId,
        sessionId,
      });
      if (session.current) throw new Error("A session cannot delete itself.");
      // Deleting cannot be undone, so the user decides, never a reviewer.
      const decision = await context.requestApproval({
        toolCallId,
        toolName: UI_SESSION_DELETE_TOOL_NAME,
        subject: `Delete session “${session.title ?? "Untitled"}” permanently`,
        description: "Delete a session",
        evidence: [
          `Project: ${session.projectName}`,
          `${session.messageCount} messages, last updated ${session.updatedAt}`,
          subSessionCount
            ? `Its ${subSessionCount} ${subSessionCount === 1 ? "sub-session is" : "sub-sessions are"} deleted too.`
            : undefined,
          session.snippet?.replace(/\s+/g, " ").trim(),
        ]
          .filter(Boolean)
          .join("\n"),
        signal,
      });
      if (decision.kind !== "allow")
        return denied(decision, "delete the session");
      if (signal?.aborted) throw new Error("aborted");
      const { deleted } = await callSessionHost(context, {
        op: "delete",
        projectId,
        sessionId,
      });
      return {
        content: [
          {
            type: "text" as const,
            text: deleted
              ? `Deleted session ${session.title ?? sessionId}.`
              : "The session was already gone.",
          },
        ],
        details: { done: deleted, projectId, title: session.title },
      };
    },
  });

  return [
    searchTool,
    newTool,
    treeTool,
    organizeTool,
    renameTool,
    deleteTool,
    relativesTool,
    readTool,
    sendTool,
    stopTool,
  ] as ToolDefinition[];
}
