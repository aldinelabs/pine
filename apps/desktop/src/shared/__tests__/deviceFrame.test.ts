import { describe, expect, it } from "vitest";
import {
  isWindowShortcut,
  parseFrameMessage,
  parseHostMessage,
  toFrameEnvelope,
} from "../deviceFrame";

const key = (key: string, more: Partial<KeyboardEventInit> = {}) => ({
  key,
  code: "",
  metaKey: true,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...more,
});

describe("messages between a window and a device's page", () => {
  it("reads only its own", () => {
    expect(parseFrameMessage(toFrameEnvelope({ type: "ready" }))).toEqual({
      type: "ready",
    });
    for (const data of [
      null,
      "ready",
      { type: "ready" },
      { source: "pine-device-frame", message: { type: "run", command: "ls" } },
      { source: "pine-computers", message: { type: "ready" } },
    ])
      expect(parseFrameMessage(data)).toBeUndefined();
    // Each side takes only what the other may say.
    expect(parseHostMessage(toFrameEnvelope({ type: "ready" }))).toBe(
      undefined,
    );
  });

  it("opens web links only", () => {
    const parse = (url: string) =>
      parseFrameMessage(toFrameEnvelope({ type: "open-link", url }));
    expect(parse("https://example.com/a")).toBeDefined();
    for (const url of [
      "file:///etc/passwd",
      "javascript:alert(1)",
      "pine-device://abc/",
      "ms-settings:",
      "",
    ])
      expect(parse(url), url).toBeUndefined();
  });

  it("drops what it does not know and keeps the rest", () => {
    const settings = {
      colorScheme: "dark" as const,
      colorTheme: "from-the-future",
      locale: "en-US",
      fontSize: 16,
      isShown: true,
      isFocused: false,
      device: { name: "Studio", kind: "desktop" as const },
      filePath: "/secret",
    };
    const message = parseHostMessage(
      toFrameEnvelope({ type: "settings", settings } as never),
    );
    expect(message).toMatchObject({ settings: { colorScheme: "dark" } });
    expect(JSON.stringify(message)).not.toMatch(/future|secret/);
  });
});

describe("keys that belong to the window", () => {
  it.each([
    key("b"),
    key("K"),
    key(","),
    key("1"),
    key("t", { shiftKey: true }),
    key("ArrowLeft", { altKey: true }),
    key("“", { code: "BracketLeft" }),
    key("b", { metaKey: false, ctrlKey: true }),
  ])("$key", (event) => expect(isWindowShortcut(event as never)).toBe(true));

  it.each([
    key("b", { altKey: true }),
    key("l"),
    key("r"),
    key("r", { shiftKey: true }),
    key("c"),
    key("v"),
    key("b", { metaKey: false }),
    key("ArrowLeft"),
  ])("not $key", (event) =>
    expect(isWindowShortcut(event as never)).toBe(false),
  );
});
