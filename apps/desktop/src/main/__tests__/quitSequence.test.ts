// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { QuitSequence } from "../quitSequence";

function fixture(
  options: {
    started?: boolean;
    confirm?: () => Promise<boolean>;
    stop?: () => Promise<void>;
  } = {},
) {
  const steps: string[] = [];
  let quitting = false;
  const sequence = new QuitSequence({
    started: () => options.started ?? true,
    confirm: async () => {
      steps.push("ask");
      return (await options.confirm?.()) ?? true;
    },
    stop: async () => {
      steps.push("stop");
      await options.stop?.();
    },
    leaving: () => {
      quitting = true;
    },
    quit: () => request(),
  });
  /** What `app.quit()` does: the app ends unless the quit is held back. */
  const request = () => {
    const event = { preventDefault: vi.fn() };
    sequence.beforeQuit(event);
    if (!event.preventDefault.mock.calls.length) steps.push("exit");
  };
  return { sequence, steps, request, isQuitting: () => quitting };
}

describe("quitting Pine", () => {
  it("stops what Pine runs before it ends, also when it need not ask", async () => {
    const { steps, request } = fixture();
    request();
    await vi.waitFor(() => expect(steps).toEqual(["ask", "stop", "exit"]));
  });

  it("never quits again while Electron still hands out the first quit", async () => {
    const { steps, request } = fixture();
    request();
    // Electron runs these before it looks at whether the quit was held back.
    for (let turn = 0; turn < 50; turn += 1) await Promise.resolve();
    expect(steps).not.toContain("exit");
    await vi.waitFor(() => expect(steps).toContain("exit"));
  });

  it("stops before it restarts into an update, without asking", async () => {
    const { sequence, steps, request } = fixture();
    sequence.agreed = true;
    request();
    await vi.waitFor(() => expect(steps).toEqual(["stop", "exit"]));
  });

  it("ends although stopping failed", async () => {
    const error = vi.spyOn(console, "error").mockReturnValue(undefined);
    const { steps, request } = fixture({
      stop: () => Promise.reject(new Error("broken")),
    });
    request();
    await vi.waitFor(() => expect(steps).toEqual(["ask", "stop", "exit"]));
    error.mockRestore();
  });

  it("asks and stops once however often the user quits", async () => {
    let release: () => void = () => undefined;
    const { steps, request } = fixture({
      stop: () => new Promise((resolve) => (release = resolve)),
    });
    request();
    request();
    await vi.waitFor(() => expect(steps).toEqual(["ask", "stop"]));
    request();
    release();
    await vi.waitFor(() => expect(steps).toEqual(["ask", "stop", "exit"]));
  });

  it("keeps running when the user cancels, and asks again next time", async () => {
    const { steps, request, isQuitting } = fixture({
      confirm: () => Promise.resolve(false),
    });
    request();
    await new Promise((resolve) => setTimeout(resolve));
    expect(isQuitting()).toBe(false);
    request();
    await vi.waitFor(() => expect(steps).toEqual(["ask", "ask"]));
  });

  it("holds nothing up before Pine has started or at a shutdown", () => {
    const early = fixture({ started: false });
    early.request();
    expect(early.steps).toEqual(["exit"]);

    const shutdown = fixture();
    shutdown.sequence.letGo();
    shutdown.request();
    expect(shutdown.steps).toEqual(["exit"]);
  });
});
