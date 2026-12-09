import { type Static, Type } from "typebox";
import {
  deriveTaskNameFromCommand,
  formatSize,
  normalizeTaskName,
} from "./format";
import { DEFAULT_LOG_BYTES, MAX_LOG_BYTES } from "./types";

export const BG_RUN_TOOL_LABEL = "Background Run";
export const BG_STATUS_TOOL_LABEL = "Background Status";
export const BG_LOGS_TOOL_LABEL = "Background Logs";
export const BG_KILL_TOOL_LABEL = "Background Kill";

/**
 * Upstream's `isAgent` and `surviveReload` are dropped: Pine has no child Pi
 * telemetry or extension reload. `privileged` is Pine's: it asks to run the
 * task outside the project sandbox, which requires approval.
 */
export const BgRunParamsSchema = Type.Object({
  name: Type.String({
    description:
      "Label for the task in Pine's background task panel, which the user sees: 2-6 words in the user's language that say what the task does, rather than the raw command.",
  }),
  command: Type.String({
    description: "Shell command to run.",
  }),
  description: Type.Optional(
    Type.String({
      description: "Longer context about what the task is for.",
    }),
  ),
  timeoutSeconds: Type.Optional(
    Type.Number({
      description:
        "Seconds the task may run; when exceeded, it is stopped and marked failed. Default: no limit.",
    }),
  ),
  notifyOnCompletion: Type.Optional(
    Type.Boolean({
      description:
        "Send a <background-task-notification> when the task ends. Default: true. Set false only when you will monitor the task yourself with bg_status and bg_logs.",
    }),
  ),
  triggerOnCompletion: Type.Optional(
    Type.Boolean({
      description:
        "Start a new agent turn when that notification arrives after your turn has ended. Default: true. Has no effect when notifyOnCompletion is false.",
    }),
  ),
  privileged: Type.Optional(
    Type.Boolean({
      description:
        "Run with the user's native permissions, outside Pine's project sandbox. Default: false. Needed for network access, local servers, and paths outside the shared project folders; a privileged launch goes through approval before it starts.",
    }),
  ),
});

export const BgStatusParamsSchema = Type.Object({
  taskId: Type.Optional(
    Type.String({
      description:
        "Task ID or an unambiguous prefix. Omit to list all running and recent tasks.",
    }),
  ),
});

export const BgLogsParamsSchema = Type.Object({
  taskId: Type.String({ description: "Task ID or an unambiguous prefix." }),
  maxBytes: Type.Optional(
    Type.Number({
      description: `Maximum bytes to return, up to ${formatSize(MAX_LOG_BYTES)}. Default: ${formatSize(DEFAULT_LOG_BYTES)}. Ask for no more than you need, since the output enters your context.`,
    }),
  ),
  tail: Type.Optional(
    Type.Boolean({
      description:
        "Read the end of the output when true, the start when false. Default: true.",
    }),
  ),
});

export const BgKillParamsSchema = Type.Object({
  taskId: Type.String({
    description: "Task ID or an unambiguous prefix of the task to stop.",
  }),
});

export type BgRunParams = Static<typeof BgRunParamsSchema>;
export type BgStatusParams = Static<typeof BgStatusParamsSchema>;
export type BgLogsParams = Static<typeof BgLogsParamsSchema>;
export type BgKillParams = Static<typeof BgKillParamsSchema>;

/**
 * Accept the upstream argument shape too: a missing name falls back to the
 * description or the command, and upstream-only flags are ignored.
 */
export function prepareBgRunArguments(args: unknown): BgRunParams {
  if (!args || typeof args !== "object")
    throw new Error("bg_run arguments must be an object");
  const input = args as Record<string, unknown>;
  if (typeof input.command !== "string")
    throw new Error("bg_run requires command string");
  const prepared: BgRunParams = {
    command: input.command,
    name:
      normalizeTaskName(input.name) ??
      normalizeTaskName(input.description) ??
      deriveTaskNameFromCommand(input.command),
  };
  if (typeof input.description === "string")
    prepared.description = input.description;
  if (typeof input.timeoutSeconds === "number")
    prepared.timeoutSeconds = input.timeoutSeconds;
  if (typeof input.notifyOnCompletion === "boolean")
    prepared.notifyOnCompletion = input.notifyOnCompletion;
  if (typeof input.triggerOnCompletion === "boolean")
    prepared.triggerOnCompletion = input.triggerOnCompletion;
  if (typeof input.privileged === "boolean")
    prepared.privileged = input.privileged;
  return prepared;
}

export const BG_RUN_DESCRIPTION = `Start a shell command in the background and return at once with a task ID and output file. When the task completes, fails, or is stopped, a <background-task-notification> arrives on its own: during your turn if you are still working, otherwise as a new turn. So do not sleep or call bg_status or bg_logs to wait for it; continue with work that does not need the result, or end your turn. The notification is the task's final state; read bg_logs only when you need the output. Output shown to you is capped at ${formatSize(MAX_LOG_BYTES)}; the full output stays in the output file.`;

/**
 * Pine passes its own system prompt, so pi never renders the snippets and
 * guidelines below. The descriptions carry all guidance; the guideline arrays
 * stay empty and exported because the tool definitions still reference them.
 */
export const BG_RUN_PROMPT_SNIPPET =
  "Start a long-running shell command in the background";

export const BG_RUN_PROMPT_GUIDELINES: readonly string[] = [];

export const BG_STATUS_DESCRIPTION =
  "Show the state of one background task, or list the running and recent tasks in this session. Use it when the user asks for an update, when you turned off completion notifications, or when a task seems stuck. It reports a single moment and does not wait, so calling it repeatedly is not a way to wait for a task; a <background-task-notification> already gives the final state.";

export const BG_STATUS_PROMPT_SNIPPET =
  "Show the state of one or all background tasks";

export const BG_STATUS_PROMPT_GUIDELINES: readonly string[] = [];

export const BG_LOGS_DESCRIPTION = `Read the output of a background task, from the end by default. Use it when you need the output, such as after a notification reports a failure. It does not wait for the task, so do not call it repeatedly to watch for completion. Output is capped at ${formatSize(MAX_LOG_BYTES)}; when truncated, the result points to the full output file.`;

export const BG_LOGS_PROMPT_SNIPPET = "Read the output of a background task";

export const BG_LOGS_PROMPT_GUIDELINES: readonly string[] = [];

export const BG_KILL_DESCRIPTION =
  "Stop a running background task. Use it when the user asks to stop a task or when you no longer need it. Fails if the task ID is unknown or the task has already ended.";

export const BG_KILL_PROMPT_SNIPPET = "Stop a running background task";

export const BG_KILL_PROMPT_GUIDELINES: readonly string[] = [];
