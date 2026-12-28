import { describe, expect, it, vi } from "vitest";
import type { SessionUpdatesBatch } from "../../../shared/sessions";
import {
  SessionUpdatesInbox,
  updatesLeftBehind,
  type SessionUpdatesMessage,
} from "../session-updates";

/** Main's side: holds updates until they are stored. */
function setup(...held: string[]) {
  const appended: SessionUpdatesMessage[] = [];
  const state = { held, running: false, stores: true };
  const inbox = new SessionUpdatesInbox({
    pull: (except) => {
      const ids = state.held.filter((id) => !except.includes(id));
      return Promise.resolve(ids.length ? { ids, content: ids.join() } : null);
    },
    stored: (ids) => {
      if (!state.stores) return Promise.reject(new Error("No answer"));
      state.held = state.held.filter((id) => !ids.includes(id));
      return Promise.resolve();
    },
    leftBehind: () => [] as SessionUpdatesBatch[],
    isRunning: () => state.running,
    append: (message) => {
      appended.push(message);
      return Promise.resolve();
    },
  });
  return { inbox, state, appended };
}

describe("SessionUpdatesInbox", () => {
  it("does not wake an idle session, and tells it at its next run", async () => {
    const { inbox, appended } = setup("a", "b");
    expect(await inbox.deliverWhileRunning()).toBe(false);
    expect(appended).toEqual([]);
    expect(await inbox.forRunStart()).toMatchObject({
      content: "a,b",
      display: false,
      details: { ids: ["a", "b"] },
    });
  });

  it("tells each update once when both paths ask before it is stored", async () => {
    const { inbox, state, appended } = setup("a");
    state.running = true;
    const [, start] = await Promise.all([
      inbox.deliverWhileRunning(),
      inbox.forRunStart(),
    ]);
    expect(appended).toHaveLength(1);
    expect(start).toBeUndefined();
    state.held.push("b");
    await inbox.deliverWhileRunning();
    expect(appended.map((message) => message.content)).toEqual(["a", "b"]);
  });

  it("tells a run again what the run before failed to take", async () => {
    const { inbox } = setup("a");
    await inbox.forRunStart();
    expect((await inbox.forRunStart())?.content).toBe("a");
  });

  it("does not repeat a stored update when main did not hear of it", async () => {
    const { inbox, state } = setup("a");
    state.stores = false;
    inbox.observe(await inbox.forRunStart());
    await vi.waitFor(async () =>
      expect(await inbox.forRunStart()).toBeUndefined(),
    );
    expect(state.held).toEqual(["a"]);
  });
});

describe("updatesLeftBehind", () => {
  const entry = (...ids: string[]) => ({
    type: "custom_message",
    customType: "pine.session-updates",
    content: ids.join(),
    details: { ids },
  });

  it("finds updates told only on a branch the conversation left", () => {
    const [a, b] = [entry("a"), entry("b")];
    expect(updatesLeftBehind([a, b], [a])).toEqual([
      { ids: ["b"], content: "b" },
    ]);
    expect(updatesLeftBehind([a, b, entry("b")], [a, b])).toEqual([]);
  });
});
