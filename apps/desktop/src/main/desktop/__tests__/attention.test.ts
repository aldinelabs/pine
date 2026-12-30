import { beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => {
  const shown: { body: string; actions?: unknown[] }[] = [];
  class Notification {
    static isSupported = () => true;
    constructor(options: { body: string; actions?: unknown[] }) {
      shown.push(options);
    }
    on = vi.fn();
    show = vi.fn();
    close = vi.fn();
  }
  return {
    bounce: vi.fn<(type: string) => number>(() => 1),
    shown,
    Notification,
  };
});

vi.mock("electron", () => ({
  app: {
    dock: { bounce: electron.bounce, cancelBounce: vi.fn() },
    getLocale: () => "en-US",
  },
  BrowserWindow: class {},
  Notification: electron.Notification,
}));

import type { BrowserWindow } from "electron";
import type { PineAgentEvent } from "../../../shared/agent";
import type { PineCore } from "../../core/pineCore";
import { DesktopAttention } from "../attention";

const flashFrame = vi.fn();
const request = (extra: object) =>
  ({
    type: "approval-request",
    requestId: "request",
    sessionId: "session",
    toolCallId: "call",
    toolName: "bash",
    trigger: "pre-execution",
    input: { description: "The logos live there." },
    ...extra,
  }) as unknown as PineAgentEvent;

function observe(event: PineAgentEvent, platform: NodeJS.Platform) {
  vi.spyOn(process, "platform", "get").mockReturnValue(platform);
  const window = {
    flashFrame,
    isDestroyed: () => false,
    isFocused: () => false,
  } as unknown as BrowserWindow;
  new DesktopAttention(
    () =>
      ({
        attentionNotificationsEnabled: true,
        runtimes: { sessionSummary: () => undefined },
      }) as unknown as PineCore,
    () => window,
  ).observe(event, 1);
}

describe("a request for folders", () => {
  const folders = request({
    toolName: "request_folder_access",
    folderAccess: {
      folders: [
        { path: "/code/logos", access: "read-write" },
        { path: "/code/fonts", access: "read-only" },
      ],
      canAddToProject: true,
    },
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    electron.bounce.mockClear();
    flashFrame.mockClear();
    electron.shown.length = 0;
  });

  it("bounces the Dock once and notifies without an approve button", () => {
    observe(folders, "darwin");
    expect(electron.bounce).toHaveBeenCalledExactlyOnceWith("informational");
    expect(electron.shown).toHaveLength(1);
    expect(electron.shown[0].body).toBe(
      "Pine asks for access to /code/logos and 1 more: The logos live there.",
    );
    expect(electron.shown[0].actions ?? []).toEqual([]);
  });

  it("flashes the taskbar on Windows", () => {
    observe(folders, "win32");
    expect(flashFrame).toHaveBeenCalledWith(true);
  });

  it("leaves other approvals as they are", () => {
    observe(request({}), "darwin");
    expect(electron.bounce).toHaveBeenCalledExactlyOnceWith("critical");
    expect(electron.shown[0].actions).toHaveLength(2);
  });
});
