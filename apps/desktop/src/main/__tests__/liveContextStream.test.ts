import { OctavoError, type OctavoErrorCode } from "@pine/tessera-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveContextSegment } from "../../shared/liveContext";
import type { TranscriptionHandlers } from "../liveContextSocket";
import {
  LiveContextStream,
  type LiveContextStreamOptions,
  type Span,
} from "../liveContextStream";

const BYTES_PER_MS = 32;

/** One connection as Octavo's side of it. */
class Connection {
  bytes = 0;
  isFinished = false;
  isClosed = false;
  constructor(readonly handlers: TranscriptionHandlers) {}

  readonly socket = {
    send: (data: Uint8Array | string) => {
      if (typeof data === "string") {
        expect(JSON.parse(data)).toEqual({ type: "finish" });
        this.isFinished = true;
        return;
      }
      expect(this.isFinished).toBe(false);
      expect(data.byteLength).toBeLessThanOrEqual(32_000);
      this.bytes += data.byteLength;
    },
    close: () => {
      if (this.isClosed) return;
      this.isClosed = true;
      this.handlers.closed();
    },
  };

  get heardMs(): number {
    return this.bytes / BYTES_PER_MS;
  }

  open(): void {
    this.handlers.opened();
  }

  ready(): void {
    this.open();
    this.handlers.event({ type: "ready" });
  }

  draft(segment: number, ...turns: [string | null, string, number, number][]) {
    this.handlers.event({
      type: "draft",
      segment,
      turns: turns.map(([speaker, text, start, end]) => ({
        speaker,
        text,
        start,
        end,
      })),
    });
  }

  /** Words of equal length over the turn's time. */
  final(segment: number, ...turns: [string | null, string, number, number][]) {
    this.handlers.event({
      type: "final",
      segment,
      turns: turns.map(([speaker, text, start, end]) => {
        const words = text.match(/\s*\S+/g) ?? [];
        const each = (end - start) / words.length;
        return {
          speaker,
          text,
          start,
          end,
          words: words.map((word, index) => [
            word,
            start + index * each,
            start + (index + 1) * each,
          ]),
        };
      }),
    });
  }

  end(event?: Record<string, unknown>): void {
    if (event) this.handlers.event(event);
    this.isClosed = true;
    this.handlers.closed();
  }

  refuse(
    code: OctavoErrorCode,
    more: { resetsAt?: string; retryAfterMs?: number } = {},
  ) {
    this.isClosed = true;
    this.handlers.closed(new OctavoError(code, { status: 429, ...more }));
  }
}

function frame(value: number, ms = 100): Uint8Array {
  const samples = new Int16Array((ms * BYTES_PER_MS) / 2).fill(value);
  return new Uint8Array(samples.buffer);
}

