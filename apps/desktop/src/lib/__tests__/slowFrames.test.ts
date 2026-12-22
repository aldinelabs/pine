import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cancelSlowFrame, requestSlowFrame } from "../slowFrames";

beforeEach(() => {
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
