import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { setFlagsFromString } from "node:v8";
import { runInNewContext, runInThisContext } from "node:vm";
import { build } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => {
  const state: {
    handler?: (request: Request) => Promise<Response>;
    contents: FakeContents[];
    views: WeakRef<object>[];
    execute: (script: string) => Promise<unknown>;
  } = {
    contents: [],
    views: [],
    execute: () => Promise.resolve(undefined),
  };
  class FakeContents {
    destroyed = false;
    load(): Promise<void> {
      return Promise.resolve();
    }
    loadURL = vi.fn(() => this.load());
    setAudioMuted = vi.fn();
    setWindowOpenHandler = vi.fn();
    private listeners = new Map<string, (...args: unknown[]) => void>();
    on = vi.fn((name: string, listener: (...args: unknown[]) => void) => {
      this.listeners.set(name, listener);
    });
    emit(name: string, ...args: unknown[]) {
      this.listeners.get(name)?.(...args);
    }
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
      state.views.push(new WeakRef(this));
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
  return { state, FakeContents, WebContentsView, session };
});

vi.mock("electron", () => ({
  WebContentsView: electron.WebContentsView,
  session: electron.session,
}));

import { VIDEO_DECODE_TIMEOUT_MS } from "../../../shared/videoDecode";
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
  electron.state.views = [];
  electron.state.handler = undefined;
});

afterEach(async () => {
  vi.useRealTimers();
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

/** The decoder after the main process's production build step. */
async function bundledDecoder(): Promise<typeof import("../videoDecoder")> {
  const output = await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify: false,
      lib: {
        entry: path.join(import.meta.dirname, "../videoDecoder.ts"),
        formats: ["cjs"],
      },
      rollupOptions: { external: ["electron", /^node:/u] },
    },
  });
  const [{ output: chunks }] = output as { output: { code: string }[] }[];
  const bundle = { exports: {} as typeof import("../videoDecoder") };
  const load = createRequire(import.meta.filename);
  runInThisContext(`(require, module, exports) => {${chunks[0].code}\n}`)(
    (id: string) => (id === "electron" ? electron : (load(id) as unknown)),
    bundle,
    bundle.exports,
  );
  return bundle.exports;
}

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

  // Electron destroys a view's page when the view is garbage-collected, and
  // the page's pending executeJavaScript call then never settles. Bundling
  // inlines single-use variables, so this runs the code the way it ships.
  it("keeps the view alive until the job ends once bundled", async () => {
    const bundled = await bundledDecoder();
    setFlagsFromString("--expose-gc");
    const collectGarbage = runInNewContext("gc") as () => void;
    let alive: boolean | undefined;
    electron.state.execute = async () => {
      for (let round = 0; round < 3; round += 1) {
        await new Promise((resolve) => setTimeout(resolve, 5));
        collectGarbage();
      }
      alive = electron.state.views[0].deref() !== undefined;
      return { ok: true, result };
    };
    await bundled.createVideoDecoder().decode({
      path: path.join(root, "clip.mp4"),
      startSeconds: 0,
    });
    expect(alive).toBe(true);
  });

  it.each([
    ["destroyed", []],
    ["render-process-gone", [{}, { reason: "oom" }]],
  ])(
    "fails at once when the page is lost (%s)",
    async (name, args) => {
      electron.state.execute = () => {
        electron.state.contents.at(-1)!.emit(name, ...args);
        return new Promise(() => undefined);
      };
      const decoder = createVideoDecoder();
      await expect(
        decoder.decode({ path: path.join(root, "a.mp4"), startSeconds: 0 }),
      ).rejects.toThrow(/stopped unexpectedly/);
      // The next video still gets its turn.
      electron.state.execute = () => Promise.resolve({ ok: true, result });
      await expect(
        decoder.decode({ path: path.join(root, "b.mp4"), startSeconds: 0 }),
      ).resolves.toEqual(result);
    },
    1_000,
  );

  it("gives up on a page that never loads", async () => {
    vi.useFakeTimers();
    const loadURL = vi
      .spyOn(electron.FakeContents.prototype, "load")
      .mockReturnValue(new Promise(() => undefined));
    const job = createVideoDecoder().decode({
      path: path.join(root, "clip.mp4"),
      startSeconds: 0,
    });
    const outcome = expect(job).rejects.toThrow(/longer than 3 minutes/);
    await vi.advanceTimersByTimeAsync(VIDEO_DECODE_TIMEOUT_MS);
    await outcome;
    expect(electron.state.contents[0].close).toHaveBeenCalled();
    loadURL.mockRestore();
  }, 1_000);

  it("ends a stopped job at once and starts the next", async () => {
    electron.state.execute = () => new Promise(() => undefined);
    const decoder = createVideoDecoder();
    const running = new AbortController();
    const waiting = new AbortController();
    const request = { path: path.join(root, "a.mp4"), startSeconds: 0 };
    const first = expect(
      decoder.decode(request, running.signal),
    ).rejects.toThrow("aborted");
    const second = expect(
      decoder.decode(request, waiting.signal),
    ).rejects.toThrow("aborted");
    const third = decoder.decode(request);
    await vi.waitFor(() =>
      expect(electron.state.contents[0]?.executeJavaScript).toHaveBeenCalled(),
    );
    electron.state.execute = () => Promise.resolve({ ok: true, result });
    waiting.abort();
    running.abort();
    await Promise.all([first, second]);
    await expect(third).resolves.toEqual(result);
    expect(electron.state.contents[0].close).toHaveBeenCalled();
    // The job stopped while it waited never opened a page.
    expect(electron.state.contents).toHaveLength(2);
  }, 1_000);
});
