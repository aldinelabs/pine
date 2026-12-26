import { afterEach, expect, it, vi } from "vitest";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { prepareOctavo } from "../prepareOctavo";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("asks for a connection to Octavo now and then while a message is written", () => {
  vi.useFakeTimers({ toFake: ["performance"] });
  const prepare = vi.fn(() => Promise.resolve({ prepared: true }));
  vi.stubGlobal("pine", { prepareOctavo: prepare });
  prepareOctavo("anthropic");
  prepareOctavo(undefined);
  expect(prepare).not.toHaveBeenCalled();
  prepareOctavo(OCTAVO_ACCOUNT_PROVIDER_ID);
  prepareOctavo(OCTAVO_ACCOUNT_PROVIDER_ID);
  expect(prepare).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(30_000);
  prepareOctavo(OCTAVO_ACCOUNT_PROVIDER_ID);
  expect(prepare).toHaveBeenCalledTimes(2);
});
