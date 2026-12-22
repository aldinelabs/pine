import { replayTodoState, type TaskState } from "@pine/rpiv-todo";

/** The parts of a session entry that tell where a run ended and began. */
interface RunEntry {
  type?: unknown;
  message?: { role?: unknown; stopReason?: unknown };
}

/** What sets a run off: the user, or a notice such as a finished process. */
function startsRun({ type, message }: RunEntry): boolean {
  return (
    type === "custom_message" ||
    (type === "message" && message?.role === "user")
  );
}

function endsRun({ type, message }: RunEntry): boolean {
  return (
    type === "message" &&
    message?.role === "assistant" &&
    message.stopReason !== "toolUse"
  );
}

/**
 * The session's task list, and which of its completed tasks had already left
 * the Todos card: those completed before the last run began, as the card drops
 * them at that moment while the session is open.
 */
export function restoreTodos(entries: readonly unknown[]): {
  todos: TaskState;
  hiddenTodoIds: number[];
} {
  let hasEnded = false;
  let lastRunStart = 0;
  for (const [index, entry] of entries.entries()) {
    if (endsRun(entry as RunEntry)) hasEnded = true;
    else if (hasEnded && startsRun(entry as RunEntry)) {
      hasEnded = false;
      lastRunStart = index;
    }
  }
  const todos = replayTodoState(entries);
  const before = replayTodoState(entries.slice(0, lastRunStart));
  // A cleared list restarts its ids, so the earlier ones mean other tasks.
  if (todos.nextId < before.nextId) return { todos, hiddenTodoIds: [] };
  const completed = (state: TaskState) =>
    state.tasks.filter(({ status }) => status === "completed");
  const earlier = new Set(completed(before).map(({ id }) => id));
  return {
    todos,
    hiddenTodoIds: completed(todos)
      .map(({ id }) => id)
      .filter((id) => earlier.has(id)),
  };
}
