import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NOT_LISTENING,
  SWITCH_OFF,
  listSessionFiles,
  pickSessionFile,
  sendSessionFile,
  type AssistantFileDeps,
} from "../assistantFiles";
import type { ArtifactFile } from "../sessionDirectory";

let dir: string;

beforeEach(async () => {
  dir = await realpath(
    await mkdtemp(path.join(tmpdir(), "pine-assistant-files-")),
  );
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function artifact(name: string, title?: string): ArtifactFile {
  return {
    id: name,
    toolCallId: `call-${name}`,
    path: path.join(dir, name),
    name,
    ...(title ? { title } : {}),
  };
}

function deps(
  files: ArtifactFile[],
  overrides: Partial<AssistantFileDeps> = {},
): AssistantFileDeps & { sendFile: ReturnType<typeof vi.fn> } {
  const sendFile = vi.fn(() => Promise.resolve({ ok: true as const }));
  return {
    listening: () => true,
    allowFileSending: () => true,
    files: () => Promise.resolve(files),
    sendFile,
    ...overrides,
  } as AssistantFileDeps & { sendFile: ReturnType<typeof vi.fn> };
}

describe("pickSessionFile", () => {
  it("matches a name or a title, ignoring case, newest first", () => {
    const files = [artifact("report.pdf", "季度报告"), artifact("Report.pdf")];
    expect(pickSessionFile(files, "REPORT.PDF")).toBe(files[0]);
    expect(pickSessionFile(files, "季度报告")).toBe(files[0]);
    expect(pickSessionFile(files, "other.txt")).toBeUndefined();
  });
});

describe("sendSessionFile", () => {
  it("sends the session's file to WeChat", async () => {
    await writeFile(path.join(dir, "a.txt"), "hello");
    const ports = deps([artifact("a.txt")]);
    await expect(sendSessionFile(ports, "s", "p", "a.txt")).resolves.toEqual({
      name: "a.txt",
      sizeBytes: 5,
    });
    expect(ports.sendFile).toHaveBeenCalledWith({
      name: "a.txt",
      data: Buffer.from("hello"),
    });
  });

  it("sends nothing while WeChat is off or the switch is off", async () => {
    await writeFile(path.join(dir, "a.txt"), "hello");
    const off = deps([artifact("a.txt")], { listening: () => false });
    await expect(sendSessionFile(off, "s", "p", "a.txt")).rejects.toThrow(
      NOT_LISTENING,
    );
    const files = vi.fn(() => Promise.resolve([artifact("a.txt")]));
    const switchOff = deps([], { allowFileSending: () => false, files });
    await expect(sendSessionFile(switchOff, "s", "p", "a.txt")).rejects.toThrow(
      SWITCH_OFF,
    );
    expect(files).not.toHaveBeenCalled();
    expect(off.sendFile).not.toHaveBeenCalled();
  });

  it("names the files it has when none matches", async () => {
    const ports = deps([artifact("a.txt"), artifact("b.txt")]);
    await expect(sendSessionFile(ports, "s", "p", "c.txt")).rejects.toThrow(
      "Its files: a.txt, b.txt.",
    );
  });

  it("refuses a file that is gone from disk", async () => {
    const ports = deps([artifact("gone.txt")]);
    await expect(sendSessionFile(ports, "s", "p", "gone.txt")).rejects.toThrow(
      "no longer on disk",
    );
    expect(ports.sendFile).not.toHaveBeenCalled();
  });

  it("says when WeChat did not take it", async () => {
    await writeFile(path.join(dir, "a.txt"), "hello");
    const ports = deps([artifact("a.txt")], {
      sendFile: () => Promise.resolve({ ok: false, reason: "rejected" }),
    });
    await expect(sendSessionFile(ports, "s", "p", "a.txt")).rejects.toThrow(
      "WeChat did not take a.txt (rejected)",
    );
  });
});

describe("listSessionFiles", () => {
  it("lists names, titles and sizes, without one for a missing file", async () => {
    await writeFile(path.join(dir, "a.txt"), "hello");
    const files = await listSessionFiles(
      deps([artifact("a.txt", "Notes"), artifact("gone.txt")]),
      "s",
      "p",
    );
    expect(files).toEqual([
      { name: "a.txt", title: "Notes", sizeBytes: 5 },
      { name: "gone.txt" },
    ]);
  });
});
