import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkGate } from "../workGate";

afterEach(() => vi.useRealTimers());

describe("WorkGate", () => {
  it("lets work through once its files are here", async () => {
    let arrive = () => undefined as void;
    const files = new Promise<void>((resolve) => (arrive = resolve));
    const gate = new WorkGate(() => files);
    const passed = vi.fn();
    const pass = gate.pass("p").then(passed);
    expect(gate.waiting).toBe(1);
    await Promise.resolve();
    expect(passed).not.toHaveBeenCalled();
    arrive();
    await pass;
    expect(gate.waiting).toBe(0);
  });

  it("starts nothing while Pine settles, and goes on without a stop", async () => {
    vi.useFakeTimers();
    const gate = new WorkGate(() => Promise.resolve(), 1_000);
    gate.hold();
    const passed = vi.fn();
    const pass = gate.pass("p").then(passed);
    await vi.advanceTimersByTimeAsync(900);
    expect(passed).not.toHaveBeenCalled();
    // It must not keep the machine from the sleep it waits out.
    expect(gate.waiting).toBe(0);
    await vi.advanceTimersByTimeAsync(200);
    await pass;
    expect(passed).toHaveBeenCalled();
  });

  it("tells whoever waits that Pine stops", async () => {
    const gate = new WorkGate(() => Promise.resolve());
    gate.hold();
    const pass = gate.pass("p");
    gate.stop();
    await expect(pass).rejects.toThrow("went to sleep");
  });
});
