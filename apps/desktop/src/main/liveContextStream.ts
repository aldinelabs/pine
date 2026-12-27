/**
 * One source's live transcription by Octavo: audio in, text with speakers
 * out, over as many connections as it takes. Every connection counts its
 * segments, times and speakers anew, so this is where they become one
 * transcript: a new connection first hears the last seconds again, which
 * recovers what a cut lost and tells who is who, and says nothing twice.
 * See docs/live-context.md §3.
 */
import type { OctavoError } from "@pine/tessera-client";
import type {
  LiveContextFallbackReason,
  LiveContextSegment,
  LiveContextSource,
  LiveContextSpeakerKey,
} from "../shared/liveContext";
import { parseSpeakerKey } from "../shared/liveContextSpeakers";
import type {
  OpenTranscription,
  TranscriptionSocket,
} from "./liveContextSocket";

/** 16 kHz, 16 bits, mono. */
const BYTES_PER_MS = 32;
const FRAME_MS = 100;
/** Kept and said again to a new connection; Octavo takes up to 30 s at once. */
const REPLAY_MS = 25_000;
/** Longer silences are left out of what is kept. */
const KEPT_SILENCE_MS = 1_000;
/** Up to this, the audio's times only waver. */
const JITTER_MS = 200;
/** A longer gap is a sleep of the Mac, not something to fill. */
const MAX_FILL_MS = 5_000;
/** A source that gives nothing gets silence once it is this far behind. */
const STARVED_MS = 1_500;
/** The connection is let go after this much silence. */
const IDLE_AFTER_MS = 3 * 60_000;
/** Without Octavo for this long, the Mac transcribes. */
const DOWN_MS = 12_000;
const READY_TIMEOUT_MS = 15_000;
const FINISH_TIMEOUT_MS = 15_000;
const STOP_TIMEOUT_MS = 10_000;
const MAX_RETRY_MS = 30_000;
/** At a handover the new connection first catches up, then waits for a pause. */
const CATCH_UP_MS = 8_000;
const LATEST_CUT_MS = 15_000;
const TICK_MS = 500;
/** The same voice, when this much of what it says anew was said by one speaker. */
const SAME_SPEAKER_MS = 1_000;
const SAME_SPEAKER_SHARE = 0.6;

export interface Span {
  start: number;
  end: number;
}

type Word = readonly [text: string, start: number | null, end: number | null];

interface Turn {
  speaker?: string;
  text: string;
  /** On the capture's timeline. */
  start: number;
  end: number;
  words?: { text: string; start: number; end: number }[];
}

interface Piece {
  turns: Turn[];
  final: boolean;
  /** How many of its parts went into the transcript before. */
  offset?: number;
}

interface Frame {
  t: number;
  pcm: Uint8Array;
  silent: boolean;
  level: number;
}

interface Link {
  id: number;
  socket: TranscriptionSocket;
  startedAt: number;
  opened: boolean;
  readyAt?: number;
  finishing?: number;
  /** Where on the timeline the audio sent so far belongs, in order. */
  runs: { at: number; t: number }[];
  sentMs: number;
  /** The timeline up to which it has heard. */
  heard: number;
  /** Its text counts from here; unset while another connection still talks. */
  from?: number;
  segments: Map<number, Piece>;
  /** Who spoke when, by its own names. */
  spans: Map<number, (Span & { speaker: string })[]>;
  merged: Map<string, string>;
  keys: Map<string, LiveContextSpeakerKey>;
  /** Numbered here for want of anyone known. */
  fresh: Set<string>;
  lastFinalEnd: number;
  outcome?:
    | { kind: "ended"; reason: string }
    | { kind: "error"; code: string; resetsAt?: string; retryAfterMs?: number };
}

export type StreamState =
  /** Nothing to hear yet, or for a long time. */
  | "idle"
  | "connecting"
  | "live"
  /** The Mac transcribes instead. */
  | "local";

