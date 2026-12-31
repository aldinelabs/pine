import { appendFile, copyFile, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import {
  LIVE_CONTEXT_LOCALES,
  LIVE_CONTEXT_SOURCES,
  type LiveContextEngine,
  type LiveContextError,
  type LiveContextEvent,
  type LiveContextLevels,
  type LiveContextMergeSpeakersRequest,
  type LiveContextRenameSpeakerRequest,
  type LiveContextSegment,
  type LiveContextSource,
  type LiveContextSpeakers,
  type LiveContextStartRequest,
  type LiveContextStatus,
  type LiveContextTarget,
  type LiveContextTranscript,
  type LiveContextTranslationError,
  type LiveContextTranslationRequest,
  type LiveContextTranslations,
  type LiveContextUnavailableReason,
  sameWrittenLanguage,
} from "../shared/liveContext";
import type {
  LiveTranslationRequest,
  LiveTranslationResult,
} from "../shared/liveTranslation";
import {
  aliasSpeaker,
  emptySpeakers,
  isSpeakerKey,
  mergeSpeakers,
  parseSpeakerKey,
  parseTurns,
  renameSpeaker,
  speakerKey,
} from "../shared/liveContextSpeakers";
import type {
  LiveContextAgentSource,
  LiveContextCaptureSettings,
} from "../shared/liveContextAgent";
import { isEchoOf } from "./liveContextEcho";
import type { OpenTranscription } from "./liveContextSocket";
import {
  LiveContextStream,
  type Span,
  type StreamState,
} from "./liveContextStream";
import {
  LiveTranslator,
  type LiveTranslatedSegment,
  type LiveTranslatorTiming,
} from "./liveContextTranslation";

/** The helper process, as much of a ChildProcess as the service uses. */
export interface LiveContextHelperProcess {
  stdin: Writable;
  stdout: Readable;
  stderr: Readable;
  once(event: "exit", listener: (code: number | null) => void): unknown;
  kill(): boolean;
}

export interface LiveContextServiceOptions {
  /** Null when Live Context can run here. */
  unavailableReason(): LiveContextUnavailableReason | null;
  spawnHelper(): LiveContextHelperProcess;
  /** The project's folder in Pine's data directory. */
  projectRoot(projectId: string): string;
  emit(event: LiveContextEvent): void;
  now?(): number;
  /** How often a source's volatile text may reach the renderer. */
  volatileIntervalMs?: number;
  /** How long `stop` waits for the helper to flush before killing it. */
  stopTimeoutMs?: number;
  /** Octavo's live transcription; undefined while nobody is signed in. */
  octavo?(): OpenTranscription | undefined;
  /** Translation with the live translation model; without it, none. */
  translate?(request: LiveTranslationRequest): Promise<LiveTranslationResult>;
  translationTiming?: Partial<LiveTranslatorTiming>;
}

/** Turning translation on also translates this many recent segments. */
export const LIVE_TRANSLATION_BACKFILL = 20;

const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const TRANSCRIPT_VERSION = 1;
/** Both sides of an echo are final within this. */
const ECHO_KEPT_MS = 90_000;

/**
 * The session's transcript: final segments only, text only (never audio),
 * beside its side chats in the project's data folder and deleted with it.
 */
export function liveTranscriptPath(
  projectRoot: string,
  sessionId: string,
): string {
  if (!SESSION_ID.test(sessionId)) throw new Error("Invalid session id.");
  return path.join(projectRoot, "live-context", `${sessionId}.jsonl`);
}

/**
 * Voice measurements that earlier versions kept beside the transcript.
 * Nothing reads them any more; they go with the session.
 */
export function liveSpeakersPath(
  projectRoot: string,
  sessionId: string,
): string {
  if (!SESSION_ID.test(sessionId)) throw new Error("Invalid session id.");
  return path.join(projectRoot, "live-context", `${sessionId}.speakers.jsonl`);
}

/**
 * Translations of the session's final segments, one record per segment and
 * language with a hash of the text it translates, so a changed text is
 * never shown with an old translation. Deleted with the session.
 */
export function liveTranslationsPath(
  projectRoot: string,
  sessionId: string,
): string {
  if (!SESSION_ID.test(sessionId)) throw new Error("Invalid session id.");
  return path.join(
    projectRoot,
    "live-context",
    `${sessionId}.translations.jsonl`,
  );
}

export async function deleteLiveTranscript(
  projectRoot: string,
  sessionId: string,
): Promise<void> {
  await rm(liveTranscriptPath(projectRoot, sessionId), { force: true });
  await rm(liveSpeakersPath(projectRoot, sessionId), { force: true });
  await rm(liveTranslationsPath(projectRoot, sessionId), { force: true });
}

/** Gives a copy of a session what was heard in the original. */
export async function copyLiveTranscript(
  projectRoot: string,
  sessionId: string,
  copyId: string,
): Promise<void> {
  for (const pathOf of [
    liveTranscriptPath,
    liveSpeakersPath,
    liveTranslationsPath,
  ])
    await copyFile(
      pathOf(projectRoot, sessionId),
      pathOf(projectRoot, copyId),
    ).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
}

/** A short hash of a segment's text (FNV-1a, 32 bits, hex). */
export function textHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * The translations file's records that still match their segment's text,
 * by language and segment id; a later record for the same segment and
 * language wins. Damaged lines are skipped.
 */
export function readTranslations(
  text: string,
  segments: readonly LiveContextSegment[],
): LiveContextTranslations {
  const hashes = new Map(
    segments.map((segment) => [segment.id, textHash(segment.text.trim())]),
  );
  const result: Record<string, Record<string, string>> = {};
  for (const line of text.split("\n")) {
    if (!line) continue;
    let value: Record<string, unknown>;
    try {
      value = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (
      typeof value.id !== "string" ||
      typeof value.lang !== "string" ||
      typeof value.hash !== "string" ||
      typeof value.text !== "string" ||
      hashes.get(value.id) !== value.hash
    )
      continue;
    (result[value.lang] ??= {})[value.id] = value.text;
  }
  return result;
}

function isSource(value: unknown): value is LiveContextSource {
  return LIVE_CONTEXT_SOURCES.some((source) => source === value);
}

function isLiveContextLocale(value: unknown): value is string {
  return LIVE_CONTEXT_LOCALES.some((locale) => locale === value);
}

/**
 * Reads the transcript's records in order. Lines without a `type` are
 * final segments; later records relabel segments (`turns`), name speakers
 * (`speaker-name`), merge them (`speaker-merge`, the user's) or alias them
 * (`speaker-alias`, Pine's: one voice found under two numbers). History is
 * never rewritten, only appended to.
 */
export function readTranscript(text: string): LiveContextTranscript {
  const segments: LiveContextSegment[] = [];
  const byId = new Map<string, LiveContextSegment>();
  let speakers = emptySpeakers();
  for (const line of text.split("\n")) {
    if (!line) continue;
    let value: Record<string, unknown>;
    try {
      value = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    switch (value.type) {
      case undefined: {
        if (
          typeof value.id !== "string" ||
          !isSource(value.source) ||
          typeof value.start !== "number" ||
          typeof value.end !== "number" ||
          typeof value.text !== "string"
        )
          continue;
        const turns = parseTurns(value.turns);
        const segment: LiveContextSegment = {
          id: value.id,
          source: value.source,
          start: value.start,
          end: value.end,
          text: value.text,
          final: true,
          ...(turns ? { turns } : {}),
          ...(value.echo === true ? { echo: true } : {}),
        };
        segments.push(segment);
        byId.set(segment.id, segment);
        continue;
      }
      case "turns": {
        const segment =
          typeof value.id === "string" ? byId.get(value.id) : undefined;
        const turns = parseTurns(value.turns);
        if (segment && turns) {
          segment.turns = turns;
          if (value.echo === true) segment.echo = true;
          else delete segment.echo;
        }
        continue;
      }
      case "echo": {
        const segment =
          typeof value.id === "string" ? byId.get(value.id) : undefined;
        if (segment) segment.echo = true;
        continue;
      }
      case "speaker-alias":
        if (isSpeakerKey(value.from) && isSpeakerKey(value.into))
          speakers = aliasSpeaker(speakers, value.from, value.into);
        continue;
      case "speaker-name":
        if (isSpeakerKey(value.speaker) && typeof value.name === "string")
          speakers = renameSpeaker(speakers, value.speaker, value.name);
        continue;
      case "speaker-merge":
        if (isSpeakerKey(value.from) && isSpeakerKey(value.into))
          speakers = mergeSpeakers(speakers, value.from, value.into);
        continue;
      default:
        continue;
    }
  }
  return { segments, speakers };
}

interface Capture {
  target: LiveContextTarget;
  /** Prefix that keeps segment ids unique across captures of a session. */
  id: string;
  helper: LiveContextHelperProcess;
  exited: Promise<void>;
  /** The helper exited and Octavo's last words are in. */
  ended: Promise<void>;
  file: string;
  /** Octavo's transcription of each source; empty when the Mac does it. */
  streams: Map<LiveContextSource, LiveContextStream>;
  states: Map<LiveContextSource, StreamState>;
  /** The highest number a speaker of each source has so far. */
  speakerCount: Map<LiveContextSource, number>;
  /** Where the microphone heard the loudspeaker, on the capture's timeline. */
  echoes: Span[];
  /** The last minute or so of final text, to find echoes in. */
  recent: LiveContextSegment[];
  translationsFile: string;
  /** Translating final segments, when the user turned it on. */
  translator?: LiveTranslator;
}

/**
 * Runs the one Live Context capture app-wide: spawns the helper, relays its
 * segments to the renderer, and appends final ones to the session's
 * transcript. Each capture is its own helper process, which exits when
 * stdin closes, so it never outlives Pine.
 */
export class LiveContextService {
  private capture: Capture | undefined;
  private current: LiveContextStatus;
  private writes: Promise<void> = Promise.resolve();
  /** Text that may still change, by who heard it. */
  private readonly drafts = new Map<
    LiveContextSource,
    { octavo: LiveContextSegment[]; device: LiveContextSegment[] }
  >();
  private readonly changedDrafts = new Set<LiveContextSource>();
  private draftTimer: ReturnType<typeof setTimeout> | undefined;
  /** The last capture's settings, which an agent-started one defaults to. */
  private lastSettings: Partial<LiveContextCaptureSettings> = {};

  constructor(private readonly options: LiveContextServiceOptions) {
    this.current = this.idleStatus();
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  private idleStatus(lastError?: LiveContextError): LiveContextStatus {
    const reason = this.options.unavailableReason();
    return {
      available: reason === null,
      ...(reason ? { unavailableReason: reason } : {}),
      state: "idle",
      sources: [],
      ...(lastError ? { lastError } : {}),
    };
  }

  /** What the last capture in this run of Pine listened with, if any. */
  lastCaptureSettings(): Partial<LiveContextCaptureSettings> {
    return { ...this.lastSettings };
  }

  status(): LiveContextStatus {
    // Availability can change while idle (e.g. the flag in tests).
    if (!this.capture) this.current = this.idleStatus(this.current.lastError);
    return { ...this.current, sources: [...this.current.sources] };
  }

  private update(patch: Partial<LiveContextStatus>): void {
    this.current = { ...this.current, ...patch };
    this.options.emit({ kind: "status", status: this.status() });
  }

  async start(request: LiveContextStartRequest): Promise<LiveContextStatus> {
    const reason = this.options.unavailableReason();
    if (reason) throw new Error(`Live Context is unavailable (${reason}).`);
    if (this.capture) {
      if (
        this.capture.target.sessionId === request.sessionId &&
        this.current.state === "paused"
      )
        return this.resume();
      throw new Error("Live Context is already capturing a conversation.");
    }
    const target = {
      projectId: request.projectId,
      sessionId: request.sessionId,
    };
    const projectRoot = this.options.projectRoot(request.projectId);
    const file = liveTranscriptPath(projectRoot, request.sessionId);
    await mkdir(path.dirname(file), { recursive: true });
    const transcript = await this.readTranscriptFile(file);
    // Another start was quicker.
    if (this.capture)
      throw new Error("Live Context is already capturing a conversation.");
    const sources = [...new Set(request.sources)];
    const octavo =
      request.engine === "octavo" ? this.options.octavo?.() : undefined;
    this.lastSettings = { sources, locale: request.locale };
    this.current = {
      available: true,
      state: "preparing",
      ...target,
      sources,
      locale: request.locale,
      engine: octavo ? "octavo" : "device",
    };

    const helper = this.options.spawnHelper();
    const exited = new Promise<number | null>((resolve) => {
      helper.once("exit", resolve);
    });
    const capture: Capture = {
      target,
      id: this.now().toString(36),
      helper,
      exited: exited.then(() => undefined),
      ended: exited.then((code) => this.helperExited(helper, code)),
      file,
      streams: new Map(),
      states: new Map(),
      speakerCount: highestSpeakers(transcript.segments),
      echoes: [],
      recent: [],
      translationsFile: liveTranslationsPath(projectRoot, request.sessionId),
    };
    if (octavo)
      for (const source of sources)
        capture.streams.set(source, this.createStream(capture, source, octavo));
    this.drafts.clear();
    this.changedDrafts.clear();
    this.capture = capture;
    createInterface({ input: helper.stdout }).on("line", (line) =>
      this.handleLine(capture, line),
    );
    // Diagnostics only; keep the pipe drained.
    helper.stderr.on("data", () => undefined);
    helper.stdin.on("error", () => undefined);

    if (request.translation)
      this.startTranslation(capture, request.translation);
    this.options.emit({ kind: "status", status: this.status() });
    this.send({
      type: "start",
      sources,
      locale: request.locale,
      ...(octavo ? { audio: true } : {}),
      ...(sources.length > 1 ? { echo: true } : {}),
    });
    return this.status();
  }

  pause(): Promise<LiveContextStatus> {
    if (this.current.state === "listening") this.send({ type: "pause" });
    return Promise.resolve(this.status());
  }

  resume(): Promise<LiveContextStatus> {
    if (this.current.state === "paused") this.send({ type: "resume" });
    return Promise.resolve(this.status());
  }

  /** Stops and waits for the last words. */
  async stop(): Promise<LiveContextStatus> {
    const capture = this.capture;
    if (!capture) return this.status();
    // What is still waiting stays untranslated.
    this.stopTranslation(capture);
    if (this.current.state === "stopping") {
      await capture.ended;
      return this.status();
    }
    this.update({ state: "stopping" });
    this.send({ type: "stop" });
    capture.helper.stdin.end();
    const timeout = new Promise<"timeout">((resolve) =>
      setTimeout(() => resolve("timeout"), this.options.stopTimeoutMs ?? 5000),
    );
    if ((await Promise.race([capture.exited, timeout])) === "timeout")
      capture.helper.kill();
    await capture.ended;
    await this.writes;
    return this.status();
  }

  async transcript(target: LiveContextTarget): Promise<LiveContextTranscript> {
    await this.writes;
    const projectRoot = this.options.projectRoot(target.projectId);
    const transcript = await this.readTranscriptFile(
      liveTranscriptPath(projectRoot, target.sessionId),
    );
    const translations = await this.readTranslationsFile(
      liveTranslationsPath(projectRoot, target.sessionId),
      transcript.segments,
    );
    return Object.keys(translations).length
      ? { ...transcript, translations }
      : transcript;
  }

  private async readTranslationsFile(
    file: string,
    segments: readonly LiveContextSegment[],
  ): Promise<LiveContextTranslations> {
    try {
      return readTranslations(await readFile(file, "utf8"), segments);
    } catch {
      return {};
    }
  }

  /**
   * Starts or stops translating the capture's final segments. Only the
   * session capturing (or about to) is affected; the panel keeps the
   * choice for the next capture itself.
   */
  setTranslation(request: LiveContextTranslationRequest): LiveContextStatus {
    const capture = this.capture;
    if (capture?.target.sessionId !== request.sessionId) return this.status();
    if (capture.translator?.language === request.language) return this.status();
    this.stopTranslation(capture);
    if (request.language) this.startTranslation(capture, request.language);
    this.options.emit({ kind: "status", status: this.status() });
    return this.status();
  }

  private startTranslation(capture: Capture, language: string): void {
    const { options } = this;
    // Octavo recognizes the language, whichever is spoken.
    const sourceLanguage =
      this.current.engine === "octavo" ? undefined : this.current.locale;
    // Nothing to translate into the language already spoken.
    if (
      !options.translate ||
      (sourceLanguage && sameWrittenLanguage(sourceLanguage, language))
    )
      return;
    const sessionId = capture.target.sessionId;
    const translator: LiveTranslator = new LiveTranslator({
      language,
      ...(sourceLanguage ? { sourceLanguage } : {}),
      translate: (request) =>
        options.translate?.(request) ?? Promise.resolve({ translations: [] }),
      ...(this.options.translationTiming
        ? { timing: this.options.translationTiming }
        : {}),
      translated: (all) => {
        if (capture.translator !== translator) return;
        // Said in that language already.
        const segments = all.filter(
          ({ text, translation }) => text.trim() !== translation.trim(),
        );
        if (!segments.length) return;
        this.saveTranslations(capture, language, segments);
        this.options.emit({
          kind: "translation",
          sessionId,
          language,
          translations: Object.fromEntries(
            segments.map(({ id, translation }) => [id, translation]),
          ),
        });
      },
      pending: (ids) =>
        this.options.emit({
          kind: "translation",
          sessionId,
          language,
          translations: {},
          pending: ids,
        }),
      error: (error) => {
        if (capture.translator !== translator) return;
        this.setTranslationError(language, error);
      },
    });
    capture.translator = translator;
    this.current.translation = { language };
    void this.backfillTranslation(capture, translator);
  }

  private setTranslationError(
    language: string,
    error: LiveContextTranslationError | undefined,
  ): void {
    this.update({
      translation: { language, ...(error ? { error } : {}) },
    });
  }

  private stopTranslation(capture: Capture): void {
    const translator = capture.translator;
    if (!translator) return;
    capture.translator = undefined;
    translator.cancel();
    this.current.translation = undefined;
  }

  /**
   * Turning translation on mid-conversation translates what was just said
   * too: the latest final segments not translated yet, as one catch-up.
   */
  private async backfillTranslation(
    capture: Capture,
    translator: LiveTranslator,
  ): Promise<void> {
    await this.writes;
    if (capture.translator !== translator) return;
    const { segments } = await this.readTranscriptFile(capture.file);
    const done =
      (await this.readTranslationsFile(capture.translationsFile, segments))[
        translator.language
      ] ?? {};
    if (capture.translator !== translator) return;
    const missing = segments
      .filter((segment) => segment.text.trim() && !done[segment.id])
      .slice(-LIVE_TRANSLATION_BACKFILL);
    if (missing.length) translator.add(missing);
  }

  private saveTranslations(
    capture: Capture,
    language: string,
    segments: readonly LiveTranslatedSegment[],
  ): void {
    const text = segments
      .map(
        ({ id, text, translation }) =>
          `${JSON.stringify({
            v: TRANSCRIPT_VERSION,
            id,
            lang: language,
            hash: textHash(text),
            text: translation,
          })}\n`,
      )
      .join("");
    this.writes = this.writes
      .then(() => appendFile(capture.translationsFile, text))
      .catch((error: unknown) =>
        console.error("Failed to save Live Context translations.", error),
      );
  }

  /**
   * What the session's agent may see: the transcript, and the capture's
   * state while this session captures. Another session's capture shows
   * nothing here.
   */
  async agentSource(
    target: LiveContextTarget,
  ): Promise<LiveContextAgentSource> {
    // What is being said now is not in the file.
    const drafts =
      this.capture?.target.sessionId === target.sessionId
        ? [...this.drafts.values()].flatMap(({ octavo, device }) => [
            ...octavo,
            ...device,
          ])
        : [];
    const transcript = await this.transcript(target);
    const status = this.status();
    const here =
      status.sessionId === target.sessionId &&
      status.projectId === target.projectId &&
      status.state !== "idle";
    return {
      transcript,
      ...(here
        ? {
            capture: { state: status.state, sources: [...status.sources] },
            drafts: drafts.filter(
              ({ id }) => !transcript.segments.some((each) => each.id === id),
            ),
          }
        : {}),
      now: this.now(),
    };
  }

  /**
   * Deletes the session's transcript and speaker data. A capture into it
   * stops first, so nothing is written after the files are gone.
   */
  async deleteTranscript(
    target: LiveContextTarget,
  ): Promise<LiveContextStatus> {
    if (this.capture?.target.sessionId === target.sessionId) await this.stop();
    await this.writes;
    await deleteLiveTranscript(
      this.options.projectRoot(target.projectId),
      target.sessionId,
    );
    this.options.emit({ kind: "deleted", sessionId: target.sessionId });
    return this.status();
  }

  private async readTranscriptFile(
    file: string,
  ): Promise<LiveContextTranscript> {
    try {
      return readTranscript(await readFile(file, "utf8"));
    } catch {
      return { segments: [], speakers: emptySpeakers() };
    }
  }

  async renameSpeaker(
    request: LiveContextRenameSpeakerRequest,
  ): Promise<LiveContextSpeakers> {
    return this.changeSpeakers(
      request,
      { type: "speaker-name", speaker: request.speaker, name: request.name },
      (speakers) => renameSpeaker(speakers, request.speaker, request.name),
    );
  }

  async mergeSpeakers(
    request: LiveContextMergeSpeakersRequest,
  ): Promise<LiveContextSpeakers> {
    return this.changeSpeakers(
      request,
      { type: "speaker-merge", from: request.from, into: request.into },
      (speakers) => mergeSpeakers(speakers, request.from, request.into),
    );
  }

  /** Appends the change to the transcript and tells every window. */
  private async changeSpeakers(
    target: LiveContextTarget,
    record: Record<string, unknown>,
    apply: (speakers: LiveContextSpeakers) => LiveContextSpeakers,
  ): Promise<LiveContextSpeakers> {
    const file = liveTranscriptPath(
      this.options.projectRoot(target.projectId),
      target.sessionId,
    );
    let result: LiveContextSpeakers = emptySpeakers();
    const change = this.writes.then(async () => {
      const { speakers } = await this.readTranscriptFile(file);
      result = apply(speakers);
      await mkdir(path.dirname(file), { recursive: true });
      await appendFile(
        file,
        `${JSON.stringify({ v: TRANSCRIPT_VERSION, ...record })}\n`,
      );
    });
    this.writes = change.catch(() => undefined);
    await change;
    this.options.emit({
      kind: "speakers",
      sessionId: target.sessionId,
      speakers: result,
    });
    return result;
  }

  /** Octavo's transcription of one source, for as long as the capture. */
  private createStream(
    capture: Capture,
    source: LiveContextSource,
    open: OpenTranscription,
  ): LiveContextStream {
    const isCurrent = () => this.capture === capture;
    return new LiveContextStream({
      source,
      idPrefix: `${capture.id}-${source}`,
      open,
      now: () => this.now() - (this.current.startedAt ?? this.now()),
      startedAt: () => this.current.startedAt ?? this.now(),
      newSpeaker: () => {
        const number = (capture.speakerCount.get(source) ?? 0) + 1;
        capture.speakerCount.set(source, number);
        return speakerKey(source, number);
      },
      ...(source === "mic" ? { echoes: () => capture.echoes } : {}),
      text: (finals, drafts) => {
        if (isCurrent())
          this.handleText(capture, source, "octavo", finals, drafts);
      },
      sameSpeaker: (from, into) => {
        void this.changeSpeakers(
          capture.target,
          { type: "speaker-alias", from, into },
          (speakers) => aliasSpeaker(speakers, from, into),
        ).catch((error: unknown) =>
          console.error("Failed to save a Live Context speaker alias.", error),
        );
      },
      state: (state) => {
        capture.states.set(source, state);
        if (!isCurrent()) return;
        const states = [...capture.states.values()];
        this.update({
          connecting: states.includes("connecting") || undefined,
          ...(states.includes("local") ? {} : { fallback: undefined }),
        });
      },
      localNeeded: (from, reason, resetsAt) => {
        if (!isCurrent()) return;
        this.update({
          fallback: { reason, ...(resetsAt ? { resetsAt } : {}) },
        });
        // Another reason, but it transcribes already.
        if (capture.states.get(source) === "local") return;
        this.send({
          type: "transcribe",
          source,
          locale: this.current.locale,
          from: Math.round(from),
        });
      },
      localEnded: () => {
        if (isCurrent()) this.send({ type: "transcribe", source, stop: true });
      },
    });
  }

  /** Quitting: no flush, the helper must not outlive Pine. */
  dispose(): void {
    const capture = this.capture;
    if (!capture) return;
    capture.translator?.cancel();
    for (const stream of capture.streams.values()) stream.dispose();
    capture.helper.stdin.end();
    capture.helper.kill();
  }

  private send(command: Record<string, unknown>): void {
    const helper = this.capture?.helper;
    if (!helper || helper.stdin.writableEnded) return;
    helper.stdin.write(`${JSON.stringify(command)}\n`);
  }

  private async helperExited(
    helper: LiveContextHelperProcess,
    code: number | null,
  ): Promise<void> {
    const capture = this.capture;
    if (capture?.helper !== helper) return;
    const unexpected = this.current.state !== "stopping" && code !== 0;
    this.stopTranslation(capture);
    if (capture.streams.size) {
      if (this.current.state !== "stopping") this.update({ state: "stopping" });
      await Promise.all(
        [...capture.streams.values()].map((stream) => stream.stop()),
      );
    }
    this.flushDrafts();
    this.capture = undefined;
    this.drafts.clear();
    this.current = this.idleStatus(
      unexpected
        ? {
            code: "helper_exited",
            message: `The transcription helper stopped (${code ?? "signal"}).`,
          }
        : this.current.lastError,
    );
    this.options.emit({ kind: "status", status: this.status() });
  }

  private handleLine(capture: Capture, line: string): void {
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    if (this.capture !== capture) return;
    switch (event.type) {
      case "status":
        this.handleStatus(capture, event);
        return;
      case "error":
        this.update({
          lastError: {
            code: typeof event.code === "string" ? event.code : "error",
            message: typeof event.message === "string" ? event.message : "",
            ...(isSource(event.source) ? { source: event.source } : {}),
          },
        });
        return;
      case "segment":
        this.handleSegment(capture, event);
        return;
      case "audio":
        if (
          isSource(event.source) &&
          typeof event.t === "number" &&
          typeof event.pcm === "string"
        )
          capture.streams
            .get(event.source)
            ?.push(event.t, Buffer.from(event.pcm, "base64"));
        return;
      case "echo":
        if (typeof event.t0 === "number" && typeof event.t1 === "number") {
          const oldest = event.t1 - ECHO_KEPT_MS;
          capture.echoes = [
            ...capture.echoes.filter(({ end }) => end > oldest),
            { start: event.t0, end: event.t1 },
          ];
          this.findEchoes(capture);
        }
        return;
      case "level": {
        // Only for the waveform: broadcast as it comes, never saved.
        if (this.current.state !== "listening") return;
        const levels = parseLevels(event.levels);
        if (levels) this.options.emit({ kind: "levels", levels });
        return;
      }
      case "language":
        // The helper judged a long stretch of speech to be in another of
        // the languages Pine captures.
        if (
          this.current.engine !== "octavo" &&
          isLiveContextLocale(event.locale) &&
          event.locale !== this.current.locale &&
          !this.current.suggestedLocale
        )
          this.update({ suggestedLocale: event.locale });
        return;
      default:
        return;
    }
  }

  private append(capture: Capture, record: Record<string, unknown>): void {
    this.writes = this.writes
      .then(() =>
        appendFile(
          capture.file,
          `${JSON.stringify({ v: TRANSCRIPT_VERSION, ...record })}\n`,
        ),
      )
      .catch((error: unknown) =>
        console.error("Failed to save Live Context transcript.", error),
      );
  }

  private handleStatus(capture: Capture, event: Record<string, unknown>): void {
    switch (event.state) {
      case "preparing":
        this.update({ state: "preparing" });
        return;
      case "downloading":
        // The Mac gets ready to transcribe for Octavo; it listens already.
        if (this.current.state === "listening") return;
        this.update({
          state: "downloading",
          download: "speech",
          downloadProgress:
            typeof event.progress === "number" ? event.progress : 0,
        });
        return;
      case "listening": {
        const sources = Array.isArray(event.sources)
          ? event.sources.filter(isSource)
          : this.current.sources;
        this.update({
          state: "listening",
          downloadProgress: undefined,
          download: undefined,
          sources,
          ...(typeof event.startedAt === "number"
            ? { startedAt: event.startedAt }
            : {}),
          ...(typeof event.locale === "string" ? { locale: event.locale } : {}),
        });
        for (const [source, stream] of capture.streams)
          if (sources.includes(source)) stream.start();
        return;
      }
      case "paused":
        for (const stream of capture.streams.values()) stream.pause();
        this.flushDrafts();
        this.update({ state: "paused" });
        return;
      case "silent":
        this.update({ systemSilent: true });
        return;
      default:
        // "stopped" is followed by the helper's exit.
        return;
    }
  }

  private handleSegment(
    capture: Capture,
    event: Record<string, unknown>,
  ): void {
    const startedAt = this.current.startedAt;
    if (
      startedAt === undefined ||
      typeof event.id !== "string" ||
      !isSource(event.source) ||
      typeof event.text !== "string"
    )
      return;
    const t0 = typeof event.t0 === "number" ? event.t0 : 0;
    const t1 = typeof event.t1 === "number" ? event.t1 : t0;
    const segment: LiveContextSegment = {
      id: `${capture.id}-${event.id}`,
      source: event.source,
      start: startedAt + t0,
      end: startedAt + t1,
      text: event.text,
      final: event.final === true,
    };
    if (!segment.final) {
      const drafts = this.drafts.get(segment.source);
      this.handleText(
        capture,
        segment.source,
        "device",
        [],
        [
          ...(drafts?.device ?? []).filter(({ id }) => id !== segment.id),
          segment,
        ],
      );
      return;
    }
    this.handleText(
      capture,
      segment.source,
      "device",
      [segment],
      (this.drafts.get(segment.source)?.device ?? []).filter(
        ({ id }) => id !== segment.id,
      ),
    );
  }

  /** New final text of a source, and all of it that may still change. */
  private handleText(
    capture: Capture,
    source: LiveContextSource,
    engine: LiveContextEngine,
    finals: readonly LiveContextSegment[],
    drafts: LiveContextSegment[],
  ): void {
    const current = this.drafts.get(source) ?? { octavo: [], device: [] };
    if (!finals.length && !drafts.length && !current[engine].length) return;
    this.drafts.set(source, { ...current, [engine]: drafts });
    this.changedDrafts.add(source);
    if (
      source === "system" &&
      this.current.systemSilent &&
      (finals.some(({ text }) => text) || drafts.some(({ text }) => text))
    )
      this.update({ systemSilent: false });
    if (!finals.length) {
      this.draftTimer ??= setTimeout(
        () => this.flushDrafts(),
        this.options.volatileIntervalMs ?? 150,
      );
      return;
    }
    const spoken = finals.filter(({ text }) => text);
    this.emitText(source, spoken);
    // Only final text is translated, after it is saved.
    capture.translator?.add(spoken);
    for (const { id, start, end, text, turns, echo } of spoken)
      this.append(capture, {
        id,
        source,
        start,
        end,
        text,
        ...(turns ? { turns } : {}),
        ...(echo ? { echo: true } : {}),
      });
    if (this.current.sources.length < 2) return;
    const latest = Math.max(...finals.map(({ end }) => end));
    capture.recent = [
      ...capture.recent.filter(({ end }) => end > latest - ECHO_KEPT_MS),
      ...spoken,
    ];
    this.findEchoes(capture);
  }

  /**
   * Mic text that is the loudspeaker's: by its sound, or because the system
   * audio says the same at that moment, which may be known only later.
   */
  private findEchoes(capture: Capture): void {
    const startedAt = this.current.startedAt ?? 0;
    const system = capture.recent.filter(({ source }) => source === "system");
    const found = capture.recent.filter(
      (segment) =>
        segment.source === "mic" &&
        !segment.echo &&
        isEchoOf(segment, system, capture.echoes, startedAt),
    );
    if (!found.length) return;
    for (const segment of found) {
      segment.echo = true;
      this.append(capture, { type: "echo", id: segment.id });
    }
    this.options.emit({
      kind: "echo",
      sessionId: capture.target.sessionId,
      segmentIds: found.map(({ id }) => id),
    });
  }

  private emitText(
    source: LiveContextSource,
    finals: LiveContextSegment[],
  ): void {
    const sessionId = this.capture?.target.sessionId;
    this.changedDrafts.delete(source);
    if (!sessionId) return;
    const { octavo, device } = this.drafts.get(source) ?? {
      octavo: [],
      device: [],
    };
    this.options.emit({
      kind: "text",
      sessionId,
      source,
      finals: finals.map((segment) => ({ ...segment })),
      drafts: [...octavo, ...device],
    });
  }

  private flushDrafts(): void {
    if (this.draftTimer) clearTimeout(this.draftTimer);
    this.draftTimer = undefined;
    for (const source of [...this.changedDrafts]) this.emitText(source, []);
  }
}

/** The highest speaker number of each source in a transcript. */
function highestSpeakers(
  segments: readonly LiveContextSegment[],
): Map<LiveContextSource, number> {
  const highest = new Map<LiveContextSource, number>();
  for (const segment of segments)
    for (const { speaker, overlap } of segment.turns ?? [])
      for (const key of [speaker, overlap]) {
        if (!key) continue;
        const { source, speaker: number } = parseSpeakerKey(key);
        highest.set(source, Math.max(highest.get(source) ?? 0, number));
      }
  return highest;
}

function clampLevel(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : 0;
}

/** The helper's `level` event, per source we know, levels kept to 0…1. */
function parseLevels(value: unknown): LiveContextLevels | undefined {
  if (!value || typeof value !== "object") return undefined;
  const levels: LiveContextLevels = {};
  for (const [source, level] of Object.entries(value)) {
    if (!isSource(source) || !level || typeof level !== "object") continue;
    const { rms, peak } = level as Record<string, unknown>;
    levels[source] = { rms: clampLevel(rms), peak: clampLevel(peak) };
  }
  return Object.keys(levels).length > 0 ? levels : undefined;
}
