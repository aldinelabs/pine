// @vitest-environment node
import { expect, it, vi } from "vitest";
import { PineCore } from "../pineCore";

it("applies every change that waits for the reply, in order", async () => {
  const afterReply = new Map<string, () => Promise<void>>();
  const core = Object.create(PineCore.prototype) as PineCore;
  Object.assign(core, { afterReply });
  const applied: string[] = [];
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  core.scheduleAfterReply("session", () => {
    applied.push("first");
    return Promise.reject(new Error("overlaps"));
  });
  core.scheduleAfterReply("session", () => {
    applied.push("second");
    return Promise.resolve();
  });
  await afterReply.get("session")!();
  expect(applied).toEqual(["first", "second"]);
  expect(error).toHaveBeenCalledOnce();
  error.mockRestore();
});
