import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DictationEvent } from "../../shared/dictation";
import {
  DictationService,
  parseInputDevices,
  type DictationHelperProcess,
} from "../dictation";

class FakeHelper extends EventEmitter implements DictationHelperProcess {
  stdin = new PassThrough();
  stdout = new PassThrough();
  stderr = new PassThrough();
  commands: Record<string, unknown>[] = [];
  kill = vi.fn(() => true);

  constructor() {
    super();
    this.stdin.on("data", (chunk: Buffer) => {
      for (const line of chunk.toString().split("\n"))
        if (line)
          this.commands.push(JSON.parse(line) as Record<string, unknown>);
    });
  }

  write(event: Record<string, unknown>): void {
    this.stdout.write(`${JSON.stringify(event)}\n`);
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("DictationService", () => {
  let helpers: FakeHelper[];
  let events: DictationEvent[];
  let available: boolean;
  let inputDevice: string | undefined;
  let prompts: { ownerId: number; answered: boolean }[];
  let service: DictationService;
  const owner = (id = 1) => ({
    id,
    emit: (event: DictationEvent) => void events.push(event),
  });

  beforeEach(() => {
    helpers = [];
    events = [];
    prompts = [];
    available = true;
    inputDevice = undefined;
    service = new DictationService({
      available: () => available,
      spawnHelper: () => {
        const helper = new FakeHelper();
        helpers.push(helper);
        return helper;
      },
      inputDevice: () => inputDevice,
      onPermissionPrompt: (ownerId, answered) => {
        const prompt = { ownerId, answered: false };
        prompts.push(prompt);
        void answered.then(() => (prompt.answered = true));
      },
      stopTimeoutMs: 40,
      silenceMs: 60,
    });
  });
  afterEach(() => service.dispose());

  async function listen(): Promise<FakeHelper> {
    service.start(owner(), { id: "a", locale: "zh-CN" });
    const helper = helpers[0];
    helper.write({ type: "status", state: "listening" });
    await tick();
    return helper;
  }

  it("listens to the microphone only and relays text and level", async () => {
    const helper = await listen();
    expect(helper.commands).toEqual([
      { type: "start", sources: ["mic"], locale: "zh-CN" },
    ]);
    helper.write({ type: "level", levels: { mic: { rms: 0.2, peak: 0.5 } } });
    helper.write({ type: "segment", id: "mic-0", text: "你好", final: false });
    await tick();
    expect(events).toEqual([
      { id: "a", kind: "state", state: "listening" },
      { id: "a", kind: "level", level: 0.2 },
      {
        id: "a",
        kind: "segment",
        segment: { id: "mic-0", text: "你好", final: false },
      },
    ]);
  });

  it("listens to the microphone chosen when it starts", async () => {
    inputDevice = "usb-1";
    const helper = await listen();
    expect(helper.commands).toEqual([
      { type: "start", sources: ["mic"], locale: "zh-CN", micDevice: "usb-1" },
    ]);
  });

  it("delivers the last words before it ends", async () => {
    const helper = await listen();
    const stopped = service.stop(1, "a");
    await tick();
    expect(helper.commands.at(-1)).toEqual({ type: "stop" });
    helper.write({ type: "segment", id: "mic-0", text: "你好。", final: true });
    helper.write({ type: "status", state: "stopped" });
    await tick();
    helper.emit("close");
    await stopped;
    expect(events.slice(-2)).toEqual([
      {
        id: "a",
        kind: "segment",
        segment: { id: "mic-0", text: "你好。", final: true },
      },
      { id: "a", kind: "ended" },
    ]);
  });

  it("kills a helper that never finishes", async () => {
    const helper = await listen();
    await service.stop(1, "a");
    expect(helper.kill).toHaveBeenCalled();
    expect(events.at(-1)).toEqual({ id: "a", kind: "ended" });
  });

  it("stops at once while it is not listening yet", async () => {
    service.start(owner(), { id: "a", locale: "en-US" });
    helpers[0].write({ type: "status", state: "downloading", progress: 0.4 });
    await tick();
    expect(events).toEqual([
      { id: "a", kind: "state", state: "downloading", progress: 0.4 },
    ]);
    await service.stop(1, "a");
    expect(helpers[0].kill).toHaveBeenCalled();
    expect(events.at(-1)).toEqual({ id: "a", kind: "ended" });
  });

  it("ends with the helper's error, or when the helper dies", async () => {
    service.start(owner(), { id: "a", locale: "en-US" });
    helpers[0].write({ type: "error", code: "permission_denied" });
    await tick();
    helpers[0].emit("close");
    expect(events).toEqual([
      { id: "a", kind: "ended", error: "permission_denied" },
    ]);

    service.start(owner(), { id: "b", locale: "en-US" });
    helpers[1].emit("close");
    expect(events.at(-1)).toEqual({
      id: "b",
      kind: "ended",
      error: "helper_exited",
    });
  });

  it("stops by itself after a long silence", async () => {
    const helper = await listen();
    await vi.waitFor(() =>
      expect(helper.commands.at(-1)).toEqual({ type: "stop" }),
    );
  });

  it("runs one at a time and lets only its window stop it", async () => {
    const first = await listen();
    await service.stop(2, "a");
    service.cancel(2, "a");
    service.ownerGone(2);
    expect(first.kill).not.toHaveBeenCalled();

    service.start(owner(2), { id: "b", locale: "en-US" });
    expect(first.kill).toHaveBeenCalled();
    expect(events.at(-1)).toEqual({ id: "a", kind: "ended" });
    service.ownerGone(2);
    expect(helpers[1].kill).toHaveBeenCalled();
  });

  it("says when macOS is asking for the microphone", async () => {
    service.start(owner(7), { id: "a", locale: "en-US" });
    helpers[0].write({ type: "permission", status: "prompting" });
    await tick();
    expect(prompts).toEqual([{ ownerId: 7, answered: false }]);
    helpers[0].write({ type: "permission", status: "granted" });
    await tick();
    expect(prompts[0].answered).toBe(true);
  });

  it("refuses where this computer cannot transcribe", () => {
    available = false;
    expect(() => service.start(owner(), { id: "a", locale: "en-US" })).toThrow(
      /unavailable/,
    );
    expect(helpers).toHaveLength(0);
  });
});

describe("parseInputDevices", () => {
  it("reads the helper's list and skips its other lines", () => {
    const output = [
      { type: "ready", protocol: 1 },
      {
        type: "input-devices",
        devices: [
          { id: "built-in", name: "Mac Microphone", default: true },
          { id: "usb-1", name: "Podcast Mic", default: false },
          { name: "No id" },
        ],
      },
    ]
      .map((event) => JSON.stringify(event))
      .join("\n");
    expect(parseInputDevices(`${output}\n`)).toEqual([
      { id: "built-in", name: "Mac Microphone", isDefault: true },
      { id: "usb-1", name: "Podcast Mic", isDefault: false },
    ]);
  });

  it("fails when the helper lists nothing", () => {
    expect(() => parseInputDevices('{"type":"ready"}\n')).toThrow();
  });
});
