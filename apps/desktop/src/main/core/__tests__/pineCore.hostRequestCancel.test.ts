// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import type { VideoDecodeResult } from "../../../shared/videoDecode";
import { PineCore } from "../pineCore";

const sessionId = "33333333-3333-4333-8333-333333333333";

describe("a stopped host request", () => {
  it("ends the video decode it asked for and reaches no window", async () => {
    let signal: AbortSignal | undefined;
    const decodeVideo = vi.fn((_request: unknown, given: AbortSignal) => {
      signal = given;
      return new Promise<VideoDecodeResult>((_resolve, reject) => {
        given?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    });
    const sendToClient = vi.fn(() => true);
    const respondHostRequest = vi.fn();
    const core = Object.create(PineCore.prototype) as PineCore;
    Object.assign(core, {
      host: { observeAgentEvent: vi.fn(), sendToClient, decodeVideo },
      agentHost: { respondHostRequest },
      wechat: { observeAgentEvent: vi.fn() },
      runtimes: {
        sideChatOf: vi.fn(),
        controllerOfSession: vi.fn(() => 7),
        clientsOfSession: vi.fn(() => [7]),
      },
      automations: { observeAgentEvent: vi.fn(() => false) },
      liveOutputs: { observe: vi.fn() },
      turnAuthors: {
        observe: vi.fn(),
        end: vi.fn(() => ({ said: [], ran: true })),
      },
      hostRequestAborts: new Map(),
    });
    const route = (event: PineAgentEvent) =>
      (
        core as unknown as { routeAgentEvent(event: PineAgentEvent): void }
      ).routeAgentEvent(event);

    route({
      type: "host-request",
      sessionId,
      requestId: "request-1",
      request: {
        kind: "video",
        request: { path: "/project/clip.mp4", startSeconds: 0 },
      },
    });
    expect(signal?.aborted).toBe(false);
    route({ type: "host-request-cancelled", sessionId, requestId: "other" });
    expect(signal?.aborted).toBe(false);
    route({
      type: "host-request-cancelled",
      sessionId,
      requestId: "request-1",
    });
    expect(signal?.aborted).toBe(true);
    await vi.waitFor(() => expect(respondHostRequest).toHaveBeenCalledOnce());
    expect(sendToClient).not.toHaveBeenCalled();
  });
});