export interface LiveContextStreamOptions {
  source: LiveContextSource;
  /** Before every segment's id. */
  idPrefix: string;
  open: OpenTranscription;
  /** Milliseconds on the capture's timeline, as the audio's times are. */
  now(): number;
  /** Unix time of the timeline's zero. */
  startedAt(): number;
  /** A number no speaker of this source has yet. */
  newSpeaker(): LiveContextSpeakerKey;
  /** Where the microphone heard the loudspeaker. */
  echoes?(): readonly Span[];
  /** Text that will not change, and all that still may. */
  text(finals: LiveContextSegment[], drafts: LiveContextSegment[]): void;
  /** Two speakers were one person. */
  sameSpeaker(from: LiveContextSpeakerKey, into: LiveContextSpeakerKey): void;
  state(state: StreamState): void;
  /** The Mac is to transcribe from there on, until `localEnded`. */
  localNeeded(
    from: number,
    reason: LiveContextFallbackReason,
    resetsAt?: string,
  ): void;
  localEnded(): void;
}

const PERMANENT: Partial<Record<string, LiveContextFallbackReason>> = {
  usage_limit_reached: "usage_limit",
  plan_closed: "plan_closed",
  account_blocked: "account",
  insufficient_scope: "account",
  invalid_token: "signed_out",
  invalid_request: "unavailable",
  not_found: "unavailable",
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const overlap = (a: Span, b: Span): number =>
  Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));

function levelOf(pcm: Uint8Array): { peak: number; level: number } {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let peak = 0;
  let sum = 0;
  const count = pcm.byteLength >> 1;
  for (let index = 0; index < count; index += 1) {
    const value = Math.abs(view.getInt16(index * 2, true));
    if (value > peak) peak = value;
    sum += value;
  }
  return { peak, level: count ? sum / count : 0 };
}

export class LiveContextStream {
  /** The latest audio, long silences left out. */
  private kept: Frame[] = [];
  private isActive = false;
  private isDisposed = false;
  /** Where the next audio is expected. */
  private end: number | undefined;
  private silentMs = Number.POSITIVE_INFINITY;
  private links: Link[] = [];
  private current: Link | undefined;
  /** Takes over from `current` before its time is up. */
  private next: Link | undefined;
  private isExpiring = false;
  /** A connection that was cut, whose drafts are shown until said again. */
  private lost: Link | undefined;
  /** Everything before is in the transcript, or on its way. */
  private covered = Number.NEGATIVE_INFINITY;
  /** The latest ended connections, for who spoke in them. */
  private past: Link[] = [];
  private history: (Span & { key: LiveContextSpeakerKey })[] = [];
  private linkCount = 0;
  private failures = 0;
  private retryAt = 0;
  private downSince: number | undefined;
  private isLocal = false;
  /** Not to be tried again before then. */
  private refusedUntil: number | undefined;
  private lastState: StreamState | undefined;
  private lastSpeaker: LiveContextSpeakerKey | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private stopped: (() => void) | undefined;

  constructor(private readonly options: LiveContextStreamOptions) {}

  start(): void {
    if (this.isActive || this.isDisposed) return;
    this.isActive = true;
    this.end = undefined;
    this.failures = 0;
    this.retryAt = 0;
    // What is left of a pause is worth another try, unless told otherwise.
    if (this.refusedUntil === Number.POSITIVE_INFINITY)
      this.refusedUntil = undefined;
    this.timer ??= setInterval(() => this.tick(), TICK_MS);
    this.tellState();
  }

  /** Audio that began at `t`, in order. */
  push(t: number, pcm: Uint8Array): void {
    if (!this.isActive || pcm.byteLength < 2) return;
    let audio = pcm.byteLength % 2 ? pcm.subarray(0, -1) : pcm;
    if (this.end === undefined) this.end = t;
    const gap = t - this.end;
    if (gap > MAX_FILL_MS) this.end = t;
    else if (gap > JITTER_MS) this.fill(t);
    else if (gap < -JITTER_MS) {
      // Silence stood in for it already.
      audio = audio.subarray(Math.round(-gap) * BYTES_PER_MS);
      if (!audio.byteLength) return;
    }
    this.hear(audio);
  }

  pause(): void {
    if (!this.isActive) return;
    this.isActive = false;
    this.downSince = undefined;
    const { current, next } = this;
    this.next = undefined;
    this.current = undefined;
    this.isExpiring = false;
    if (next) this.drop(next);
    // Audio that never went out is still kept, for when it goes on.
    if (current?.opened) this.finish(current);
    else if (current) this.drop(current);
    this.tellState();
  }