describe("LiveContextStream", () => {
  let connections: Connection[];
  let stream: LiveContextStream;
  let finals: LiveContextSegment[];
  let drafts: LiveContextSegment[];
  let states: string[];
  let local: { from: number; reason: string; resetsAt?: string } | undefined;
  let same: string[];
  let echoes: Span[];
  let at: number;

  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
    connections = [];
    finals = [];
    drafts = [];
    states = [];
    local = undefined;
    same = [];
    echoes = [];
    at = 0;
    let speakers = 0;
    const options: LiveContextStreamOptions = {
      source: "mic",
      idPrefix: "c-mic",
      open: (handlers) => {
        const connection = new Connection(handlers);
        connections.push(connection);
        return connection.socket;
      },
      now: () => Date.now() - 1_000_000,
      startedAt: () => 0,
      newSpeaker: () => `mic-${(speakers += 1)}`,
      echoes: () => echoes,
      text: (settled, forming) => {
        finals.push(...settled);
        drafts = forming;
      },
      sameSpeaker: (from, into) => same.push(`${from}=${into}`),
      state: (state) => states.push(state),
      localNeeded: (from, reason, resetsAt) => {
        local = { from, reason, ...(resetsAt ? { resetsAt } : {}) };
      },
      localEnded: () => (local = undefined),
    };
    stream = new LiveContextStream(options);
    stream.start();
  });

  afterEach(() => {
    stream.dispose();
    vi.useRealTimers();
  });

  /** Audio in real time; loud unless told otherwise. */
  function hear(ms: number, value = 3_000): void {
    for (let heard = 0; heard < ms; heard += 100) {
      vi.advanceTimersByTime(100);
      stream.push(at, frame(value));
      at += 100;
    }
  }

  const texts = (segments: readonly LiveContextSegment[]) =>
    segments.map(({ text }) => text);
  const speakersOf = (segments: readonly LiveContextSegment[]) =>
    segments.map(({ turns }) => turns?.[0]?.speaker);

  it("connects at the first sound and sends what it heard meanwhile", () => {
    hear(1_000, 0);
    expect(connections).toHaveLength(0);
    // Someone far away, about -48 dBFS.
    hear(500, 130);
    expect(connections).toHaveLength(1);
    expect(states.at(-1)).toBe("connecting");
    connections[0].ready();
    // The silence before the first sound is not needed.
    expect(connections[0].heardMs).toBe(500);
    hear(1_000);
    expect(connections[0].heardMs).toBe(1_500);
    expect(states.at(-1)).toBe("live");
  });

  it("shows drafts at once and keeps finals, in the capture's time", () => {
    hear(200, 0);
    hear(5_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "good mor", 200, 900]);
    expect(drafts).toMatchObject([
      {
        source: "mic",
        text: "good mor",
        // Its first sample came after 200 ms of silence.
        start: 400,
        end: 1_100,
        final: false,
        turns: [{ offset: 0, speaker: "mic-1" }],
      },
    ]);
    connections[0].draft(
      1,
      ["s2", "hi", 1_500, 1_800],
      [null, "all", 1_800, 2_000],
    );
    // Who says the newest words is not known yet: whoever spoke last.
    expect(texts(drafts)).toEqual(["good mor", "hi all"]);
    connections[0].final(0, ["s1", "Good morning.", 200, 1_200]);
    expect(texts(finals)).toEqual(["Good morning."]);
    expect(finals[0]).toMatchObject({ final: true, start: 400, end: 1_400 });
    expect(texts(drafts)).toEqual(["hi all"]);
    // A draft that was nothing.
    connections[0].final(1);
    expect(drafts).toEqual([]);
    expect(finals).toHaveLength(1);
  });

  it("goes on after a cut without losing or repeating words", () => {
    hear(8_000);
    connections[0].ready();
    connections[0].final(0, ["s1", "one two three four", 0, 4_000]);
    connections[0].draft(1, ["s1", "five six", 4_000, 6_000]);
    connections[0].end();
    // What was being said stays on screen.
    expect(texts(drafts)).toEqual(["five six"]);
    hear(900);
    expect(connections).toHaveLength(1);
    hear(600);
    expect(connections).toHaveLength(2);
    connections[1].ready();
    expect(connections[1].heardMs).toBe(9_500);
    // It hears everything again and numbers its speakers anew.
    connections[1].final(0, [
      "s1",
      "one two three four five six seven eight",
      0,
      8_000,
    ]);
    expect(texts(finals)).toEqual([
      "one two three four",
      "five six seven eight",
    ]);
    expect(speakersOf(finals)).toEqual(["mic-1", "mic-1"]);
    expect(finals[1].start).toBe(4_000);
    expect(drafts).toEqual([]);
    expect(new Set(finals.map(({ id }) => id)).size).toBe(2);
    expect(local).toBeUndefined();
  });

  it("keeps the drafts while new connections fail one after another", () => {
    hear(6_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "one two", 4_000, 5_000]);
    connections[0].end();
    hear(1_100);
    // Octavo takes the connection and then cannot reach further.
    connections[1].handlers.opened();
    connections[1].end({
      type: "error",
      error: { code: "upstream_error", message: "", type: "" },
    });
    expect(finals).toEqual([]);
    expect(texts(drafts)).toEqual(["one two"]);
    hear(2_100);
    connections[2].ready();
    connections[2].final(0, ["s1", "one two three", 4_000, 7_000]);
    expect(texts(finals)).toEqual(["one two three"]);
    expect(drafts).toEqual([]);
  });

  it("connects again for the last words before a silence", () => {
    hear(3_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "bye", 2_000, 2_900]);
    hear(5_000, 0);
    connections[0].end();
    hear(1_500, 0);
    expect(connections).toHaveLength(2);
    connections[1].ready();
    connections[1].final(0, ["s1", "bye now", 2_000, 2_900]);
    expect(texts(finals)).toEqual(["bye now"]);
  });

  it("keeps drafts whose audio is no longer kept", () => {
    hear(2_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "long ago", 500, 1_500]);
    hear(30_000);
    connections[0].end();
    hear(1_100);
    connections[1].ready();
    expect(texts(finals)).toEqual(["long ago"]);
  });

  it("hands over to a new connection before the old one ends", () => {
    hear(10_000);
    connections[0].ready();
    connections[0].final(0, ["s2", "a b c d e f g h", 0, 8_000]);
    connections[0].handlers.event({ type: "expiring", seconds: 60 });
    expect(connections).toHaveLength(2);
    connections[1].ready();
    hear(7_000);
    expect(connections[0].isFinished).toBe(false);
    connections[1].draft(0, ["s1", "a b c d e f g h", 0, 8_000]);
    expect(drafts).toEqual([]);
    // Nobody pauses, so at the latest after 15 s.
    hear(8_000);
    expect(connections[0].isFinished).toBe(true);
    expect(states).not.toContain("local");
    const cut = connections[0].heardMs;
    expect(cut).toBe(25_000);
    connections[1].final(1, ["s1", "old new", 24_000, 26_000]);
    connections[0].final(1, ["s2", "old", 24_000, 25_000]);
    connections[0].end({ type: "ended", reason: "finished" });
    expect(texts(finals).sort()).toEqual(["a b c d e f g h", "new", "old"]);
    expect(new Set(speakersOf(finals))).toEqual(new Set(["mic-1"]));
    expect(connections).toHaveLength(2);
  });

  it("cuts a handover at a pause when there is one", () => {
    hear(5_000);
    connections[0].ready();
    connections[0].handlers.event({ type: "expiring", seconds: 60 });
    connections[1].ready();
    hear(9_000);
    expect(connections[0].isFinished).toBe(false);
    hear(300, 100);
    expect(connections[0].isFinished).toBe(true);
  });

  it("connects anew at once when a session ends by itself", () => {
    hear(3_000);
    connections[0].ready();
    connections[0].end({ type: "ended", reason: "session_limit" });
    expect(connections).toHaveLength(2);
  });

  it("lets the Mac transcribe when the usage is used up, until it returns", () => {
    hear(4_000);
    connections[0].ready();
    connections[0].final(0, ["s1", "one two", 0, 2_000]);
    const resetsAt = new Date(Date.now() + 60_000).toISOString();
    connections[0].end({
      type: "error",
      error: { code: "usage_limit_reached", message: "", type: "", resetsAt },
    });
    expect(local).toEqual({ from: 2_000, reason: "usage_limit", resetsAt });
    expect(states.at(-1)).toBe("local");
    hear(59_000);
    expect(connections).toHaveLength(1);
    hear(2_000);
    expect(connections).toHaveLength(2);
    // The Mac goes on until Octavo listens.
    expect(local).toBeDefined();
    connections[1].ready();
    expect(local).toBeUndefined();
    const boundary = connections[1].heardMs;
    connections[1].final(0, ["s1", "said before", boundary - 25_000, 1_000]);
    expect(texts(finals)).toEqual(["one two"]);
  });

  it("does not try again while an account is refused", () => {
    hear(300);
    connections[0].refuse("account_blocked");
    expect(local).toEqual({ from: 0, reason: "account" });
    hear(120_000);
    expect(connections).toHaveLength(1);
    // Going on after a pause is worth a try.
    stream.pause();
    stream.start();
    hear(200);
    expect(connections).toHaveLength(2);
  });

  it("lets the Mac transcribe while Octavo cannot be reached, and tries on", () => {
    hear(300);
    for (let second = 0; second < 40; second += 1) {
      const last = connections.at(-1);
      if (last && !last.isClosed) last.end();
      hear(1_000);
    }
    expect(local).toMatchObject({ reason: "unreachable" });
    // After 1, 2, 4, 8 and 16 s, not every second.
    expect(connections.length).toBeGreaterThanOrEqual(5);
    expect(connections.length).toBeLessThanOrEqual(7);
  });

  it("waits as long as it is told when there are too many connections", () => {
    hear(300);
    connections[0].refuse("rate_limited", { retryAfterMs: 5_000 });
    hear(4_800);
    expect(connections).toHaveLength(1);
    hear(500);
    expect(connections).toHaveLength(2);
  });

  it("merges two speakers into the one known longer", () => {
    hear(6_000);
    connections[0].ready();
    connections[0].final(
      0,
      ["s1", "me", 0, 1_000],
      ["s2", "you", 1_000, 2_000],
    );
    connections[0].handlers.event({
      type: "speakers_merged",
      from: "s1",
      into: "s2",
    });
    expect(same).toEqual(["mic-2=mic-1"]);
    connections[0].final(1, ["s2", "again", 3_000, 4_000]);
    expect(speakersOf(finals)).toEqual(["mic-1", "mic-2", "mic-1"]);
  });

  it("tells speakers apart again after a cut, whoever comes first", () => {
    hear(12_000);
    connections[0].ready();
    connections[0].final(
      0,
      ["s1", "a b c", 0, 3_000],
      ["s2", "d e f", 3_000, 6_000],
    );
    connections[0].end();
    hear(1_200);
    connections[1].ready();
    connections[1].draft(
      0,
      ["s1", "d e f", 3_100, 6_000],
      ["s2", "g h", 7_000, 9_000],
    );
    expect(texts(drafts)).toEqual(["g h"]);
    connections[1].final(
      0,
      ["s1", "d e f", 3_100, 6_000],
      ["s1", "g", 6_500, 7_500],
      ["s2", "h", 8_000, 9_000],
    );
    expect(speakersOf(finals)).toEqual(["mic-1", "mic-2", "mic-2", "mic-3"]);
  });

  it("finishes at a pause and goes on without saying things twice", () => {
    hear(3_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "one", 1_000, 2_000]);
    stream.pause();
    expect(connections[0].isFinished).toBe(true);
    connections[0].final(0, ["s1", "one two", 1_000, 3_000]);
    connections[0].end({ type: "ended", reason: "finished" });
    expect(texts(finals)).toEqual(["one two"]);
    expect(states.at(-1)).toBe("idle");
    // Nothing is sent or opened meanwhile.
    vi.advanceTimersByTime(60_000);
    expect(connections).toHaveLength(1);
    at += 60_000;
    stream.start();
    hear(2_000);
    expect(connections).toHaveLength(2);
    connections[1].ready();
    // The three seconds before the pause, to know who is who.
    expect(connections[1].heardMs).toBe(5_000);
    connections[1].final(
      0,
      ["s1", "one two", 1_000, 3_000],
      ["s1", "three", 3_500, 4_500],
    );
    expect(texts(finals)).toEqual(["one two", "three"]);
    expect(speakersOf(finals)).toEqual(["mic-1", "mic-1"]);
    expect(finals[1].start).toBe(63_500);
  });

  it("waits for the last words when it stops", async () => {
    hear(3_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "the en", 1_000, 2_000]);
    let isStopped = false;
    const stopped = stream.stop().then(() => (isStopped = true));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(isStopped).toBe(false);
    connections[0].final(0, ["s1", "The end.", 1_000, 2_500]);
    connections[0].end({ type: "ended", reason: "finished" });
    await stopped;
    expect(texts(finals)).toEqual(["The end."]);
    expect(drafts).toEqual([]);
  });

  it("keeps the drafts when the last words do not come", async () => {
    hear(3_000);
    connections[0].ready();
    connections[0].draft(0, ["s1", "the en", 1_000, 2_000]);
    const stopped = stream.stop();
    await vi.advanceTimersByTimeAsync(10_000);
    await stopped;
    expect(texts(finals)).toEqual(["the en"]);
    expect(connections[0].isClosed).toBe(true);
  });

  it("still sends what it heard when it stops before it is connected", async () => {
    hear(1_000);
    const stopped = stream.stop();
    connections[0].ready();
    expect(connections[0].heardMs).toBe(1_000);
    expect(connections[0].isFinished).toBe(true);
    connections[0].final(0, ["s1", "short", 0, 900]);
    connections[0].end({ type: "ended", reason: "finished" });
    await stopped;
    expect(texts(finals)).toEqual(["short"]);
  });

  it("sends silence for a source that gives nothing", () => {
    hear(1_000);
    connections[0].ready();
    vi.advanceTimersByTime(9_000);
    expect(connections[0].heardMs).toBeGreaterThan(8_000);
    // The late start of it is not sent twice.
    at = 10_000;
    hear(1_000);
    expect(connections[0].heardMs).toBeCloseTo(11_000, -3);
  });

  it("lets the connection go after minutes of silence", () => {
    hear(1_000);
    connections[0].ready();
    hear(3 * 60_000, 0);
    expect(connections[0].isFinished).toBe(true);
    connections[0].end({ type: "ended", reason: "finished" });
    hear(60_000, 0);
    expect(connections).toHaveLength(1);
    expect(states.at(-1)).toBe("idle");
    hear(200);
    expect(connections).toHaveLength(2);
  });

  it("marks what is only the loudspeaker, also within a turn", () => {
    hear(10_000);
    connections[0].ready();
    echoes = [{ start: 0, end: 4_000 }];
    connections[0].final(0, ["s1", "from the other side", 0, 4_000]);
    expect(finals[0]).toMatchObject({ echo: true });
    expect(finals[0].turns?.[0]?.speaker).toBeUndefined();
    connections[0].final(1, ["s2", "a b c d e f g h", 0, 8_000]);
    expect(finals.slice(1).map(({ text, echo }) => [text, echo])).toEqual([
      ["a b c d", true],
      ["e f g h", undefined],
    ]);
  });
});
