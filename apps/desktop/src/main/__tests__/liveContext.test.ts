import { EventEmitter } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TranscriptionHandlers } from "../liveContextSocket";
import type { LiveContextEvent } from "../../shared/liveContext";
import { LIVE_CONTEXT_SPEAKER_NAME_MAX } from "../../shared/liveContextSpeakers";
import type {
  LiveTranslationRequest,
  LiveTranslationResult,
} from "../../shared/liveTranslation";
import {
  deleteLiveTranscript,
  LiveContextService,
  liveTranscriptPath,
  liveSpeakersPath,
  liveTranslationsPath,
  readTranslations,
  textHash,
  readTranscript,
  type LiveContextHelperProcess,
} from "../liveContext";

const PROJECT_ID = "00000000-0000-4000-8000-000000000001";

class FakeHelper extends EventEmitter implements LiveContextHelperProcess {
  stdin = new PassThrough();
  stdout = new PassThrough();
  stderr = new PassThrough();
  commands: Record<string, unknown>[] = [];
  killed = false;

  constructor() {
    super();
    let buffered = "";
    this.stdin.on("data", (chunk: Buffer) => {
      buffered += chunk.toString();
      const lines = buffered.split("\n");
      buffered = lines.pop() ?? "";
      for (const line of lines)
        this.commands.push(JSON.parse(line) as Record<string, unknown>);
    });
    // Like the real helper: closing stdin stops it.
    this.stdin.on("finish", () => setTimeout(() => this.exit(0), 0));
  }

  write(event: Record<string, unknown>): void {
    this.stdout.write(`${JSON.stringify(event)}\n`);
  }

  exit(code: number | null): void {
    if (this.listenerCount("exit") === 0) return;
    this.emit("exit", code);
    this.removeAllListeners("exit");
  }

  kill(): boolean {
    this.killed = true;
    this.exit(null);
    return true;
  }
}

