// @vitest-environment node
import { createHash, randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { beforeEach, describe, expect, it } from "vitest";
import { SentBodies, slimFetch } from "../octavoBody";

/** Octavo as far as bodies go, see `src/kept.ts` in its repository. */
let kept: Map<string, Buffer>;
let seconds: number;
let status: number;
let received: { whole: string; size: number; partial: boolean }[];
let refused: number;

const octavo = (_url: string, init: RequestInit = {}): Promise<Response> => {
  const headers = new Headers(init.headers);
  const sent =
    typeof init.body === "string"
      ? Buffer.from(init.body)
      : Buffer.from(init.body as Uint8Array<ArrayBuffer>);
  let whole =
    headers.get("content-encoding") === "gzip" ? gunzipSync(sent) : sent;
  const base = headers.get("x-octavo-body-base")?.split(" ");
  const key = headers.get("x-octavo-body-key");
  if (base) {
    const before = kept.get(`${key} ${base[0]}`);
    if (!before) {
      refused += 1;
      return Promise.resolve(new Response("{}", { status: 409 }));
    }
    whole = Buffer.concat([
      before.subarray(0, Number(base[1])),
      whole,
      before.subarray(before.byteLength - Number(base[2])),
    ]);
  }
  const id = headers.get("x-octavo-body-id");
  if (id) {
    expect(createHash("sha256").update(whole).digest("hex")).toBe(id);
    kept.set(`${key} ${id}`, whole);
  }
  received.push({
    whole: whole.toString(),
    size: sent.byteLength,
    partial: base !== undefined,
  });
  return Promise.resolve(
    new Response("ok", {
      status,
      headers: id && seconds ? { "x-octavo-body-kept": String(seconds) } : {},
    }),
  );
};

/** Text that gzip cannot shorten much. */
const noise = (bytes: number) => randomBytes(bytes / 2).toString("hex");
const conversation = (...messages: string[]) =>
  JSON.stringify({
    model: "m",
    messages: messages.map((content) => ({ role: "user", content })),
    stream: true,
    tools: [{ name: "bash", description: "运行命令 🌲" }],
  });

let send: (body: string, id?: string) => Promise<Response>;

beforeEach(() => {
  kept = new Map();
  seconds = 600;
  status = 200;
  received = [];
  refused = 0;
  const sent = new SentBodies();
  send = (body, id = "a") =>
    slimFetch(octavo, { id, sent })("https://octavo.test/v1/chat", {
      method: "POST",
      body,
    });
});

describe("requests of one conversation", () => {
  const first = noise(60_000);

  it("carry only what is new once Octavo has the rest", async () => {
    const bodies = [
      conversation(first),
      conversation(first, "第二句 🌲"),
      // The two begin with the same bytes of a character.
      conversation(first, "第二句 🌳", "three"),
    ];
    for (const body of bodies) await send(body);
    expect(received.map(({ whole }) => whole)).toEqual(bodies);
    expect(received.map(({ partial }) => partial)).toEqual([false, true, true]);
    expect(received[1]?.size).toBeLessThan(200);
    expect(received[2]?.size).toBeLessThan(200);
  });

  it("go out whole, once, when Octavo has forgotten", async () => {
    await send(conversation(first));
    kept.clear();
    const response = await send(conversation(first, "two"));
    expect(response.status).toBe(200);
    expect(refused).toBe(1);
    expect(received.at(-1)).toMatchObject({
      whole: conversation(first, "two"),
      partial: false,
    });
    await send(conversation(first, "two", "three"));
    expect(received.at(-1)?.partial).toBe(true);
  });

  it("go out whole while Octavo keeps nothing", async () => {
    seconds = 0;
    await send(conversation(first));
    await send(conversation(first, "two"));
    expect(received.map(({ partial }) => partial)).toEqual([false, false]);
  });

  it("do not build on a request that failed or on another conversation", async () => {
    status = 500;
    await send(conversation(first));
    status = 200;
    await send(conversation(first, "two"));
    await send(conversation(first, "two"), "b");
    expect(received.map(({ partial }) => partial)).toEqual([
      false,
      false,
      false,
    ]);
    const keys = new Set([...kept.keys()].map((name) => name.split(" ")[0]));
    expect(keys.size).toBe(3);
  });

  it("go out whole when little is left of the one before", async () => {
    await send(conversation(first));
    await send(conversation(noise(60_000)));
    expect(received[1]?.partial).toBe(false);
  });
});

it("forgets the conversations used longest ago past its limit", () => {
  const sent = new SentBodies();
  const body = (size: number) => ({
    id: "",
    key: "",
    bytes: Buffer.alloc(size),
    until: Infinity,
  });
  sent.remember("a", body(20_000_000));
  sent.remember("b", body(20_000_000));
  sent.remember("a", body(20_000_000));
  sent.remember("c", body(20_000_000));
  expect(["a", "b", "c"].filter((id) => sent.find(id))).toEqual(["a", "c"]);
});
