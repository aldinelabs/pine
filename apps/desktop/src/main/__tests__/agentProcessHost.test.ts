import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import type { AgentWorkerRequest } from "../../agent/protocol";
import type { PineAgentEvent } from "../../shared/agent";
import { AgentProcessHost } from "../agentProcessHost";

class FakeAgentProcess extends EventEmitter {
  readonly stdout = { resume: vi.fn() };
  readonly stderr = { resume: vi.fn() };
  readonly requests: AgentWorkerRequest[] = [];
  killed = false;

  kill(): boolean {
    this.killed = true;
    return true;
  }

  postMessage(message: AgentWorkerRequest): void {
    this.requests.push(message);
  }
}

function createHost() {
  const process = new FakeAgentProcess();
  const host = new AgentProcessHost(() => {
    queueMicrotask(() => process.emit("message", { type: "ready" }));
    return process;
  });
  return { host, process };
}

describe("AgentProcessHost", () => {
  it("says when agents work, also when a session closes or the process ends", async () => {
    const { host, process } = createHost();
    const changes: boolean[] = [];
    host.onWorkingChange((working) => changes.push(working));
    const run = (sessionId: string) =>
      process.emit("message", {
        type: "event",
        event: { type: "run-state", sessionId, state: "running" },
      });

    const disposing = host.disposeSession("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));
    run("session-1");
    expect(changes).toEqual([true]);
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { disposed: true },
    });
    await disposing;
    expect(changes).toEqual([true, false]);

    run("session-2");
    process.emit("exit", 9);
    expect(changes).toEqual([true, false, true, false]);
  });

  it("drains agent output so full pipes cannot block requests", async () => {
    const { host, process } = createHost();
    const pending = host.abort("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));
    expect(process.stdout.resume).toHaveBeenCalledOnce();
    expect(process.stderr.resume).toHaveBeenCalledOnce();
    process.emit("exit", 9);
    await expect(pending).rejects.toThrow("exited unexpectedly");
  });

  it("correlates typed requests and responses", async () => {
    const { host, process } = createHost();
    const location = {
      agentDir: "/pine/agent",
      cwd: "/project",
      folders: [{ access: "read-write" as const, path: "/project" }],
      sessionsRoot: "/pine/sessions",
    };
    const pending = host.createSession(location);
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));
    const request = process.requests[0];

    process.emit("message", {
      type: "response",
      id: request.id,
      ok: true,
      result: {
        session: {
          id: "session-1",
          createdAt: "2026-08-24T12:00:00.000Z",
          updatedAt: "2026-08-24T12:00:00.000Z",
          messageCount: 0,
        },
      },
    });

    await expect(pending).resolves.toEqual(
      expect.objectContaining({
        session: expect.objectContaining({ id: "session-1" }),
      }),
    );
    expect(request).toEqual(
      expect.objectContaining({ type: "session:create", location }),
    );
  });

  it("gives every agent process the proxy before its first request", async () => {
    const processes: FakeAgentProcess[] = [];
    const host = new AgentProcessHost(() => {
      const process = new FakeAgentProcess();
      processes.push(process);
      queueMicrotask(() => process.emit("message", { type: "ready" }));
      return process;
    });
    const settings = {
      mode: "manual" as const,
      url: "http://127.0.0.1:7890",
      bypass: [],
    };
    const types = (index: number) =>
      processes[index]?.requests.map(({ type }) => type);
    // Choosing a proxy alone starts no agent.
    await host.setNetworkProxy(settings);
    expect(processes).toHaveLength(0);

    for (const index of [0, 1]) {
      const pending = host.abort("session-1");
      await vi.waitFor(() =>
        expect(types(index)).toEqual([
          "runtime:set-network-proxy",
          "session:abort",
        ]),
      );
      expect(processes[index]?.requests[0]).toMatchObject({ settings });
      processes[index]?.emit("exit", 9);
      await expect(pending).rejects.toThrow("exited unexpectedly");
    }
  });

  it("has the agent report connections before it hears of the account", async () => {
    const { host, process } = createHost();
    await host.setConnectionReports("/data/connection-reports.json");
    await host.setOctavoAccount({ octavoUrl: "https://octavo.test" });
    void host.abort("session-1").catch(() => undefined);
    await vi.waitFor(() => expect(process.requests).toHaveLength(3));
    expect(process.requests.slice(0, 2)).toMatchObject([
      {
        type: "runtime:set-connection-reports",
        file: "/data/connection-reports.json",
      },
      { type: "runtime:set-octavo-account" },
    ]);
    void host.setConnectionReports(undefined).catch(() => undefined);
    await vi.waitFor(() => expect(process.requests).toHaveLength(4));
    expect(process.requests[3]).not.toHaveProperty("file");
  });

  it("answers which way the system sends the agent's requests", async () => {
    const { host, process } = createHost();
    const resolve = vi
      .fn()
      .mockResolvedValueOnce("PROXY 127.0.0.1:7890")
      .mockRejectedValueOnce(new Error("failed"));
    host.provideSystemProxy(resolve);
    await host.setNetworkProxy({ mode: "system", url: "", bypass: [] });
    void host.abort("session-1").catch(() => undefined);
    await vi.waitFor(() => expect(process.requests).toHaveLength(2));
    expect(process.requests[0]).toMatchObject({
      type: "runtime:set-network-proxy",
      hasSystemProxy: true,
    });
    for (const requestId of ["1", "2"])
      process.emit("message", {
        type: "system-proxy:request",
        requestId,
        url: "https://model.test/",
      });
    await vi.waitFor(() => expect(process.requests).toHaveLength(4));
    expect(resolve).toHaveBeenCalledWith("https://model.test/");
    expect(process.requests.slice(2)).toEqual([
      {
        type: "system-proxy:response",
        requestId: "1",
        proxies: "PROXY 127.0.0.1:7890",
      },
      { type: "system-proxy:response", requestId: "2", proxies: "DIRECT" },
    ]);
  });

  it("lets a message go out whatever came of the trial", async () => {
    const { host, process } = createHost();
    const begin = vi.fn(() => Promise.reject(new Error("offline")));
    const aborting = host.abort("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));
    // Without accounts there is nobody to begin it.
    process.emit("message", { type: "trial:request", requestId: "1" });
    await vi.waitFor(() => expect(process.requests).toHaveLength(2));
    host.provideTrial(begin);
    process.emit("message", { type: "trial:request", requestId: "2" });
    await vi.waitFor(() => expect(process.requests).toHaveLength(3));
    expect(begin).toHaveBeenCalledOnce();
    expect(process.requests.slice(1)).toEqual([
      { type: "trial:response", requestId: "1" },
      { type: "trial:response", requestId: "2" },
    ]);
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { aborted: true },
    });
    await aborting;
  });

  it("tells a running agent process about a changed proxy", async () => {
    const { host, process } = createHost();
    const aborting = host.abort("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));
    const settings = { mode: "none" as const, url: "", bypass: [] };
    const changing = host.setNetworkProxy(settings);
    await vi.waitFor(() => expect(process.requests).toHaveLength(2));
    expect(process.requests[1]).toMatchObject({
      type: "runtime:set-network-proxy",
      settings,
    });
    for (const { id } of process.requests)
      process.emit("message", {
        type: "response",
        id,
        ok: true,
        result: { updated: true },
      });
    await Promise.all([aborting, changing]);
  });

  it("forwards worker events to subscribers", async () => {
    const { host, process } = createHost();
    const listener = vi.fn();
    host.subscribe(listener);
    const event: PineAgentEvent = {
      type: "run-state",
      sessionId: "session-1",
      state: "running",
    };

    const pending = host.abort("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));
    process.emit("message", { type: "event", event });
    expect(listener).toHaveBeenCalledWith(event);

    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { aborted: true },
    });
    await pending;
  });

  it("sends typed session rename requests", async () => {
    const { host, process } = createHost();
    const pending = host.renameSession("session-1", "Renamed session");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));

    expect(process.requests[0]).toEqual(
      expect.objectContaining({
        type: "session:rename",
        sessionId: "session-1",
        name: "Renamed session",
      }),
    );
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: {
        session: {
          id: "session-1",
          createdAt: "2026-08-24T12:00:00.000Z",
          updatedAt: "2026-08-24T12:01:00.000Z",
          messageCount: 0,
          name: "Renamed session",
        },
      },
    });

    await expect(pending).resolves.toEqual(
      expect.objectContaining({
        session: expect.objectContaining({ name: "Renamed session" }),
      }),
    );
  });

  it("asks for one staged message, or all of them, to be sent now", async () => {
    const { host, process } = createHost();
    const one = host.sendSteeringNow("session-1", "Change direction");
    const all = host.sendSteeringNow("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(2));
    const type = "session:send-steering-now";
    const sessionId = "session-1";
    const [{ id: first }, { id: second }] = process.requests;
    expect(process.requests).toEqual([
      { id: first, type, sessionId, message: "Change direction" },
      { id: second, type, sessionId },
    ]);
    for (const { id } of process.requests)
      process.emit("message", {
        type: "response",
        id,
        ok: true,
        result: { sent: true },
      });
    await expect(Promise.all([one, all])).resolves.toEqual([
      { sent: true },
      { sent: true },
    ]);
  });

  it("sends typed steering dequeue requests", async () => {
    const { host, process } = createHost();
    const pending = host.dequeueSteering("session-1", "Change direction");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));

    expect(process.requests[0]).toEqual(
      expect.objectContaining({
        type: "session:dequeue-steering",
        sessionId: "session-1",
        message: "Change direction",
      }),
    );
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { message: "Change direction", removed: true },
    });

    await expect(pending).resolves.toEqual({
      message: "Change direction",
      removed: true,
    });
  });

  it("sends typed manual compaction requests", async () => {
    const { host, process } = createHost();
    const pending = host.compact("session-1");
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));

    expect(process.requests[0]).toEqual(
      expect.objectContaining({
        type: "session:compact",
        sessionId: "session-1",
      }),
    );
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { compacted: true },
    });

    await expect(pending).resolves.toEqual({ compacted: true });
  });

  it("sends the dedicated utility model selection to the worker", async () => {
    const { host, process } = createHost();
    const selection = { providerId: "provider", modelId: "utility-model" };
    const pending = host.selectUtilityModel("/pine/agent", selection);
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));

    expect(process.requests[0]).toEqual(
      expect.objectContaining({
        type: "models:select-utility",
        agentDir: "/pine/agent",
        selection,
      }),
    );
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { updated: true },
    });

    await expect(pending).resolves.toEqual({ updated: true });
  });

  it("sends the approval model selection to the worker", async () => {
    const { host, process } = createHost();
    const selection = { providerId: "provider", modelId: "approval-model" };
    const pending = host.selectApprovalModel("/pine/agent", selection);
    await vi.waitFor(() => expect(process.requests).toHaveLength(1));

    expect(process.requests[0]).toEqual(
      expect.objectContaining({
        type: "models:select-approval",
        agentDir: "/pine/agent",
        selection,
      }),
    );
    process.emit("message", {
      type: "response",
      id: process.requests[0].id,
      ok: true,
      result: { updated: true },
    });

    await expect(pending).resolves.toEqual({ updated: true });
  });

  it("rejects work when the utility process exits before becoming ready", async () => {
    const process = new FakeAgentProcess();
    const host = new AgentProcessHost(() => {
      queueMicrotask(() => process.emit("exit", 7));
      return process;
    });

    await expect(host.getModelCatalog("/pine/agent")).rejects.toThrow(
      "The Pine agent process exited unexpectedly (7).",
    );
  });
});
