import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import {
  GET_CONNECTION_REPORTS_CHANNEL,
  SET_CONNECTION_REPORTS_CHANNEL,
} from "../../../../shared/connectionReports";
import type { PineCore } from "../../pineCore";
import { registerSettingsRequests } from "../settings";

it("is on until turned off, which holds even if the agent fails", async () => {
  const agentDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-reports-"));
  const applyConnectionReports = vi
    .fn()
    .mockRejectedValue(new Error("no agent"));
  const handlers = new Map<
    string,
    (context: unknown, request?: unknown) => Promise<unknown>
  >();
  registerSettingsRequests({
    agentDirectory,
    applyConnectionReports,
    handle: (channel: string, handler: never) => handlers.set(channel, handler),
  } as unknown as PineCore);
  const get = () => handlers.get(GET_CONNECTION_REPORTS_CHANNEL)!({});
  try {
    expect(await get()).toBe(true);
    await expect(
      handlers.get(SET_CONNECTION_REPORTS_CHANNEL)!({}, { enabled: false }),
    ).rejects.toThrow("no agent");
    expect(applyConnectionReports).toHaveBeenCalledWith(false);
    expect(await get()).toBe(false);
  } finally {
    await rm(agentDirectory, { recursive: true, force: true });
  }
});
