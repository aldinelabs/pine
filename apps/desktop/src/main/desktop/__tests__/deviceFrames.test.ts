// @vitest-environment node
import { EventEmitter } from "node:events";
import type { Session, WebContents } from "electron";
import { describe, expect, it, vi } from "vitest";
import {
  framedResponse,
  guardDeviceFrames,
  limitDevicePermissions,
} from "../deviceFrames";

vi.mock("electron", () => ({
  ipcMain: {},
  protocol: {},
  session: {},
  webContents: {},
}));

const A = "pine-device://aaaa";
const B = "pine-device://bbbb";
interface Frame {
  url: string;
  origin: string;
  parent: Frame | null;
}
const frame = (url: string, parent: Frame | null): Frame => ({
  url,
  origin: url,
  parent,
});
const main = frame("file:///index.html", null);

describe("where a device's page may be", () => {
  const contents = Object.assign(new EventEmitter(), { mainFrame: main });
  guardDeviceFrames(contents as unknown as WebContents);
  const goes = (at: Frame, url: string, initiator: Frame | null = at) => {
    const event = {
      frame: at,
      url,
      initiator,
      isMainFrame: at === main,
      preventDefault: vi.fn(),
    };
    contents.emit("will-frame-navigate", event);
    return event.preventDefault.mock.calls.length === 0;
  };
  const empty = frame("about:blank", main);
  const shown = frame(`${A}/#/x`, main);
  const inner = frame(`about:srcdoc`, shown);

  it("is a frame that Pine's own page made", () => {
    expect(goes(empty, `${A}/`, main)).toBe(true);
    // A preview in Pine cannot turn into a device, nor hold one.
    expect(goes(frame("blob:x", main), `${A}/`)).toBe(false);
    expect(goes(frame("about:blank", empty), `${A}/`, main)).toBe(false);
  });

  it("stays with its device", () => {
    expect(goes(shown, `${A}/other`)).toBe(true);
    expect(goes(shown, `${B}/`)).toBe(false);
    expect(goes(shown, "https://example.com/")).toBe(false);
    expect(goes(shown, "file:///etc/passwd")).toBe(false);
    expect(goes(shown, "http://127.0.0.1:9415/")).toBe(false);
  });

  it("may have previews inside, but nothing else", () => {
    expect(goes(inner, "blob:null/1")).toBe(true);
    expect(goes(inner, `${A}/api/media`)).toBe(true);
    expect(goes(inner, `${B}/`)).toBe(false);
    expect(goes(inner, "https://example.com/")).toBe(false);
  });

  it("leaves Pine's own previews as they were", () => {
    expect(goes(empty, "blob:x", main)).toBe(true);
    expect(goes(empty, "https://example.com/", main)).toBe(true);
  });
});

it("refuses a device's page the microphone and the clipboard", () => {
  type Ask = (
    contents: unknown,
    permission: string,
    done: (allowed: boolean) => void,
    details: object,
  ) => void;
  type Check = (
    contents: unknown,
    permission: string,
    origin: string,
    details: object,
  ) => boolean;
  let ask!: Ask;
  let check!: Check;
  limitDevicePermissions({
    setPermissionRequestHandler: (handler: Ask) => (ask = handler),
    setPermissionCheckHandler: (handler: Check) => (check = handler),
  } as unknown as Session);
  const asks = (permission: string, requestingUrl: string) => {
    const done = vi.fn();
    ask(null, permission, done, { requestingUrl });
    expect(check(null, permission, requestingUrl, {})).toBe(
      done.mock.calls[0][0],
    );
    return done.mock.calls[0][0] as boolean;
  };
  for (const permission of ["media", "clipboard-read", "notifications"]) {
    expect(asks(permission, `${A}/`)).toBe(false);
    expect(asks(permission, "file:///index.html")).toBe(true);
  }
  expect(asks("clipboard-sanitized-write", `${A}/`)).toBe(true);
});

it("lets this app frame the page and narrows what it reaches", async () => {
  const answer = framedResponse(
    new Response("page", {
      status: 201,
      headers: {
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "sandbox",
        "Content-Type": "text/html",
      },
    }),
  );
  expect(answer.status).toBe(201);
  expect(await answer.text()).toBe("page");
  expect(answer.headers.get("X-Frame-Options")).toBeNull();
  const policy = answer.headers.get("Content-Security-Policy")!;
  expect(policy).toMatch(/^sandbox, default-src 'self';/);
  expect(policy).toContain("connect-src 'self' data: blob:;");
});
