import { expect, it } from "vitest";
import type { PineContentBlock } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import { createNetworkErrorLayout, isNetworkError } from "../networkErrors";

let id = 0;
const say = (
  role: "assistant" | "user",
  ...blocks: PineContentBlock[]
): PineTranscriptMessage => ({
  id: `m${++id}`,
  role,
  status: "complete",
  createdAt: "2026-12-27T00:00:00.000Z",
  blocks,
});
const text = (value: string): PineContentBlock => ({
  type: "text",
  text: value,
});
const failure = (message = "Connection error.: read ECONNRESET") =>
  say("assistant", { type: "error", error: { message, retryable: true } });
const blocksOf = (messages: readonly PineTranscriptMessage[]) =>
  messages.map(({ blocks }) => blocks);

it.each([
  ["Connection error.: read ECONNRESET", true],
  [
    "Request timed out.: Connect Timeout Error (attempted addresses: 192.0.2.1:443, timeout: 10000ms) (UND_ERR_CONNECT_TIMEOUT)",
    true,
  ],
  ["Retry failed after 3 attempts: Connection error.", true],
  ["429 rate limit exceeded", false],
  ["Overloaded", false],
])("tells a broken connection from an answer: %s", (message, expected) => {
  expect(isNetworkError(message)).toBe(expected);
});

it("leaves a transcript without broken connections as it is", () => {
  const messages = [say("user", text("hi")), failure("Overloaded")];
  expect(createNetworkErrorLayout()(messages, true, null)).toBe(messages);
});

it("shows one note while Pine tries again, also as the next attempt starts", () => {
  const layout = createNetworkErrorLayout();
  const question = say("user", text("hi"));
  const messages = [question, failure(), failure(), say("assistant")];
  const retry = { attempt: 2, maxAttempts: 3 };
  const shown = layout(messages, true, retry);
  expect(shown).toHaveLength(3);
  expect(shown[0]).toBe(question);
  expect(shown[1].blocks).toMatchObject([
    { type: "error", error: { retrying: retry } },
  ]);
  // Another streamed token does not redraw the row.
  expect(layout([...messages], true, retry)[1]).toBe(shown[1]);
});

it("shows nothing of it once the reply comes, but keeps what was written", () => {
  const broken = failure();
  const half = say("assistant", text("Half"), ...broken.blocks);
  const reply = say("assistant", text("All of it"));
  const messages = [say("user", text("hi")), half, broken, reply];
  for (const running of [true, false])
    expect(
      blocksOf(createNetworkErrorLayout()(messages, running, null)),
    ).toEqual([[text("hi")], [text("Half")], [text("All of it")]]);
});

it("shows one error when the run ends on it", () => {
  const last = failure("Retry failed after 3 attempts: Connection error.");
  const messages = [say("user", text("hi")), failure(), failure(), last];
  const shown = createNetworkErrorLayout()(messages, false, null);
  expect(shown).toHaveLength(2);
  expect(shown[1]).toBe(last);
});

it("keeps the error of an earlier turn, and one a report follows", () => {
  const failed = failure();
  const messages = [
    say("user", text("hi")),
    failed,
    say("user", text("again")),
  ];
  expect(createNetworkErrorLayout()(messages, true, null)).toEqual(messages);
  const report = say("assistant", {
    type: "backgroundTask",
  } as PineContentBlock);
  expect(createNetworkErrorLayout()([failed, report], false, null)).toEqual([
    failed,
    report,
  ]);
});
