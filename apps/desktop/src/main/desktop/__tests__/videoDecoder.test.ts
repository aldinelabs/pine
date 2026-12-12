import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => {
  const state: {
    handler?: (request: Request) => Promise<Response>;
    contents: FakeContents[];
    execute: (script: string) => Promise<unknown>;
  } = { contents: [], execute: () => Promise.resolve(undefined) };
  class FakeContents {
    destroyed = false;
    loadURL = vi.fn(() => Promise.resolve());
    setAudioMuted = vi.fn();
    setWindowOpenHandler = vi.fn();
    on = vi.fn();
    isDestroyed = () => this.destroyed;
    close = vi.fn(() => {
      this.destroyed = true;
    });
    executeJavaScript = vi.fn((script: string) => state.execute(script));
  }
  class WebContentsView {
    webContents = new FakeContents();
    constructor(public options: unknown) {
      state.contents.push(this.webContents);
    }
  }
  const session = {
    fromPartition: vi.fn(() => ({
      setPermissionRequestHandler: vi.fn(),
      protocol: {
        handle: vi.fn(
          (
            _scheme: string,
            handler: (request: Request) => Promise<Response>,
          ) => {
            state.handler = handler;
          },
        ),
      },
    })),
  };
  return { state, WebContentsView, session };
});

vi.mock("electron", () => ({
  WebContentsView: electron.WebContentsView,
  session: electron.session,
}));

import { createVideoDecoder } from "../videoDecoder";

const result = {
  durationSeconds: 4,
  width: 640,
  height: 360,
  startSeconds: 0,
  endSeconds: 4,
  frames: [],
};

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-video-decoder-"));
  electron.state.contents = [];
  electron.state.handler = undefined;
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

describe("createVideoDecoder", () => {
  it("serves only the job's file and closes the view afterwards", async () => {
    const video = path.join(root, "clip.mp4");
    await writeFile(video, "ftyp-bytes");
    let served: Response | undefined;
    let page: Response | undefined;
    let other: Response | undefined;
    electron.state.execute = async (script) => {
      const url = /"url":"([^"]+)"/u.exec(script)![1];
      const handler = electron.state.handler!;
      page = await handler(new Request("pine-video-decode://decoder/"));
      served = await handler(new Request(url));
      other = await handler(
        new Request(
          "pine-video-decode://decoder/media/00000000-0000-0000-0000-000000000000",
        ),
      );
      return { ok: true, result };
    };

    await expect(
      createVideoDecoder().decode({ path: video, startSeconds: 0 }),
    ).resolves.toEqual(result);

    expect(page?.headers.get("content-security-policy")).toBe(
      "default-src 'self'; object-src 'none'",
    );
    expect(await served?.text()).toBe("ftyp-bytes");
    expect(other?.status).toBe(404);
    const [contents] = electron.state.contents;
    expect(contents.close).toHaveBeenCalled();
    // The token is forgotten once the job ends.
    const url = /"url":"([^"]+)"/u.exec(
      contents.executeJavaScript.mock.calls[0][0],
    )![1];
    expect((await electron.state.handler!(new Request(url))).status).toBe(404);
  });

  it("passes on the page's error message", async () => {
    electron.state.execute = () =>
      Promise.resolve({
        ok: false,
        error: "The video has no readable duration.",
      });
    await expect(
      createVideoDecoder().decode({
        path: path.join(root, "clip.mov"),
        startSeconds: 0,
      }),
    ).rejects.toThrow("The video has no readable duration.");
    expect(electron.state.contents[0].close).toHaveBeenCalled();
  });

  it("refuses relative paths and files that are not video", async () => {
    const decoder = createVideoDecoder();
    await expect(
      decoder.decode({ path: "clip.mp4", startSeconds: 0 }),
    ).rejects.toThrow(/absolute path/);
    await expect(
      decoder.decode({ path: path.join(root, "notes.txt"), startSeconds: 0 }),
    ).rejects.toThrow(/MP4/);
    expect(electron.state.contents).toHaveLength(0);
  });

  it("decodes one video at a time", async () => {
    let running = 0;
    let peak = 0;
    electron.state.execute = async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return { ok: true, result };
    };
    const decoder = createVideoDecoder();
    await Promise.all([
      decoder.decode({ path: path.join(root, "a.mp4"), startSeconds: 0 }),
      decoder.decode({ path: path.join(root, "b.webm"), startSeconds: 0 }),
    ]);
    expect(peak).toBe(1);
  });
});
