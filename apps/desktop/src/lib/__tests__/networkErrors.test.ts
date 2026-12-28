import { expect, it } from "vitest";
import type { PineContentBlock } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import {
  createRetryLayout,
  isNetworkError,
  isPassingError,
} from "../networkErrors";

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

it.each([
  ["Octavo has reached its rate limit for now. Try again in a moment.", true],
  ["The model provider returned an error to Octavo. Try again.", true],
  ["The Octavo service is temporarily unavailable. Try again shortly.", true],
  ["429 Too Many Requests", true],
  ["Overloaded", true],
  ["Connection error.: read ECONNRESET", true],
  ["Your Octavo allowance is used up.", false],
  ["Octavo could not accept this request.", false],
  ["400 max_tokens is 5000 above the limit", false],
])(
  "tells an error that may pass from one that stays: %s",
  (message, expected) => {
    expect(isPassingError(message)).toBe(expected);
  },
);

it("treats a busy provider as it does a broken connection", () => {
  const busy = failure("429 rate limit exceeded");
  const question = say("user", text("hi"));
  const retry = { attempt: 1, maxAttempts: 3 };
  expect(
    createRetryLayout()([question, busy], true, retry)[1].blocks,
  ).toMatchObject([{ type: "error", error: { retrying: retry } }]);
  const reply = say("assistant", text("Done"));
  expect(createRetryLayout()([question, busy, reply], true, null)).toEqual([
    question,
    reply,
  ]);
  expect(createRetryLayout()([question, busy], false, null)[1]).toBe(busy);
});

it("leaves a transcript with only lasting errors as it is", () => {
  const messages = [say("user", text("hi")), failure("400 bad request")];
  expect(createRetryLayout()(messages, true, null)).toBe(messages);
});

it("shows one note while Pine tries again, also as the next attempt starts", () => {
  const layout = createRetryLayout();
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
    expect(blocksOf(createRetryLayout()(messages, running, null))).toEqual([
      [text("hi")],
      [text("Half")],
      [text("All of it")],
    ]);
});

it("shows one error when the run ends on it", () => {
  const last = failure("Retry failed after 3 attempts: Connection error.");
  const messages = [say("user", text("hi")), failure(), failure(), last];
  const shown = createRetryLayout()(messages, false, null);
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
  expect(createRetryLayout()(messages, true, null)).toEqual(messages);
  const report = say("assistant", {
    type: "backgroundTask",
  } as PineContentBlock);
  expect(createRetryLayout()([failed, report], false, null)).toEqual([
    failed,
    report,
  ]);
});
