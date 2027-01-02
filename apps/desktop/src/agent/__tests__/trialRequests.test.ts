// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import type { AgentWorkerMessage } from "../protocol";
import { TrialRequests } from "../trialRequests";

afterEach(() => vi.useRealTimers());

it("waits for the main process, but never long", async () => {
  vi.useFakeTimers();
  const posted: AgentWorkerMessage[] = [];
  const trials = new TrialRequests((message) => posted.push(message));
  const done = vi.fn();

  void trials.request().then(done);
  const [asked] = posted;
  expect(asked.type).toBe("trial:request");
  await vi.advanceTimersByTimeAsync(1_000);
  expect(done).not.toHaveBeenCalled();
  if (asked.type === "trial:request") trials.resolve(asked.requestId);
  await vi.advanceTimersByTimeAsync(0);
  expect(done).toHaveBeenCalledOnce();

  void trials.request().then(done);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(done).toHaveBeenCalledTimes(2);
  // An answer that comes too late is nobody's.
  const late = posted[1];
  if (late.type === "trial:request") trials.resolve(late.requestId);
});
