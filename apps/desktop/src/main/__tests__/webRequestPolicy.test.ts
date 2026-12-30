import { describe, expect, it, vi } from "vitest";
import {
  ANSWER_DEVICE_LINK_REQUEST_CHANNEL,
  GET_ACCOUNT_DEVICES_CHANNEL,
  GET_DEVICE_LINK_REQUESTS_CHANNEL,
  OPEN_ACCOUNT_DEVICE_CHANNEL,
  REMOVE_ACCOUNT_DEVICE_CHANNEL,
} from "../../shared/deviceLinks";
import {
  ANSWER_SYNC_UNLOCK_CHANNEL,
  GET_SYNC_PRIVACY_CHANNEL,
  MAKE_SYNC_PRIVATE_CHANNEL,
  REMOVE_SYNC_LOCK_CHANNEL,
  REQUEST_SYNC_UNLOCK_CHANNEL,
  UNLOCK_SYNC_CHANNEL,
} from "../../shared/accountSyncApi";
import { DESKTOP_SWITCH_REQUEST_CHANNELS } from "../../shared/desktopSwitches";
import { PI_PROVIDERS_REQUEST_CHANNELS } from "../../shared/piProviders";
import { REMOTE_KEEP_AWAKE_REQUEST_CHANNELS } from "../../shared/remoteKeepAwake";
import { WECHAT_REQUEST_CHANNELS } from "../../shared/wechatRemote";
import {
  createWebChannels,
  webChannel,
  webRequestProjects,
} from "../webRequestPolicy";

const projectId = "7f48c81c-f1dc-4be6-a8ee-55729ef647ba";
const sessionId = "0198e338-fb55-7e18-a23e-a7028500f123";
const lookup = {
  sessionProject: () => projectId,
  interactionProject: () => projectId,
};
const services = {
  allowAttachment: vi.fn(() => false),
  authorizePresented: vi.fn(() => Promise.resolve()),
  watchDirectories: vi.fn(() => Promise.resolve()),
  watchPreview: vi.fn(() => Promise.resolve()),
  respondWorkbench: vi.fn(),
  exportSession: vi.fn(() => Promise.resolve()),
};
const channels = createWebChannels(services);
const projectsOf = (name: string, request: unknown) =>
  webRequestProjects(webChannel(channels, name), request, lookup);

describe("browser request policy", () => {
  it("requires explicit exposure rather than exposing all registered IPC methods", () => {
    for (const channel of [
      "window:close",
      "web-control:set",
      "attachments:pick",
      "unknown",
    ])
      expect(() => webChannel(channels, channel)).toThrow("unavailable");
  });

  it("never exposes the WeChat remote settings to the browser", () => {
    for (const channel of WECHAT_REQUEST_CHANNELS)
      expect(() => webChannel(channels, channel)).toThrow("unavailable");
  });

  it("never exposes the desktop app's own switches to the browser", () => {
    for (const channel of [
      ...REMOTE_KEEP_AWAKE_REQUEST_CHANNELS,
      ...DESKTOP_SWITCH_REQUEST_CHANNELS,
    ])
      expect(() => webChannel(channels, channel)).toThrow("unavailable");
  });

  it("never exposes the host's Pi provider settings to the browser", () => {
    for (const channel of PI_PROVIDERS_REQUEST_CHANNELS)
      expect(() => webChannel(channels, channel)).toThrow("unavailable");
  });

  it("lets the browser answer a device that asks, and nothing else about them", () => {
    for (const channel of [
      GET_DEVICE_LINK_REQUESTS_CHANNEL,
      ANSWER_DEVICE_LINK_REQUEST_CHANNEL,
    ])
      expect(() => webChannel(channels, channel)).not.toThrow();
    for (const channel of [
      GET_ACCOUNT_DEVICES_CHANNEL,
      REMOVE_ACCOUNT_DEVICE_CHANNEL,
      OPEN_ACCOUNT_DEVICE_CHANNEL,
    ])
      expect(() => webChannel(channels, channel)).toThrow("unavailable");
  });

  it("unlocks sync only on the machine in the cloud, and never lets others in", () => {
    const cloud = createWebChannels({ ...services, isCloud: true });
    for (const channel of [
      GET_SYNC_PRIVACY_CHANNEL,
      REQUEST_SYNC_UNLOCK_CHANNEL,
      UNLOCK_SYNC_CHANNEL,
    ]) {
      expect(() => webChannel(cloud, channel)).not.toThrow();
      expect(() => webChannel(channels, channel)).toThrow("unavailable");
    }
    for (const channel of [
      ANSWER_SYNC_UNLOCK_CHANNEL,
      MAKE_SYNC_PRIVATE_CHANNEL,
      REMOVE_SYNC_LOCK_CHANNEL,
    ])
      expect(() => webChannel(cloud, channel)).toThrow("unavailable");
  });

  it("resolves resource scope for project, session and interaction operations", () => {
    expect(
      projectsOf("sessions:prompt", { target: { projectId }, message: "" }),
    ).toEqual([projectId]);
    expect(projectsOf("sessions:abort", { sessionId })).toEqual([projectId]);
    expect(
      projectsOf("sessions:revoke-folder-access", { sessionId, path: "/a" }),
    ).toEqual([projectId]);
    expect(
      projectsOf("sessions:approval-response", { requestId: sessionId }),
    ).toEqual([projectId]);
    expect(
      projectsOf("project-files:set-watched-directories", {
        folders: [{ projectId }, { projectId }],
      }),
    ).toEqual([projectId]);
    expect(() => projectsOf("sessions:abort", {})).toThrow();
  });

  it("keeps receipts for commands but not for queries", () => {
    expect(webChannel(channels, "sessions:prompt").repeatable).toBe(false);
    expect(webChannel(channels, "models:catalog").repeatable).toBe(true);
  });

  it("leaves file actions the browser performs itself to the browser", async () => {
    const operate = webChannel(channels, "project-files:operate");
    await expect(
      operate.prepare!({ action: "reveal", target: { projectId } }),
    ).rejects.toThrow("belongs to the browser");
    await expect(
      operate.prepare!({ action: "rename", target: { projectId } }),
    ).resolves.toBeTruthy();
  });
});
