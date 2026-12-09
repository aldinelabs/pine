import { type Static, type TSchema, Type } from "typebox";

/**
 * The tool name is the persistence key for branch replay. Keep it verbatim so
 * sessions written by the upstream extension replay in Pine.
 */
export const TODO_TOOL_NAME = "todo";
export const TODO_TOOL_LABEL = "Todo";

export const TASK_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "deleted",
] as const;
export const TASK_ACTIONS = [
  "create",
  "update",
  "list",
  "get",
  "delete",
  "clear",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskAction = (typeof TASK_ACTIONS)[number];

export interface Task {
  id: number;
  subject: string;
  activeForm?: string;
  status: TaskStatus;
  blockedBy?: number[];
  owner?: string;
  metadata?: Record<string, unknown>;
}

export interface TaskState {
  tasks: Task[];
  nextId: number;
}

/**
 * Every `todo` result carries this snapshot under `details`; replay reads the
 * latest one back. Field names are pinned by cross-version compatibility.
 */
export interface TaskDetails {
  action: TaskAction;
  params: Record<string, unknown>;
  tasks: Task[];
  nextId: number;
  error?: string;
}

/** One step of a batch `create`. */
export interface TaskCreateItem {
  subject?: string;
  activeForm?: string;
  status?: TaskStatus;
  dependsOn?: number[];
  blockedBy?: number[];
}

/** Open input bag the reducer accepts. */
export interface TaskMutationParams {
  [key: string]: unknown;
  subject?: string;
  activeForm?: string;
  status?: TaskStatus;
  blockedBy?: number[];
  addBlockedBy?: number[];
  removeBlockedBy?: number[];
  owner?: string;
  metadata?: Record<string, unknown>;
  id?: number;
  includeDeleted?: boolean;
  tasks?: TaskCreateItem[];
}

export function emptyTaskState(): TaskState {
  return { tasks: [], nextId: 1 };
}

/**
 * A plain string enum, like pi-ai's `StringEnum`: some providers reject the
 * `anyOf` of literals that `Type.Union` produces.
 */
function stringEnum<const T extends readonly string[]>(
  values: T,
  options: { description?: string } = {},
) {
  return Type.Unsafe<T[number]>({
    type: "string",
    enum: [...values],
    ...options,
  } as TSchema);
}

/** Statuses a task may start with. */
export const CREATE_STATUSES = ["pending", "in_progress"] as const;

const TaskCreateItemSchema = Type.Object({
  subject: Type.String({
    description: "The step as a short imperative phrase, shown to the user.",
  }),
  activeForm: Type.Optional(
    Type.String({
      description:
        "Present-continuous label shown to the user while the step is in_progress.",
    }),
  ),
  status: Type.Optional(
    stringEnum(CREATE_STATUSES, {
      description:
        "Starting status: in_progress for the step you begin now, otherwise pending (the default).",
    }),
  ),
  dependsOn: Type.Array(Type.Number(), {
    description:
      "1-based positions of earlier steps in this tasks array whose results this step needs; [] when it needs none.",
  }),
  blockedBy: Type.Optional(
    Type.Array(Type.Number(), {
      description: "Ids of existing tasks this step depends on.",
    }),
  ),
});

/** Every `description` doubles as LLM-facing prompt copy. */
export const TodoParamsSchema = Type.Object({
  action: stringEnum(TASK_ACTIONS),
  tasks: Type.Optional(
    Type.Array(TaskCreateItemSchema, {
      description:
        "create: every step of a new list, in the order you will do them. Start a list with this rather than subject.",
    }),
  ),
  subject: Type.Optional(
    Type.String({
      description:
        "create: one task added to a list already under way, as a short imperative phrase shown to the user. update: the reworded step.",
    }),
  ),
  activeForm: Type.Optional(
    Type.String({
      description:
        "Present-continuous label shown to the user while the task is in_progress.",
    }),
  ),
  status: Type.Optional(
    stringEnum(TASK_STATUSES, {
      description:
        "update: the task's new status. create with subject: pending or in_progress. list: return only tasks with this status.",
    }),
  ),
  blockedBy: Type.Optional(
    Type.Array(Type.Number(), {
      description:
        "create with subject: ids of the tasks this one depends on; required, [] when it depends on none.",
    }),
  ),
  addBlockedBy: Type.Optional(
    Type.Array(Type.Number(), {
      description: "update: task ids to add to this task's dependencies.",
    }),
  ),
  removeBlockedBy: Type.Optional(
    Type.Array(Type.Number(), {
      description: "update: task ids to remove from this task's dependencies.",
    }),
  ),
  owner: Type.Optional(
    Type.String({ description: "Agent or person assigned to this task." }),
  ),
  metadata: Type.Optional(
    Type.Record(Type.String(), Type.Unknown(), {
      description:
        "Free-form metadata. On update, keys are merged, and a key set to null is removed.",
    }),
  ),
  id: Type.Optional(
    Type.Number({
      description: "Task id; required for update, get, and delete.",
    }),
  ),
  includeDeleted: Type.Optional(
    Type.Boolean({
      description: "list: also return deleted tasks. Default: false.",
    }),
  ),
});

export type TodoParams = Static<typeof TodoParamsSchema>;

export const TODO_DESCRIPTION = `Keep a task list that shows the user your progress through multi-step work. Use it when the work needs about three or more distinct steps, touches several files or parts, mixes investigation with changes and checks, or when the user gives you a list of things to do. Skip it for a one-step change, a quick question, a single command, or an explanation.

Create the list right after you understand the request and before doing the work, in one create call whose tasks hold every step in the order you will do it; a list never starts with a single step. Make each step a concrete piece of work with a visible outcome, usually 3-8 steps rather than one umbrella task, and make a step depend only on earlier steps whose results it needs. Add verification as its own step when the work needs it. The list plans what is ahead, so leave out work you have already finished.

While you work, keep exactly one task in_progress so the user sees where you are: mark a step in_progress, with an activeForm, before starting it, and mark it completed as soon as it is done and verified, one update at a time rather than in batches. If tests fail or the work is partial, keep the task in_progress and add a task for the blocker. Keep the list truthful as plans change: add a discovered step with a single-task create, reword a step whose scope changed, delete one that is no longer needed, and adjust dependencies with addBlockedBy and removeBlockedBy. Before your final reply, no finished work should still be pending or in_progress.

Actions: create, update, list (hides deleted tasks unless includeDeleted is true), get, delete (keeps the task as deleted), and clear (removes every task). Status moves pending → in_progress → completed.`;

/**
 * Pine passes its own system prompt, so pi never renders the snippet and
 * guidelines. The description carries all guidance; the guideline array stays
 * empty and exported because the tool definition still references it.
 */
export const TODO_PROMPT_SNIPPET =
  "Track multi-step work as a list of steps the user can follow";

export const TODO_PROMPT_GUIDELINES: readonly string[] = [];
