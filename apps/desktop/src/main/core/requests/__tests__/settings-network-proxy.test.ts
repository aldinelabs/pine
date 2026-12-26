import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readPineAgentSettings } from "../../../../agent/pineSettings";
import {
  DEFAULT_NETWORK_PROXY_SETTINGS,
  GET_NETWORK_PROXY_CHANNEL,
  SET_NETWORK_PROXY_CHANNEL,
} from "../../../../shared/networkProxy";
import type { PineCore } from "../../pineCore";
import { registerSettingsRequests } from "../settings";

type Handler = (context: unknown, request?: unknown) => unknown;

const settings = {
  mode: "manual",
  url: "http://127.0.0.1:7890",
  bypass: ["example.com"],
};
let agentDirectory: string;
let applyNetworkProxy: ReturnType<typeof vi.fn>;
let call: (channel: string, request?: unknown) => Promise<unknown>;

beforeEach(async () => {
  agentDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-proxy-"));
  applyNetworkProxy = vi.fn().mockResolvedValue(undefined);
  const handlers = new Map<string, Handler>();
  registerSettingsRequests({
    agentDirectory,
    applyNetworkProxy,
    handle: (channel: string, handler: Handler) =>
      handlers.set(channel, handler),
  } as unknown as PineCore);
  call = (channel, request) =>
    Promise.resolve().then(() => handlers.get(channel)!({}, request));
});

afterEach(() => rm(agentDirectory, { recursive: true, force: true }));

it("applies and saves the proxy", async () => {
  expect(await call(GET_NETWORK_PROXY_CHANNEL)).toEqual(
    DEFAULT_NETWORK_PROXY_SETTINGS,
  );
  expect(await call(SET_NETWORK_PROXY_CHANNEL, settings)).toEqual(settings);
  expect(applyNetworkProxy).toHaveBeenCalledWith(settings);
  expect(await call(GET_NETWORK_PROXY_CHANNEL)).toEqual(settings);
});

it("keeps the saved setting when the proxy cannot be used", async () => {
  await expect(
    call(SET_NETWORK_PROXY_CHANNEL, { ...settings, url: "socks5://a:1" }),
  ).rejects.toThrow();
  expect(applyNetworkProxy).not.toHaveBeenCalled();
  applyNetworkProxy.mockRejectedValue(new Error("unsupported"));
  await expect(call(SET_NETWORK_PROXY_CHANNEL, settings)).rejects.toThrow(
    "unsupported",
  );
  expect((await readPineAgentSettings(agentDirectory)).networkProxy).toBe(
    undefined,
  );
});
