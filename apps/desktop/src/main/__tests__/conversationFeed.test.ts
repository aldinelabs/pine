// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import type { PineSessionEvent } from "../../shared/agent";
import type { DeviceConversation } from "../../shared/deviceConversations";
import { ConversationFeed } from "../conversationFeed";

const listed = {
  sessionId: "s1",
  projectId: "p1",
  projectName: "Pine",
  title: "Fix it",
  updatedAt: "2026-12-28T00:00:00.000Z",
};
const list = vi.fn(() => Promise.resolve([{ ...listed }]));
let feed: ConversationFeed;

beforeEach(() => {
  list.mockClear();
  feed = new ConversationFeed({ list, settleMs: 5 });
});

const see = (event: Record<string, unknown>) =>
  feed.observe({ sessionId: "s1", ...event } as unknown as PineSessionEvent);

function follow() {
  const reader = feed.response().body!.getReader();
  return {
    next: async () => {
      const { value } = await reader.read();
      const { conversations } = JSON.parse(new TextDecoder().decode(value)) as {
        conversations: DeviceConversation[];
      };
      return conversations;
    },
    leave: () => reader.cancel(),
  };
}

it("sends the list, then each change of what a conversation does", async () => {
  const reader = follow();
  expect(await reader.next()).toEqual([{ ...listed, status: "idle" }]);
  const steps: Array<[Record<string, unknown>, string]> = [
    [{ type: "run-state", state: "running" }, "running"],
    [{ type: "approval-request", requestId: "a" }, "approval"],
    [{ type: "questionnaire-request", requestId: "q" }, "approval"],
    [{ type: "approval-decided", requestId: "a" }, "answer"],
    [{ type: "questionnaire-decided", requestId: "q" }, "running"],
    [{ type: "run-state", state: "idle" }, "unread"],
    [{ type: "session-read" }, "idle"],
  ];
  let before = "idle";
  for (const [event, status] of steps) {
    see(event);
    // What changes nothing on the list is not sent.
    if (status !== before) expect((await reader.next())[0].status).toBe(status);
    before = status;
  }
  expect(list).toHaveBeenCalledTimes(1);
});

it("reads the list again when conversations change", async () => {
  const reader = follow();
  await reader.next();
  list.mockResolvedValueOnce([{ ...listed, title: "Fixed" }]);
  see({ type: "session-updated" });
  expect((await reader.next())[0].title).toBe("Fixed");
});

it("leaves out what moved to another device, until it is back", async () => {
  let isAway = false;
  feed = new ConversationFeed({
    list,
    isElsewhere: () => isAway,
    settleMs: 5,
  });
  const reader = follow();
  expect(await reader.next()).toHaveLength(1);
  isAway = true;
  feed.placesChanged();
  expect(await reader.next()).toEqual([]);
  isAway = false;
  feed.placesChanged();
  expect(await reader.next()).toHaveLength(1);
  expect(list).toHaveBeenCalledTimes(1);
});

it("does nothing while nobody follows, and is up to date afterwards", async () => {
  const first = follow();
  await first.next();
  await first.leave();
  see({ type: "run-state", state: "running" });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(list).toHaveBeenCalledTimes(1);
  expect((await follow().next())[0].status).toBe("running");
  expect(list).toHaveBeenCalledTimes(2);
});

it("tells a listener here the same, until it leaves", async () => {
  const listener = vi.fn();
  const leave = feed.follow(listener);
  await expect.poll(() => listener.mock.calls.length).toBe(1);
  expect(listener).toHaveBeenLastCalledWith([{ ...listed, status: "idle" }]);
  see({ type: "run-state", state: "running" });
  await expect.poll(() => listener.mock.calls.length).toBe(2);
  leave();
  see({ type: "run-state", state: "idle" });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(listener).toHaveBeenCalledTimes(2);
});