/** Lets readline deliver lines written to the fake's stdout. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("LiveContextService", () => {
  let root: string;
  let helper: FakeHelper;
  let events: LiveContextEvent[];
  let service: LiveContextService;
  let unavailable: "platform" | null;

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "pine-live-context-"));
    events = [];
    unavailable = null;
    service = new LiveContextService({
      unavailableReason: () => unavailable,
      spawnHelper: () => {
        helper = new FakeHelper();
        return helper;
      },
      projectRoot: () => root,
      emit: (event) => events.push(event),
      volatileIntervalMs: 1,
      stopTimeoutMs: 50,
    });
  });

  afterEach(async () => {
    service.dispose();
    // A write under way can still add a file while the folder is removed.
    await rm(root, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 20,
    });
  });

  async function startListening(): Promise<void> {
    await service.start({
      projectId: PROJECT_ID,
      sessionId: "session-1",
      sources: ["mic", "system"],
      locale: "zh-CN",
    });
    helper.write({
      type: "status",
      state: "listening",
      startedAt: 1_000_000,
      sources: ["mic", "system"],
      locale: "zh-CN",
    });
    await tick();
  }

  it("reports why it is unavailable and refuses to start", async () => {
    unavailable = "platform";
    expect(service.status()).toMatchObject({
      available: false,
      unavailableReason: "platform",
      state: "idle",
    });
    await expect(
      service.start({
        projectId: PROJECT_ID,
        sessionId: "session-1",
        sources: ["mic"],
        locale: "en-US",
      }),
    ).rejects.toThrow(/unavailable/);
  });

  it("starts the helper and follows its status", async () => {
    await startListening();
    expect(helper.commands[0]).toEqual({
      type: "start",
      sources: ["mic", "system"],
      locale: "zh-CN",
      echo: true,
    });
    expect(service.status()).toMatchObject({
      available: true,
      engine: "device",
      state: "listening",
      sessionId: "session-1",
      startedAt: 1_000_000,
    });
  });

  it("keeps one capture app-wide", async () => {
    await startListening();
    await expect(
      service.start({
        projectId: PROJECT_ID,
        sessionId: "session-2",
        sources: ["mic"],
        locale: "en-US",
      }),
    ).rejects.toThrow(/already/);
  });

  it("relays volatile text and saves only final segments, on the wall clock", async () => {
    await startListening();
    helper.write({
      type: "segment",
      id: "system-0",
      source: "system",
      t0: 1200,
      t1: 2000,
      text: "大家",
      final: false,
    });
    helper.write({
      type: "segment",
      id: "system-0",
      source: "system",
      t0: 1200,
      t1: 3400,
      text: "大家好",
      final: true,
    });
    await tick();

    const segments = events.flatMap((event) =>
      event.kind === "text" ? [...event.finals, ...event.drafts] : [],
    );
    expect(segments.map((segment) => [segment.text, segment.final])).toEqual([
      ["大家好", true],
    ]);
    expect(segments[0]).toMatchObject({
      source: "system",
      start: 1_001_200,
      end: 1_003_400,
    });

    const saved = await service.transcript({
      projectId: PROJECT_ID,
      sessionId: "session-1",
    });
    expect(saved.segments).toEqual([segments[0]]);
    const file = await readFile(liveTranscriptPath(root, "session-1"), "utf8");
    expect(file).not.toMatch(/大家"/);
  });

  it("gives the agent its own session's transcript and capture", async () => {
    await startListening();
    helper.write({
      type: "segment",
      id: "system-0",
      source: "system",
      t0: 0,
      t1: 900,
      text: "First point.",
      final: true,
    });
    await tick();

    const here = await service.agentSource({
      projectId: PROJECT_ID,
      sessionId: "session-1",
    });
    expect(here.transcript.segments.map((segment) => segment.text)).toEqual([
      "First point.",
    ]);
    expect(here.capture).toEqual({
      state: "listening",
      sources: ["mic", "system"],
    });

    // Another session sees neither this capture nor its words.
    const elsewhere = await service.agentSource({
      projectId: PROJECT_ID,
      sessionId: "session-2",
    });
    expect(elsewhere.capture).toBeUndefined();
    expect(elsewhere.transcript.segments).toEqual([]);

    await service.stop();
    const stopped = await service.agentSource({
      projectId: PROJECT_ID,
      sessionId: "session-1",
    });
    expect(stopped.capture).toBeUndefined();
    expect(stopped.transcript.segments).toHaveLength(1);
  });

  it("throttles volatile text to the latest per source", async () => {
    await startListening();
    for (const text of ["We", "We are", "We are live"])
      helper.write({
        type: "segment",
        id: "mic-0",
        source: "mic",
        t0: 0,
        t1: 100,
        text,
        final: false,
      });
    await tick();
    const volatile = events.flatMap((event) =>
      event.kind === "text" ? event.drafts.map(({ text }) => text) : [],
    );
    expect(volatile).toEqual(["We are live"]);
  });

  it("stops by closing the helper's stdin and returns to idle", async () => {
    await startListening();
    const status = await service.stop();
    expect(helper.commands.at(-1)).toEqual({ type: "stop" });
    expect(status).toMatchObject({ state: "idle", sources: [] });
    expect(status.lastError).toBeUndefined();
  });

  it("reports a helper that dies on its own", async () => {
    await startListening();
    helper.exit(5);
    await tick();
    expect(service.status()).toMatchObject({
      state: "idle",
      lastError: { code: "helper_exited" },
    });
  });

  it("surfaces helper errors and a silent system source", async () => {
    await startListening();
    helper.write({
      type: "error",
      code: "permission_denied",
      message: "Microphone access is off for Pine.",
      source: "mic",
    });
    helper.write({ type: "status", state: "silent", source: "system" });
    await tick();
    expect(service.status()).toMatchObject({
      lastError: { code: "permission_denied", source: "mic" },
      systemSilent: true,
    });
  });

  it("suggests the language people seem to speak, once per capture", async () => {
    await startListening();
    // Its own language, and ones Pine cannot capture, are ignored.
    helper.write({ type: "language", source: "mic", locale: "zh-CN" });
    helper.write({ type: "language", source: "mic", locale: "xx-XX" });
    await tick();
    expect(service.status().suggestedLocale).toBeUndefined();
    helper.write({ type: "language", source: "mic", locale: "en-US" });
    helper.write({ type: "language", source: "system", locale: "ja-JP" });
    await tick();
    expect(service.status().suggestedLocale).toBe("en-US");
  });

  it("broadcasts input levels while listening and never saves them", async () => {
    await startListening();
    helper.write({
      type: "level",
      levels: {
        mic: { rms: 0.02, peak: 0.4 },
        system: { rms: 2, peak: "loud" },
        other: { rms: 0.5, peak: 0.5 },
      },
    });
    await tick();
    expect(events.filter((event) => event.kind === "levels")).toEqual([
      {
        kind: "levels",
        levels: {
          mic: { rms: 0.02, peak: 0.4 },
          system: { rms: 1, peak: 0 },
        },
      },
    ]);
    helper.write({ type: "status", state: "paused" });
    helper.write({ type: "level", levels: { mic: { rms: 0.1, peak: 0.2 } } });
    await tick();
    expect(events.filter((event) => event.kind === "levels")).toHaveLength(1);
    await service.stop();
    const saved = await service.transcript({
      projectId: PROJECT_ID,
      sessionId: "session-1",
    });
    expect(saved.segments).toEqual([]);
  });

  it("deletes a session's transcript and rejects unsafe session ids", async () => {
    await startListening();
    helper.write({
      type: "segment",
      id: "mic-0",
      source: "mic",
      t0: 0,
      t1: 10,
      text: "hi",
      final: true,
    });
    await tick();
    await service.stop();
    await deleteLiveTranscript(root, "session-1");
    expect(
      (
        await service.transcript({
          projectId: PROJECT_ID,
          sessionId: "session-1",
        })
      ).segments,
    ).toEqual([]);
    expect(() => liveTranscriptPath(root, "../escape")).toThrow();
  });

  it("deletes a transcript on request, stopping its capture first", async () => {
    await startListening();
    helper.write({
      type: "segment",
      id: "mic-0",
      source: "mic",
      t0: 0,
      t1: 10,
      text: "hi",
      final: true,
    });
    await tick();
    const target = { projectId: PROJECT_ID, sessionId: "session-1" };
    const file = liveTranscriptPath(root, "session-1");
    await expect(readFile(file, "utf8")).resolves.toContain("hi");
    const status = await service.deleteTranscript(target);
    expect(helper.commands.at(-1)).toEqual({ type: "stop" });
    expect(status).toMatchObject({ state: "idle" });
    await expect(readFile(file, "utf8")).rejects.toThrow();
    await expect(
      readFile(liveSpeakersPath(root, "session-1"), "utf8"),
    ).rejects.toThrow();
    expect((await service.transcript(target)).segments).toEqual([]);
    expect(events.at(-1)).toEqual({ kind: "deleted", sessionId: "session-1" });
  });

  it("deletes another session's transcript without stopping the capture", async () => {
    await startListening();
    const status = await service.deleteTranscript({
      projectId: PROJECT_ID,
      sessionId: "session-2",
    });
    expect(status).toMatchObject({
      state: "listening",
      sessionId: "session-1",
    });
    expect(helper.commands.some(({ type }) => type === "stop")).toBe(false);
  });

  describe("translation", () => {
    const target = { projectId: PROJECT_ID, sessionId: "session-1" };
    let requests: LiveTranslationRequest[];
    let reply: (
      request: LiveTranslationRequest,
    ) => Promise<LiveTranslationResult>;

    beforeEach(() => {
      requests = [];
      reply = (request) =>
        Promise.resolve({
          translations: request.segments.map((text) => `fr:${text}`),
        });
      service.dispose();
      service = new LiveContextService({
        unavailableReason: () => null,
        spawnHelper: () => {
          helper = new FakeHelper();
          return helper;
        },
        projectRoot: () => root,
        emit: (event) => events.push(event),
        volatileIntervalMs: 1,
        stopTimeoutMs: 50,
        translate: (request) => {
          requests.push(request);
          return reply(request);
        },
        translationTiming: { settleMs: 5, maxWaitMs: 20, minIntervalMs: 0 },
      });
    });

    async function listen(translation?: string): Promise<void> {
      await service.start({
        ...target,
        sources: ["mic"],
        locale: "en-US",
        ...(translation ? { translation } : {}),
      });
      helper.write({
        type: "status",
        state: "listening",
        startedAt: 1_000_000,
        sources: ["mic"],
        locale: "en-US",
      });
      await tick();
    }

    function say(id: string, text: string, final = true): void {
      helper.write({
        type: "segment",
        id,
        source: "mic",
        t0: 0,
        t1: 10,
        text,
        final,
      });
    }

    const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

    it("translates final segments only, in a batch, and keeps them", async () => {
      await listen("fr-FR");
      expect(service.status().translation).toEqual({ language: "fr-FR" });
      say("mic-0", "Hello every", false);
      say("mic-0", "Hello everyone.");
      say("mic-1", "Let's start", false);
      say("mic-1", "Let's start.");
      say("mic-2", "Still talk", false);
      await tick();
      await settle();

      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({
        language: "fr-FR",
        sourceLanguage: "en-US",
        segments: ["Hello everyone.", "Let's start."],
      });
      const ids = events.flatMap((event) =>
        event.kind === "text" ? event.finals.map(({ id }) => id) : [],
      );
      expect(
        events.filter((event) => event.kind === "translation").at(-1),
      ).toEqual({
        kind: "translation",
        sessionId: "session-1",
        language: "fr-FR",
        translations: {},
        pending: [],
      });
      const saved = await service.transcript(target);
      expect(saved.translations).toEqual({
        "fr-FR": {
          [ids[0]]: "fr:Hello everyone.",
          [ids[1]]: "fr:Let's start.",
        },
      });
      const file = await readFile(
        liveTranslationsPath(root, "session-1"),
        "utf8",
      );
      expect(
        file
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line)),
      ).toEqual([
        {
          v: 1,
          id: ids[0],
          lang: "fr-FR",
          hash: textHash("Hello everyone."),
          text: "fr:Hello everyone.",
        },
        {
          v: 1,
          id: ids[1],
          lang: "fr-FR",
          hash: textHash("Let's start."),
          text: "fr:Let's start.",
        },
      ]);
    });

    it("does not translate again when speakers change", async () => {
      await listen("fr-FR");
      say("mic-0", "Hello everyone.");
      await tick();
      await settle();
      await service.mergeSpeakers({ ...target, from: "mic-2", into: "mic-1" });
      await service.renameSpeaker({ ...target, speaker: "mic-1", name: "Ana" });
      await settle();
      expect(requests).toHaveLength(1);
    });

    it("never translates into the language spoken", async () => {
      await listen("en-US");
      say("mic-0", "Hello everyone.");
      await tick();
      await settle();
      expect(requests).toHaveLength(0);
      expect(service.status().translation).toBeUndefined();
    });

    it("stops on Stop: a late reply is not kept", async () => {
      let resolve: (result: LiveTranslationResult) => void = () => undefined;
      reply = () => new Promise((done) => (resolve = done));
      await listen("fr-FR");
      say("mic-0", "Hello everyone.");
      await tick();
      await settle();
      expect(requests).toHaveLength(1);
      await service.stop();
      resolve({ translations: ["fr:Hello everyone."] });
      await settle();
      expect((await service.transcript(target)).translations).toBeUndefined();
      expect(service.status().translation).toBeUndefined();
    });

    it("turns on mid-capture, catching up on recent segments, and off again", async () => {
      await listen();
      say("mic-0", "Hello everyone.");
      say("mic-1", "Let's start.");
      await tick();
      await settle();
      expect(requests).toHaveLength(0);

      service.setTranslation({ ...target, language: "de-DE" });
      expect(service.status().translation).toEqual({ language: "de-DE" });
      await settle();
      expect(requests[0]?.segments).toEqual([
        "Hello everyone.",
        "Let's start.",
      ]);

      service.setTranslation({ ...target, language: null });
      expect(service.status().translation).toBeUndefined();
      say("mic-2", "Next item.");
      await tick();
      await settle();
      expect(requests).toHaveLength(1);
      // Another conversation's request changes nothing here.
      service.setTranslation({
        sessionId: "session-2",
        projectId: PROJECT_ID,
        language: "de-DE",
      });
      expect(service.status().translation).toBeUndefined();
    });

    it("reports a missing model and keeps transcribing", async () => {
      reply = () => Promise.resolve({ error: "no_model" });
      await listen("fr-FR");
      say("mic-0", "Hello everyone.");
      await tick();
      await settle();
      expect(service.status()).toMatchObject({
        state: "listening",
        translation: { language: "fr-FR", error: "no_model" },
      });
      say("mic-1", "Let's start.");
      await tick();
      expect((await service.transcript(target)).segments).toHaveLength(2);
    });

    it("deletes the translations with the transcript", async () => {
      await listen("fr-FR");
      say("mic-0", "Hello everyone.");
      await tick();
      await settle();
      const file = liveTranslationsPath(root, "session-1");
      await expect(readFile(file, "utf8")).resolves.toContain("fr:");
      await service.deleteTranscript(target);
      await expect(readFile(file, "utf8")).rejects.toThrow();
    });

    it("shows only translations that match their segment's text", () => {
      const segments = [
        {
          id: "a",
          source: "mic" as const,
          start: 0,
          end: 1,
          text: "One",
          final: true,
        },
        {
          id: "b",
          source: "mic" as const,
          start: 1,
          end: 2,
          text: "Two",
          final: true,
        },
      ];
      const record = (id: string, text: string, translation: string) =>
        JSON.stringify({
          v: 1,
          id,
          lang: "fr-FR",
          hash: textHash(text),
          text: translation,
        });
      expect(
        readTranslations(
          [
            record("a", "One", "Un"),
            record("b", "Too", "Trop"),
            "{broken",
            record("a", "One", "Un !"),
          ].join("\n"),
          segments,
        ),
      ).toEqual({ "fr-FR": { a: "Un !" } });
    });
  });

  it("marks what the microphone heard from the loudspeaker, also later", async () => {
    await startListening();
    helper.write({
      type: "segment",
      id: "mic-0",
      source: "mic",
      t0: 0,
      t1: 3_000,
      text: "so the budget is fine for this year",
      final: true,
    });
    helper.write({
      type: "segment",
      id: "mic-1",
      source: "mic",
      t0: 4_000,
      t1: 6_000,
      text: "I do not agree with that at all",
      final: true,
    });
    await tick();
    expect(events.some(({ kind }) => kind === "echo")).toBe(false);
    // The same words of the other source come after it.
    helper.write({
      type: "segment",
      id: "system-0",
      source: "system",
      t0: 100,
      t1: 3_100,
      text: "So the budget is fine for this year.",
      final: true,
    });
    await tick();
    const target = { projectId: PROJECT_ID, sessionId: "session-1" };
    const echoed = async () =>
      (await service.transcript(target)).segments.map(({ echo }) => echo);
    expect(await echoed()).toEqual([true, undefined, undefined]);
    // By its sound, whatever was understood.
    helper.write({ type: "echo", source: "mic", t0: 4_000, t1: 6_000 });
    await tick();
    expect(await echoed()).toEqual([true, true, undefined]);
    expect(events.filter(({ kind }) => kind === "echo")).toHaveLength(2);
  });

  describe("with Octavo", () => {
    const target = { projectId: PROJECT_ID, sessionId: "session-1" };
    let isSignedIn: boolean;
    let connections: {
      handlers: TranscriptionHandlers;
      bytes: number;
      isFinished: boolean;
    }[];

    beforeEach(() => {
      isSignedIn = true;
      connections = [];
      service.dispose();
      service = new LiveContextService({
        unavailableReason: () => null,
        spawnHelper: () => {
          helper = new FakeHelper();
          return helper;
        },
        projectRoot: () => root,
        emit: (event) => events.push(event),
        volatileIntervalMs: 1,
        stopTimeoutMs: 50,
        octavo: () =>
          isSignedIn
            ? (handlers) => {
                const connection = { handlers, bytes: 0, isFinished: false };
                connections.push(connection);
                return {
                  send: (data) => {
                    if (typeof data === "string") connection.isFinished = true;
                    else connection.bytes += data.byteLength;
                  },
                  close: () => handlers.closed(),
                };
              }
            : undefined,
      });
    });

    async function listen(
      sources: ("mic" | "system")[] = ["mic", "system"],
    ): Promise<void> {
      await service.start({
        ...target,
        sources,
        locale: "zh-CN",
        engine: "octavo",
      });
      helper.write({
        type: "status",
        state: "listening",
        startedAt: Date.now(),
        sources,
        locale: "zh-CN",
      });
      await tick();
    }

    function hear(source: "mic" | "system", t: number, ms = 100): void {
      const pcm = Buffer.alloc(ms * 32, Buffer.from([0, 16]));
      helper.write({ type: "audio", source, t, pcm: pcm.toString("base64") });
    }

    function final(
      index: number,
      segment: number,
      speaker: string,
      text: string,
      start: number,
      end: number,
    ): void {
      connections[index].handlers.event({
        type: "final",
        segment,
        turns: [{ speaker, text, start, end, words: [[text, start, end]] }],
      });
    }

    async function ready(): Promise<void> {
      hear("mic", 0, 3_000);
      hear("system", 0, 3_000);
      await tick();
      for (const { handlers } of connections) {
        handlers.opened();
        handlers.event({ type: "ready" });
      }
    }

    it("sends each source on its own connection and numbers its speakers", async () => {
      await listen();
      expect(helper.commands[0]).toEqual({
        type: "start",
        sources: ["mic", "system"],
        locale: "zh-CN",
        audio: true,
        echo: true,
      });
      expect(service.status()).toMatchObject({
        state: "listening",
        engine: "octavo",
      });
      hear("mic", 0, 3_000);
      hear("system", 0, 3_000);
      await tick();
      expect(connections).toHaveLength(2);
      expect(service.status().connecting).toBe(true);
      await ready();
      expect(service.status().connecting).toBeUndefined();
      expect(connections.map(({ bytes }) => bytes)).toEqual([96_000, 96_000]);

      connections[0].handlers.event({
        type: "draft",
        segment: 0,
        turns: [{ speaker: "s1", text: "Hel", start: 0, end: 500 }],
      });
      final(1, 0, "s1", "Good morning.", 0, 1_000);
      const agent = await service.agentSource(target);
      expect(agent.drafts?.map(({ text }) => text)).toEqual(["Hel"]);
      expect(agent.transcript.segments).toMatchObject([
        { text: "Good morning.", turns: [{ offset: 0, speaker: "system-1" }] },
      ]);
      final(0, 0, "s1", "Hello.", 0, 800);
      final(0, 1, "s2", "Hi there.", 1_000, 2_000);
      const saved = await service.transcript(target);
      expect(
        saved.segments.map(({ source, text, turns }) => [
          source,
          text,
          turns?.[0]?.speaker,
        ]),
      ).toEqual([
        ["system", "Good morning.", "system-1"],
        ["mic", "Hello.", "mic-1"],
        ["mic", "Hi there.", "mic-2"],
      ]);
      expect((await service.agentSource(target)).drafts).toEqual([]);

      // Two that were one person, saved without rewriting anything.
      connections[0].handlers.event({
        type: "speakers_merged",
        from: "s2",
        into: "s1",
      });
      await tick();
      expect((await service.transcript(target)).speakers).toMatchObject({
        aliases: { "mic-2": "mic-1" },
      });
    });

    it("pauses, goes on, and waits for the last words at Stop", async () => {
      await listen(["mic"]);
      hear("mic", 0, 2_000);
      await tick();
      connections[0].handlers.opened();
      connections[0].handlers.event({ type: "ready" });
      await service.pause();
      helper.write({ type: "status", state: "paused" });
      await tick();
      expect(connections[0].isFinished).toBe(true);
      final(0, 0, "s1", "Before the pause.", 0, 1_900);
      connections[0].handlers.event({ type: "ended", reason: "finished" });
      connections[0].handlers.closed();

      await service.resume();
      helper.write({
        type: "status",
        state: "listening",
        startedAt: service.status().startedAt,
        sources: ["mic"],
      });
      await tick();
      hear("mic", 9_000, 1_000);
      await tick();
      expect(connections).toHaveLength(2);
      connections[1].handlers.opened();
      connections[1].handlers.event({ type: "ready" });

      const stopped = service.stop();
      await vi.waitFor(() => expect(connections[1].isFinished).toBe(true));
      expect(service.status().state).toBe("stopping");
      final(1, 0, "s1", "After it.", 2_100, 2_900);
      connections[1].handlers.event({ type: "ended", reason: "finished" });
      connections[1].handlers.closed();
      expect(await stopped).toMatchObject({ state: "idle" });
      const { segments } = await service.transcript(target);
      expect(segments.map(({ text }) => text)).toEqual([
        "Before the pause.",
        "After it.",
      ]);
    });

    it("lets the Mac transcribe both sources when the usage is used up", async () => {
      await listen();
      await ready();
      const resetsAt = new Date(Date.now() + 3_600_000).toISOString();
      for (const { handlers } of connections) {
        handlers.event({
          type: "error",
          error: {
            code: "usage_limit_reached",
            message: "",
            type: "",
            resetsAt,
          },
        });
        handlers.closed();
      }
      await tick();
      expect(service.status()).toMatchObject({
        state: "listening",
        engine: "octavo",
        fallback: { reason: "usage_limit", resetsAt },
      });
      expect(
        helper.commands.filter(({ type }) => type === "transcribe"),
      ).toEqual([
        { type: "transcribe", source: "mic", locale: "zh-CN", from: 0 },
        { type: "transcribe", source: "system", locale: "zh-CN", from: 0 },
      ]);
      // Getting the Mac's model does not look like starting anew.
      helper.write({ type: "status", state: "downloading", progress: 0.5 });
      helper.write({
        type: "segment",
        id: "mic-local2-0",
        source: "mic",
        t0: 0,
        t1: 900,
        text: "你好",
        final: true,
      });
      await tick();
      expect(service.status().state).toBe("listening");
      const { segments } = await service.transcript(target);
      expect(segments).toMatchObject([{ source: "mic", text: "你好" }]);
      expect(segments[0].turns).toBeUndefined();
    });

    it("transcribes on the Mac when nobody is signed in", async () => {
      isSignedIn = false;
      await listen(["mic"]);
      expect(helper.commands[0]).toEqual({
        type: "start",
        sources: ["mic"],
        locale: "zh-CN",
      });
      expect(service.status()).toMatchObject({ engine: "device" });
      expect(connections).toHaveLength(0);
    });
  });

  describe("speakers", () => {
    const target = { projectId: PROJECT_ID, sessionId: "session-1" };

    it("renames and merges speakers by appending records", async () => {
      await startListening();
      await service.renameSpeaker({
        ...target,
        speaker: "system-1",
        name: "Alice",
      });
      const merged = await service.mergeSpeakers({
        ...target,
        from: "system-2",
        into: "system-1",
      });
      expect(merged).toEqual({
        names: { "system-1": "Alice" },
        merges: { "system-2": "system-1" },
      });
      expect(events.filter((event) => event.kind === "speakers")).toHaveLength(
        2,
      );
      expect((await service.transcript(target)).speakers).toEqual(merged);
    });

    it("keeps a trimmed, capped name past Stop, and clears it back", async () => {
      await startListening();
      await service.renameSpeaker({
        ...target,
        speaker: "system-1",
        name: `  ${"名".repeat(60)}  `,
      });
      await service.stop();
      const saved = (await service.transcript(target)).speakers;
      expect(saved.names["system-1"]).toBe(
        "名".repeat(LIVE_CONTEXT_SPEAKER_NAME_MAX),
      );
      const cleared = await service.renameSpeaker({
        ...target,
        speaker: "system-1",
        name: "   ",
      });
      expect(cleared.names).toEqual({});
      expect((await service.transcript(target)).speakers.names).toEqual({});
    });
  });

  it("reads old transcripts and ignores records it does not know", () => {
    const transcript = readTranscript(
      [
        JSON.stringify({
          v: 1,
          id: "a",
          source: "mic",
          start: 1,
          end: 2,
          text: "hi",
        }),
        "not json",
        JSON.stringify({ v: 1, type: "turns", id: "missing", turns: [] }),
        JSON.stringify({
          v: 1,
          type: "turns",
          id: "a",
          turns: [
            { offset: 0, speaker: "mic-2" },
            { offset: 1, speaker: "bad" },
          ],
        }),
        JSON.stringify({
          v: 1,
          type: "speaker-name",
          speaker: "mic-2",
          name: "Kim",
        }),
        JSON.stringify({
          v: 1,
          type: "speaker-alias",
          from: "mic-3",
          into: "mic-2",
        }),
        JSON.stringify({ v: 1, type: "future-thing" }),
      ].join("\n"),
    );
    expect(transcript.segments).toEqual([
      {
        id: "a",
        source: "mic",
        start: 1,
        end: 2,
        text: "hi",
        final: true,
        turns: [{ offset: 0, speaker: "mic-2" }],
      },
    ]);
    expect(transcript.speakers.names).toEqual({ "mic-2": "Kim" });
    expect(transcript.speakers.aliases).toEqual({ "mic-3": "mic-2" });
  });

  it("reads unknown, provisional, overlapping and echo labels", () => {
    const { segments } = readTranscript(
      [
        JSON.stringify({
          v: 1,
          id: "a",
          source: "mic",
          start: 1,
          end: 2,
          text: "嗯，对对对",
        }),
        JSON.stringify({
          v: 1,
          type: "turns",
          id: "a",
          echo: true,
          turns: [
            { offset: 0, provisional: true },
            { offset: 2, speaker: "mic-1", overlap: "mic-2" },
          ],
        }),
      ].join("\n"),
    );
    expect(segments[0]).toMatchObject({
      echo: true,
      turns: [
        { offset: 0, provisional: true },
        { offset: 2, speaker: "mic-1", overlap: "mic-2" },
      ],
    });
  });
});
