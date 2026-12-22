import { expect, it } from "vitest";
import { restoreTodos } from "../sessionTodos";

const user = { type: "message", message: { role: "user" } };
const notice = { type: "custom_message" };
const reply = (stopReason: string) => ({
  type: "message",
  message: { role: "assistant", stopReason },
});
/** A todo result: a letter per task, "x" for a completed one. */
const todo = (tasks: string) => ({
  type: "message",
  message: {
    role: "toolResult",
    toolName: "todo",
    details: {
      action: "update",
      params: {},
      tasks: [...tasks].map((mark, index) => ({
        id: index + 1,
        subject: "Task",
        status: mark === "x" ? "completed" : "pending",
      })),
      nextId: tasks.length + 1,
    },
  },
});
const hidden = (...entries: unknown[]) => restoreTodos(entries).hiddenTodoIds;
const call = reply("toolUse");

it("hides what was completed before the last run began", () => {
  const first = [user, call, todo("x--"), reply("stop")];
  expect(hidden(...first)).toEqual([]);
  expect(hidden(...first, user)).toEqual([1]);
  expect(hidden(...first, user, call, todo("xx-"), reply("stop"))).toEqual([1]);
  expect(hidden(...first, notice, call, todo("xx-"))).toEqual([1]);
});

it("does not take a steering message or a retry for a new run", () => {
  expect(hidden(user, call, todo("x-"), user, reply("stop"))).toEqual([]);
  expect(hidden(user, call, todo("x-"), reply("error"), call)).toEqual([]);
});

it("shows a task that was opened again and a list begun anew", () => {
  const first = [user, call, todo("xx-"), reply("stop"), user, call];
  expect(hidden(...first, todo("-x-"))).toEqual([2]);
  expect(hidden(...first, todo("x"))).toEqual([]);
});

it("restores the list itself", () => {
  expect(restoreTodos([user, call, todo("x-")]).todos.tasks).toHaveLength(2);
  expect(restoreTodos([])).toMatchObject({
    todos: { tasks: [] },
    hiddenTodoIds: [],
  });
});
