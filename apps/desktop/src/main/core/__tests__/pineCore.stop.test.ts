// @vitest-environment node
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentProcessHost, type AgentProcess } from "../../agentProcessHost";
import { PineCore } from "../pineCore";

/** An agent whose event loop is stuck: it starts, then answers nothing. */
class StuckAgent extends EventEmitter {
  readonly stdout = { resume: () => undefined };
  readonly stderr = { resume: () => undefined };
  readonly kill = vi.fn(() => true);
  readonly postMessage = vi.fn();
}

/** A PineCore built without its constructor: only what stopping touches. */
async function fixture() {
  const agent = new StuckAgent();
  const createAgent = vi.fn(() => {
    queueMicrotask(() => agent.emit("message", { type: "ready" }));
    return agent as unknown as AgentProcess;
  });
  const agentHost = new AgentProcessHost(createAgent);
  void agentHost.abort("session").catch(() => undefined);
  await vi.waitFor(() => expect(agent.postMessage).toHaveBeenCalled());
  const automations = { stop: vi.fn(() => Promise.resolve()) };
  const web = {
    configure: vi.fn(() => Promise.resolve()),
    server: { status: () => ({}) },
  };
  const core = Object.create(PineCore.prototype) as PineCore;
  Object.assign(core, {
    sessionListChanges: { dispose: vi.fn() },
    remote: { stop: vi.fn() },
    sessionMoves: { stop: vi.fn() },
    // WeChat closes its sessions through the agent before it is done.
    wechat: { stop: () => agentHost.disposeSession("session") },
    automations,
    web,
    agentHost,
  });
  return { core, agent, agentHost, automations, web, createAgent };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("stopping Pine", () => {
  it("ends within its time although the agent no longer answers", async () => {
    const { core, agent, automations, web } = await fixture();
    const stopped = vi.fn();
    void core.stop().then(stopped);

    await vi.advanceTimersByTimeAsync(5_000);

    expect(stopped).toHaveBeenCalledOnce();
    expect(agent.kill).toHaveBeenCalled();
    expect(automations.stop).toHaveBeenCalledOnce();
    expect(web.configure).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: false }),
    );
  });

  it("starts no new agent for a request that comes too late", async () => {
    const { core, agentHost, createAgent } = await fixture();
    const stop = core.stop();
    await vi.advanceTimersByTimeAsync(5_000);
    await stop;

    await expect(agentHost.abort("session")).rejects.toThrow("has stopped");
    expect(createAgent).toHaveBeenCalledOnce();
  });
});
