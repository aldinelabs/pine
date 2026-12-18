// @vitest-environment node
import type { AssistantMessage, Usage } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
import { ResponseSpeedMeter } from "../response-speed";

function response(
  usage: Partial<Usage>,
  content: AssistantMessage["content"],
  stopReason: AssistantMessage["stopReason"] = "stop",
): AssistantMessage {
  return {
    role: "assistant",
    content,
    api: "openai-responses",
    provider: "test",
    model: "test-model",
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      ...usage,
    },
    stopReason,
    timestamp: 0,
  };
}

const text = (tokens: number) =>
  ({ type: "text", text: "word".repeat(tokens) }) as const;
const thinking = (tokens: number) =>
  ({ type: "thinking", thinking: "word".repeat(tokens) }) as const;

/** Feeds content events, each with its arrival time in milliseconds. */
function meter(...events: [type: string, at: number][]): ResponseSpeedMeter {
  const result = new ResponseSpeedMeter();
  for (const [type, at] of events) result.record(type, at);
  return result;
}

const oneText = () =>
  meter(["text_start", 9_000], ["text_delta", 9_100], ["text_delta", 11_000]);

describe("ResponseSpeedMeter", () => {
  it("divides the tokens by the time they took to arrive", () => {
    expect(oneText().finish(response({ output: 200 }, [text(200)]))).toBe(100);
  });

  it("does not count the wait for the end of the stream", () => {
    const measured = oneText();
    measured.record("text_end", 19_000);
    expect(measured.finish(response({ output: 200 }, [text(200)]))).toBe(100);
  });

  it("counts reasoning that streams in full", () => {
    const measured = meter(
      ["thinking_start", 0],
      ["thinking_delta", 3_000],
      ["text_start", 3_000],
      ["text_delta", 4_000],
    );
    expect(
      measured.finish(
        response({ output: 400, reasoning: 300 }, [thinking(300), text(100)]),
      ),
    ).toBe(100);
  });

  it("measures the answer alone when reasoning is summarized", () => {
    const measured = meter(
      ["thinking_start", 5_000],
      ["thinking_delta", 5_200],
      ["text_start", 9_000],
      ["text_delta", 10_000],
      ["thinking_start", 12_000],
      ["toolcall_start", 14_000],
      ["toolcall_delta", 15_000],
    );
    expect(
      measured.finish(
        response({ output: 3_200, reasoning: 3_000 }, [
          thinking(100),
          text(200),
        ]),
      ),
    ).toBe(100);
  });

  it("leaves out reported reasoning that never streams", () => {
    expect(
      oneText().finish(
        response({ output: 5_200, reasoning: 5_000 }, [text(200)]),
      ),
    ).toBe(100);
  });

  it("gives nothing when unreported reasoning inflates the count", () => {
    expect(
      oneText().finish(response({ output: 5_200 }, [text(200)])),
    ).toBeNull();
  });

  it("accepts text of languages with short words per token", () => {
    const content = [{ type: "text", text: "测".repeat(1_000) } as const];
    expect(oneText().finish(response({ output: 1_000 }, content))).toBe(500);
  });

  it("measures a small tool call despite its structure tokens", () => {
    const measured = meter(["toolcall_start", 0], ["toolcall_delta", 1_000]);
    const call = {
      type: "toolCall",
      id: "call-1",
      name: "read",
      arguments: { path: "a.ts" },
    } as const;
    expect(measured.finish(response({ output: 60 }, [call], "toolUse"))).toBe(
      60,
    );
  });

  it.each(["aborted", "error"] as const)("ignores an %s response", (reason) => {
    expect(
      oneText().finish(response({ output: 200 }, [text(200)], reason)),
    ).toBeNull();
  });

  it("gives nothing without enough to measure", () => {
    const message = response({ output: 200 }, [text(200)]);
    expect(new ResponseSpeedMeter().finish(message)).toBeNull();
    // The whole response in one burst.
    expect(
      meter(["text_start", 5_000], ["text_delta", 5_010]).finish(message),
    ).toBeNull();
    expect(oneText().finish(response({ output: 5 }, [text(5)]))).toBeNull();
    // No usage reported.
    expect(oneText().finish(response({}, [text(200)]))).toBeNull();
    expect(
      oneText().finish(
        response({ output: 200, imageOutput: 150 }, [text(200)]),
      ),
    ).toBeNull();
  });
});
