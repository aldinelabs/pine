import { expect, it } from "vitest";
import type { PineRuntimeEvent } from "../../agent/protocol";
import { WorkingSessions } from "../workingSessions";

function follow() {
  const changes: boolean[] = [];
  const sessions = new WorkingSessions((working) => changes.push(working));
  const send = (event: object) => sessions.observe(event as PineRuntimeEvent);
  return {
    changes,
    sessions,
    run: (sessionId: string, state: string) =>
      send({ type: "run-state", sessionId, state }),
    send,
  };
}

it("works from the first run that starts to the last that ends", () => {
  const { changes, run } = follow();
  run("a", "running");
  run("b", "running");
  run("a", "idle");
  run("b", "aborting");
  expect(changes).toEqual([true]);
  run("b", "failed");
  expect(changes).toEqual([true, false]);
});

it.each(["approval", "questionnaire"])(
  "does not count a run that waits for the user's %s",
  (kind) => {
    const { changes, run, send } = follow();
    const ask = (step: string, requestId: string) =>
      send({ type: `${kind}-${step}`, sessionId: "a", requestId });
    run("a", "running");
    ask("request", "1");
    ask("request", "2");
    expect(changes).toEqual([true, false]);
    // Another session has something to do.
    run("b", "running");
    run("b", "idle");
    expect(changes).toEqual([true, false, true, false]);
    ask("decided", "1");
    expect(changes).toHaveLength(4);
    ask("decided", "2");
    expect(changes.at(-1)).toBe(true);
  },
);

it("does not take an old question for one of the next run", () => {
  const { changes, run, send } = follow();
  run("a", "running");
  send({ type: "approval-request", sessionId: "a", requestId: "1" });
  run("a", "idle");
  run("a", "running");
  expect(changes).toEqual([true, false, true]);
});

it("ignores background tasks", () => {
  const { changes, send } = follow();
  send({
    type: "background-tasks",
    sessionId: "a",
    tasks: [{ status: "running" }],
  });
  expect(changes).toEqual([]);
});