  /** Waits for the last words. */
  async stop(): Promise<void> {
    if (this.isDisposed) return;
    const { current } = this;
    const isOpening = current && !current.opened;
    if (isOpening) {
      this.isActive = false;
      this.finish(current);
    } else {
      this.pause();
      if (!this.isLocal && !this.refusedUntil && this.hasUnheard()) {
        this.connect();
        if (this.current) this.finish(this.current);
      }
    }
    this.current = undefined;
    if (this.links.length) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        new Promise<void>((resolve) => (this.stopped = resolve)),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, STOP_TIMEOUT_MS);
        }),
      ]);
      clearTimeout(timer);
    }
    for (const link of [...this.links]) this.drop(link);
    this.settle(Number.POSITIVE_INFINITY);
    this.tell();
    this.dispose();
  }

  dispose(): void {
    this.isDisposed = true;
    this.isActive = false;
    clearInterval(this.timer);
    this.timer = undefined;
    for (const link of this.links.splice(0)) link.socket.close();
    this.current = undefined;
    this.next = undefined;
  }

  // Audio

  private fill(until: number): void {
    while (this.end !== undefined && until - this.end >= 1) {
      const ms = Math.min(FRAME_MS, Math.round(until - this.end));
      this.hear(new Uint8Array(ms * BYTES_PER_MS));
    }
  }

  private hear(pcm: Uint8Array): void {
    const t = this.end ?? 0;
    const ms = pcm.byteLength / BYTES_PER_MS;
    // Only a source that gives nothing at all is silent. Someone at the far
    // end of a room is not much louder than that.
    const { peak, level } = levelOf(pcm);
    const frame = { t, pcm, silent: peak < 8, level };
    this.end = t + ms;
    this.silentMs = frame.silent ? this.silentMs + ms : 0;
    if (this.silentMs <= KEPT_SILENCE_MS) {
      this.kept.push(frame);
      let total = this.kept.reduce(
        (sum, each) => sum + each.pcm.byteLength / BYTES_PER_MS,
        0,
      );
      while (total > REPLAY_MS) {
        total -= (this.kept.shift()?.pcm.byteLength ?? 0) / BYTES_PER_MS;
      }
    }
    if (this.current?.opened) this.send(this.current, frame);
    if (this.next?.opened) this.send(this.next, frame);
    this.handOver();
    if (this.silentMs >= IDLE_AFTER_MS) this.rest();
    else this.connectIfNeeded();
  }

  private send(link: Link, frame: Frame): void {
    const expected = this.toTimeline(link, link.sentMs);
    if (expected === undefined || Math.abs(expected - frame.t) > 1)
      link.runs.push({ at: link.sentMs, t: frame.t });
    const ms = frame.pcm.byteLength / BYTES_PER_MS;
    link.sentMs += ms;
    link.heard = frame.t + ms;
    // A frame may hold a second at most.
    for (let at = 0; at < frame.pcm.byteLength; at += 1_000 * BYTES_PER_MS)
      link.socket.send(frame.pcm.subarray(at, at + 1_000 * BYTES_PER_MS));
  }

  /** An end belongs to what came before it, however long the gap after. */
  private toTimeline(link: Link, ms: number, end = false): number | undefined {
    for (let index = link.runs.length - 1; index >= 0; index -= 1) {
      const { at, t } = link.runs[index];
      if (at < ms || (at === ms && (!end || index === 0))) return t + ms - at;
    }
    return undefined;
  }

  private hasUnheard(): boolean {
    return this.kept.some(({ t, silent }) => !silent && t >= this.covered);
  }

  /** Somebody speaks, or spoke and is not in the transcript yet. */
  private needsLink(): boolean {
    return this.silentMs <= KEPT_SILENCE_MS || this.hasUnheard();
  }

  // Connections

  private connectIfNeeded(): void {
    if (
      !this.isActive ||
      this.current ||
      !this.needsLink() ||
      this.options.now() < this.retryAt ||
      (this.refusedUntil !== undefined && Date.now() < this.refusedUntil)
    )
      return;
    this.refusedUntil = undefined;
    this.connect();
  }

  private connect(): void {
    this.current = this.openLink();
    if (!this.isLocal) this.downSince ??= this.options.now();
    this.tellState();
  }

  private openLink(): Link {
    this.linkCount += 1;
    const link: Link = {
      id: this.linkCount,
      socket: { send: () => undefined, close: () => undefined },
      startedAt: this.options.now(),
      opened: false,
      runs: [],
      sentMs: 0,
      heard: Number.NEGATIVE_INFINITY,
      segments: new Map(),
      spans: new Map(),
      merged: new Map(),
      keys: new Map(),
      fresh: new Set(),
      lastFinalEnd: Number.NEGATIVE_INFINITY,
    };
    this.links.push(link);
    link.socket = this.options.open({
      opened: () => this.opened(link),
      event: (event) => this.received(link, event),
      closed: (refusal) => this.closed(link, refusal),
    });
    return link;
  }

  private opened(link: Link): void {
    if (!this.links.includes(link)) return;
    link.opened = true;
    link.startedAt = this.options.now();
    // While another one still speaks, or the Mac does, it only listens.
    if (link !== this.next && !this.isLocal) {
      this.settle(this.kept[0]?.t ?? Number.POSITIVE_INFINITY);
      link.from = this.covered;
    }
    for (const frame of this.kept) this.send(link, frame);
    if (link.finishing !== undefined) this.sayFinish(link);
    if (this.saved.length) this.tell();
  }

  private handOver(): void {
    const { current, next } = this;
    if (!current || next?.readyAt === undefined) return;
    const waited = this.options.now() - next.readyAt;
    if (waited < CATCH_UP_MS) return;
    if (waited < LATEST_CUT_MS && !this.isPause()) return;
    this.isExpiring = false;
    this.next = undefined;
    this.current = next;
    this.finish(current);
    next.from = this.covered;
    this.tell();
  }

  /** Nobody is in the middle of a word. */
  private isPause(): boolean {
    const mean = (frames: readonly Frame[]) =>
      frames.reduce((sum, { level }) => sum + level, 0) / frames.length;
    return (
      this.kept.length > 40 &&
      mean(this.kept.slice(-3)) < mean(this.kept.slice(-100)) * 0.3
    );
  }

  /** No more audio for it; its last finals still come. */
  private finish(link: Link): void {
    if (link.finishing !== undefined) return;
    link.finishing = this.options.now();
    if (!link.opened) return;
    this.covered = Math.max(this.covered, link.heard);
    this.sayFinish(link);
  }

  private sayFinish(link: Link): void {
    link.finishing = this.options.now();
    this.covered = Math.max(this.covered, link.heard);
    link.socket.send(JSON.stringify({ type: "finish" }));
  }

  /** Nothing was heard for long, and time counts while connected. */
  private rest(): void {
    const { current, next } = this;
    if (!current?.opened) return;
    this.current = undefined;
    this.next = undefined;
    this.isExpiring = false;
    this.downSince = undefined;
    if (next) this.drop(next);
    this.finish(current);
    this.tellState();
  }

  /** Ends one whose words are not needed, or that does not answer. */
  private drop(link: Link): void {
    link.socket.close();
    if (this.links.includes(link)) this.closed(link);
  }

  private closed(link: Link, refusal?: OctavoError): void {
    if (!this.links.includes(link)) return;
    this.links = this.links.filter((each) => each !== link);
    if (link.spans.size) this.past = [link, ...this.past].slice(0, 2);
    if (refusal)
      link.outcome = {
        kind: "error",
        code: refusal.code,
        ...(refusal.resetsAt ? { resetsAt: refusal.resetsAt } : {}),
        ...(refusal.retryAfterMs !== undefined
          ? { retryAfterMs: refusal.retryAfterMs }
          : {}),
      };
    if (link === this.next) {
      this.next = undefined;
      this.wait(link);
    } else if (link === this.current) {
      this.current = undefined;
      this.cut(link);
    } else if (link.from !== undefined) this.save(link);
    this.tell();
    this.tellState();
    if (!this.links.length) this.stopped?.();
  }

  private cut(link: Link): void {
    if (link.from !== undefined) {
      this.covered = Math.max(this.covered, link.lastFinalEnd);
      // One that was cut before it said anything leaves the drafts of the
      // one before, whose audio is still to be sent again.
      this.lost ??= link;
    }
    if (!this.isActive) return;
    if (!this.isLocal && this.needsLink())
      this.downSince ??= this.options.now();
    const { outcome } = link;
    const { next } = this;
    if (outcome?.kind === "error") {
      const reason = PERMANENT[outcome.code];
      if (reason) {
        const resetsAt = outcome.resetsAt
          ? Date.parse(outcome.resetsAt)
          : Number.NaN;
        this.refusedUntil = Number.isNaN(resetsAt)
          ? Number.POSITIVE_INFINITY
          : resetsAt;
        if (next) {
          this.next = undefined;
          this.drop(next);
        }
        this.goLocal(reason, outcome.resetsAt);
        return;
      }
    }
    this.isExpiring = false;
    if (next) {
      this.next = undefined;
      this.current = next;
      if (next.opened) {
        this.settle(next.runs[0]?.t ?? Number.POSITIVE_INFINITY);
        next.from = this.covered;
        if (next.readyAt !== undefined) this.downSince = undefined;
      }
      return;
    }
    this.wait(link);
    this.connectIfNeeded();
  }

  /** When to try again after `link`. */
  private wait(link: Link): void {
    const { outcome } = link;
    if (outcome?.kind === "ended") {
      this.retryAt = 0;
      return;
    }
    // One that worked for a while ended for a reason of its own.
    if (
      link.readyAt !== undefined &&
      this.options.now() - link.readyAt > MAX_RETRY_MS
    )
      this.failures = 0;
    this.failures += 1;
    const delay =
      (outcome?.code === "rate_limited" ? outcome.retryAfterMs : undefined) ??
      Math.min(MAX_RETRY_MS, 1_000 * 2 ** (this.failures - 1));
    this.retryAt = this.options.now() + delay;
  }

  private goLocal(reason: LiveContextFallbackReason, resetsAt?: string): void {
    this.downSince = undefined;
    if (!this.isLocal) {
      this.isLocal = true;
      this.settle(this.kept[0]?.t ?? Number.POSITIVE_INFINITY);
      this.lost = undefined;
    }
    this.options.localNeeded(
      Math.max(this.covered, this.kept[0]?.t ?? 0),
      reason,
      resetsAt,
    );
    this.tell();
    this.tellState();
  }

  private tick(): void {
    const now = this.options.now();
    for (const link of [...this.links]) {
      const isLate =
        link.finishing !== undefined
          ? now - link.finishing > FINISH_TIMEOUT_MS
          : link.readyAt === undefined &&
            now - link.startedAt > READY_TIMEOUT_MS;
      if (isLate) this.drop(link);
    }
    if (!this.isActive) return;
    if (this.end !== undefined && now - this.end > STARVED_MS) {
      const until = now - STARVED_MS / 2;
      if (now - this.end > MAX_FILL_MS) this.end = until;
      else this.fill(until);
    }
    if (this.isExpiring && this.current && !this.next && now >= this.retryAt)
      this.next = this.openLink();
    if (
      !this.isLocal &&
      this.downSince !== undefined &&
      now - this.downSince > DOWN_MS
    )
      this.goLocal("unreachable");
    this.connectIfNeeded();
  }

  // Text

  private received(link: Link, event: Record<string, unknown>): void {
    if (!this.links.includes(link)) return;
    switch (event.type) {
      case "ready":
        link.readyAt = this.options.now();
        if (link !== this.current) return;
        this.downSince = undefined;
        if (this.isLocal) {
          this.isLocal = false;
          this.covered = Math.max(this.covered, this.end ?? this.covered);
          link.from = this.covered;
          this.options.localEnded();
        }
        this.tellState();
        return;
      case "draft":
      case "final":
        this.heardText(link, event, event.type === "final");
        return;
      case "speakers_merged":
        if (typeof event.from === "string" && typeof event.into === "string")
          this.mergeSpeakers(link, event.from, event.into);
        return;
      case "expiring":
        if (link === this.current) {
          this.isExpiring = true;
          this.next ??= this.openLink();
        }
        return;
      case "ended":
        link.outcome = { kind: "ended", reason: String(event.reason) };
        return;
      case "error": {
        const error = isRecord(event.error) ? event.error : {};
        link.outcome = {
          kind: "error",
          code: String(error.code),
          ...(typeof error.resetsAt === "string"
            ? { resetsAt: error.resetsAt }
            : {}),
          ...(typeof error.retryAfterSeconds === "number"
            ? { retryAfterMs: error.retryAfterSeconds * 1_000 }
            : {}),
        };
        return;
      }
      default:
        return;
    }
  }

  private heardText(
    link: Link,
    event: Record<string, unknown>,
    final: boolean,
  ): void {
    const number = event.segment;
    if (typeof number !== "number" || !Array.isArray(event.turns)) return;
    if (!final && link.segments.get(number)?.final) return;
    const turns = this.readTurns(link, event.turns as unknown[]);
    const spans = turns.flatMap(({ speaker, start, end }) =>
      speaker ? [{ speaker, start, end }] : [],
    );
    link.spans.set(number, spans);
    if (final)
      link.lastFinalEnd = Math.max(
        link.lastFinalEnd,
        ...turns.map(({ end }) => end),
      );
    if (turns.length) link.segments.set(number, { turns, final });
    else link.segments.delete(number);
    if (link.from !== undefined && turns.length && this.lost?.id !== link.id)
      this.lost = undefined;
    this.recognize(link);
    this.tell();
  }

  private readTurns(link: Link, values: unknown[]): Turn[] {
    const turns: Turn[] = [];
    const at = (value: unknown, end = false): number | undefined =>
      typeof value === "number" ? this.toTimeline(link, value, end) : undefined;
    const first = Math.max(link.lastFinalEnd, link.runs[0]?.t ?? 0);
    for (const value of values) {
      if (!isRecord(value) || typeof value.text !== "string") continue;
      const speaker =
        typeof value.speaker === "string" ? value.speaker : undefined;
      const before = turns.at(-1);
      const start = at(value.start) ?? before?.end ?? first;
      const end = Math.max(start, at(value.end, true) ?? start);
      const words = Array.isArray(value.words)
        ? (value.words as Word[]).map(([text, from, to]) => {
            const begins = at(from) ?? start;
            return {
              text: String(text),
              start: begins,
              end: Math.max(begins, at(to, true) ?? begins),
            };
          })
        : undefined;
      if (!value.text.trim() && !words?.length) continue;
      turns.push({
        ...(speaker ? { speaker } : {}),
        text: value.text,
        start,
        end,
        ...(words?.length ? { words } : {}),
      });
    }
    return turns;
  }

  /** What of a turn is said after `from`. */
  private clip(turn: Turn, from: number): Turn | undefined {
    if (turn.start >= from) return turn;
    if (turn.end <= from) return undefined;
    if (turn.words) {
      const words = turn.words.filter(
        ({ start, end }) => (start + end) / 2 >= from,
      );
      if (!words.length) return undefined;
      return {
        ...turn,
        words,
        text: words.map(({ text }) => text).join(""),
        start: words[0].start,
      };
    }
    // A draft has no times for its words: about as much as the time says.
    const share = (from - turn.start) / (turn.end - turn.start);
    let cut = Math.floor(turn.text.length * share);
    const space = turn.text.indexOf(" ", cut);
    if (space >= 0 && space - cut < 12) cut = space;
    return { ...turn, text: turn.text.slice(cut), start: from };
  }

  /** The microphone's turn in parts, with those that are the loudspeaker's. */
  private withoutEcho(turn: Turn): (Turn & { echo?: boolean })[] {
    const spans = this.options.echoes?.() ?? [];
    const covered = (span: Span) =>
      spans.reduce((sum, echo) => sum + overlap(span, echo), 0);
    const length = turn.end - turn.start;
    if (!length || !spans.length) return [turn];
    const share = covered(turn) / length;
    if (share >= 0.7) return [{ ...turn, echo: true }];
    if (share === 0 || !turn.words) return [turn];
    const parts: (Turn & {
      echo?: boolean;
      words: NonNullable<Turn["words"]>;
    })[] = [];
    for (const word of turn.words) {
      const middle = (word.start + word.end) / 2;
      const echo = covered({ start: middle, end: middle + 1 }) > 0;
      const last = parts.at(-1);
      if (last && (last.echo ?? false) === echo) {
        last.words.push(word);
        last.text += word.text;
        last.end = word.end;
      } else
        parts.push({
          ...(turn.speaker ? { speaker: turn.speaker } : {}),
          text: word.text,
          start: word.start,
          end: word.end,
          words: [word],
          ...(echo ? { echo } : {}),
        });
    }
    // A word or two at the edge of an echo says nothing.
    return parts.every(
      ({ words, start, end }) => words.length >= 3 && end - start >= 1_000,
    )
      ? parts
      : [turn];
  }

  private segment(
    link: Link,
    number: number,
    part: number,
    turn: Turn & { echo?: boolean },
    final: boolean,
  ): LiveContextSegment | undefined {
    const text = turn.text.trim();
    if (!text) return undefined;
    // An echo's voice is somebody of the other source.
    const speaker =
      turn.speaker && !turn.echo ? this.keyOf(link, turn.speaker) : undefined;
    if (speaker) this.lastSpeaker = speaker;
    const shown =
      speaker ?? (final || turn.echo ? undefined : this.lastSpeaker);
    const startedAt = this.options.startedAt();
    return {
      id: `${this.options.idPrefix}-${link.id}.${number}.${part}`,
      source: this.options.source,
      start: Math.round(startedAt + turn.start),
      end: Math.round(startedAt + turn.end),
      text,
      final,
      turns: [
        {
          offset: 0,
          ...(shown ? { speaker: shown } : {}),
          ...(final || speaker ? {} : { provisional: true }),
        },
      ],
      ...(turn.echo ? { echo: true } : {}),
    };
  }

  private segmentsOf(
    link: Link,
    number: number,
    { turns, final, offset = 0 }: Piece,
  ): LiveContextSegment[] {
    const from = link.from;
    if (from === undefined) return [];
    let parts = turns.flatMap((turn) => this.clip(turn, from) ?? []);
    // The newest words have no speaker for a second or two.
    if (!final)
      parts = parts.reduce<Turn[]>((joined, turn) => {
        const last = joined.at(-1);
        if (last && !turn.speaker)
          joined[joined.length - 1] = {
            ...last,
            text: `${last.text}${/\s$|^\s|[^\x20-\x7e]$/u.test(last.text) ? "" : " "}${turn.text}`,
            end: turn.end,
          };
        else joined.push(turn);
        return joined;
      }, []);
    return parts
      .flatMap((turn) => this.withoutEcho(turn))
      .flatMap(
        (turn, part) =>
          this.segment(link, number, offset + part, turn, final) ?? [],
      );
  }

  private tell(): void {
    const finals: LiveContextSegment[] = [];
    const drafts: LiveContextSegment[] = [];
    const speaking = [
      ...(this.lost && !this.links.includes(this.lost) ? [this.lost] : []),
      ...this.links,
    ];
    for (const link of speaking) {
      if (link.from === undefined) continue;
      for (const number of [...link.segments.keys()].sort((a, b) => a - b)) {
        const piece = link.segments.get(number);
        if (!piece) continue;
        const segments = this.segmentsOf(link, number, piece);
        if (!piece.final) {
          drafts.push(...segments);
          continue;
        }
        link.segments.delete(number);
        this.remember(segments);
        finals.push(...segments);
      }
    }
    this.options.text([...this.saved.splice(0), ...finals], drafts);
  }

  private saved: LiveContextSegment[] = [];

  /** Its drafts stay as they were last. */
  private save(link: Link): void {
    for (const [number, piece] of link.segments) {
      const segments = this.segmentsOf(link, number, { ...piece, final: true });
      this.remember(segments);
      this.saved.push(...segments);
    }
    link.segments.clear();
    if (this.lost === link) this.lost = undefined;
  }

  /**
   * Of the connection that was cut, keeps the turns that began before
   * `from`, where the next one begins to hear. It says the others anew.
   */
  private settle(from: number): void {
    const { lost } = this;
    if (!lost) return;
    for (const [number, piece] of lost.segments) {
      const early = piece.turns.filter(({ start }) => start < from);
      if (!early.length) continue;
      const segments = this.segmentsOf(lost, number, {
        turns: early,
        final: true,
        offset: piece.offset,
      });
      this.remember(segments);
      this.saved.push(...segments);
      this.covered = Math.max(this.covered, ...early.map(({ end }) => end));
      const later = piece.turns.filter(({ start }) => start >= from);
      if (later.length) {
        piece.turns = later;
        piece.offset = (piece.offset ?? 0) + segments.length;
      } else lost.segments.delete(number);
    }
  }

  // Speakers

  private remember(segments: readonly LiveContextSegment[]): void {
    const startedAt = this.options.startedAt();
    for (const { turns, start, end } of segments) {
      const key = turns?.[0]?.speaker;
      if (key)
        this.history.push({
          key,
          start: start - startedAt,
          end: end - startedAt,
        });
    }
    const oldest = (this.kept[0]?.t ?? this.end ?? 0) - 60_000;
    this.history = this.history.filter(({ end }) => end >= oldest);
    for (const link of this.links)
      for (const [number, spans] of link.spans)
        if (spans.every(({ end }) => end < oldest)) link.spans.delete(number);
  }

  private nameIn(link: Link, speaker: string): string {
    let name = speaker;
    for (let next = link.merged.get(name); next; next = link.merged.get(name))
      name = next;
    return name;
  }

  private keyOf(link: Link, speaker: string): LiveContextSpeakerKey {
    const name = this.nameIn(link, speaker);
    const known = link.keys.get(name);
    if (known) return known;
    const same = this.sameAs(link, name);
    const key = same ?? this.options.newSpeaker();
    if (!same) link.fresh.add(name);
    link.keys.set(name, key);
    return key;
  }

  /** Who of the earlier connections said what this speaker says anew. */
  private sameAs(link: Link, name: string): LiveContextSpeakerKey | undefined {
    const others = [
      ...this.history,
      ...[...this.links, ...this.past]
        .filter((each) => each !== link)
        .flatMap((each) =>
          [...each.spans.values()].flat().flatMap(({ speaker, start, end }) => {
            const key = each.keys.get(this.nameIn(each, speaker));
            return key ? [{ key, start, end }] : [];
          }),
        ),
    ];
    const shared = new Map<LiveContextSpeakerKey, number>();
    for (const span of [...link.spans.values()].flat()) {
      if (this.nameIn(link, span.speaker) !== name) continue;
      const best = new Map<LiveContextSpeakerKey, number>();
      // The same words can be in the history and still with their connection.
      for (const other of others)
        best.set(
          other.key,
          Math.max(best.get(other.key) ?? 0, overlap(span, other)),
        );
      for (const [key, ms] of best)
        shared.set(key, (shared.get(key) ?? 0) + ms);
    }
    const total = [...shared.values()].reduce((sum, ms) => sum + ms, 0);
    const taken = new Set(
      [...link.keys].flatMap(([other, key]) => (other === name ? [] : [key])),
    );
    const [best] = [...shared]
      .filter(([key]) => !taken.has(key))
      .sort((a, b) => b[1] - a[1]);
    return best &&
      best[1] >= SAME_SPEAKER_MS &&
      best[1] >= total * SAME_SPEAKER_SHARE
      ? best[0]
      : undefined;
  }

  /** Someone who got a new number turns out to be known. */
  private recognize(link: Link): void {
    // What was said anew has long been compared.
    if (link.heard - (link.runs[0]?.t ?? 0) > 2 * 60_000) link.fresh.clear();
    for (const name of link.fresh) {
      const key = link.keys.get(name);
      const same = this.sameAs(link, name);
      if (!key || !same) continue;
      link.fresh.delete(name);
      if (same !== key) this.join(link, name, key, same);
    }
  }

  private mergeSpeakers(link: Link, from: string, into: string): void {
    const gone = this.nameIn(link, from);
    const name = this.nameIn(link, into);
    if (gone === name) return;
    link.merged.set(gone, name);
    const goneKey = link.keys.get(gone);
    const key = link.keys.get(name);
    link.keys.delete(gone);
    link.fresh.delete(gone);
    if (goneKey && !key) link.keys.set(name, goneKey);
    if (goneKey && key) {
      // Whoever was there first keeps the number, and so the name.
      const isOlder =
        parseSpeakerKey(goneKey).speaker < parseSpeakerKey(key).speaker;
      if (isOlder) this.join(link, name, key, goneKey);
      else this.join(link, name, goneKey, key);
    }
    this.tell();
  }

  private join(
    link: Link,
    name: string,
    from: LiveContextSpeakerKey,
    into: LiveContextSpeakerKey,
  ): void {
    link.keys.set(name, into);
    for (const each of this.links)
      for (const [other, key] of each.keys)
        if (key === from) each.keys.set(other, into);
    for (const span of this.history) if (span.key === from) span.key = into;
    if (this.lastSpeaker === from) this.lastSpeaker = into;
    this.options.sameSpeaker(from, into);
  }

  private tellState(): void {
    const state: StreamState = this.isLocal
      ? "local"
      : this.current
        ? this.current.readyAt === undefined
          ? "connecting"
          : "live"
        : this.downSince === undefined
          ? "idle"
          : "connecting";
    if (state === this.lastState) return;
    this.lastState = state;
    this.options.state(state);
  }
}
