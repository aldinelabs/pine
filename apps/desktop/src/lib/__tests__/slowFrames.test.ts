import { afterEach, beforeEach, expect, it, vi } from "vitest";

let cancelSlowFrame: typeof import("../slowFrames").cancelSlowFrame;
let holdSlowFrames: typeof import("../slowFrames").holdSlowFrames;
let requestSlowFrame: typeof import("../slowFrames").requestSlowFrame;

// The module keeps the frame it waits for, which goes with a test's clock.
beforeEach(async () => {
  vi.resetModules();
  ({ cancelSlowFrame, holdSlowFrames, requestSlowFrame } =
    await import("../slowFrames"));
  vi.useFakeTimers({
    toFake: ["setTimeout", "requestAnimationFrame", "performance"],
  });
});
afterEach(() => vi.useRealTimers());

it("calls everyone in the same frame, at most about 30 times a second", () => {
  const calls: Record<string, number[]> = { first: [], second: [] };
  const loop = (name: string) => {
    const frame = (now: number) => {
      calls[name].push(now);
      requestSlowFrame(frame);
    };
    requestSlowFrame(frame);
  };
  loop("first");
  vi.advanceTimersByTime(50);
  loop("second");
  vi.advanceTimersByTime(1000);

  const shared = calls.first.slice(-calls.second.length);
  expect(calls.second).toEqual(shared);
  expect(calls.second.length).toBeGreaterThan(24);
  expect(calls.second.length).toBeLessThanOrEqual(34);
});

it("does not call a cancelled callback", () => {
  const callback = vi.fn();
  cancelSlowFrame(requestSlowFrame(callback));
  vi.advanceTimersByTime(200);
  expect(callback).not.toHaveBeenCalled();
});

it("draws nothing while held, and goes on by itself afterwards", () => {
  const calls: number[] = [];
  const frame = () => {
    calls.push(performance.now());
    requestSlowFrame(frame);
  };
  requestSlowFrame(frame);
  vi.advanceTimersByTime(200);
  const before = calls.length;
  expect(before).toBeGreaterThan(0);

  // Each call counts anew, as each key pressed does.
  holdSlowFrames(1000);
  vi.advanceTimersByTime(600);
  holdSlowFrames(1000);
  const released = performance.now() + 1000;
  vi.advanceTimersByTime(990);
  expect(calls).toHaveLength(before);

  vi.advanceTimersByTime(200);
  expect(calls.length).toBeGreaterThan(before);
  expect(calls[before]).toBeGreaterThanOrEqual(released);
  expect(calls[before]).toBeLessThan(released + 50);
});

it("holds a frame asked for during the hold", () => {
  holdSlowFrames(500);
  const callback = vi.fn();
  requestSlowFrame(callback);
  vi.advanceTimersByTime(490);
  expect(callback).not.toHaveBeenCalled();
  vi.advanceTimersByTime(100);
  expect(callback).toHaveBeenCalledOnce();
});
