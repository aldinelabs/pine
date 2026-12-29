// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CloudFeatures, type CloudFeaturesOptions } from "../cloudFeatures";

let directory: string;
let userId: string | undefined;
let answer: () => Response | Promise<Response>;
let sent: string[];
const onChange = vi.fn();
const open: CloudFeatures[] = [];

const filePath = () => path.join(directory, "cloud-features.json");
const says = (cloud: unknown) => () => Response.json({ cloud });

async function start(options: Partial<CloudFeaturesOptions> = {}) {
  const features = new CloudFeatures({
    issuer: "https://account.test",
    fetch: (url, init) => {
      const { Authorization } = init?.headers as Record<string, string>;
      sent.push(`${url} ${Authorization}`);
      return Promise.resolve(answer());
    },
    accessToken: (rejected) =>
      Promise.resolve(rejected ? "renewed" : (userId ?? "")),
    userId: () => userId,
    filePath: filePath(),
    onChange,
    soonMs: 0,
    ...options,
  });
  open.push(features);
  await features.load();
  features.start();
  await features.check();
  return features;
}

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-cloud-features-"));
  userId = "ann";
  answer = says(false);
  sent = [];
  onChange.mockReset();
});
afterEach(async () => {
  for (const features of open.splice(0)) features.stop();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

it("is off unless Aldine Account says otherwise", async () => {
  const features = await start();
  expect(sent).toEqual(["https://account.test/api/features Bearer ann"]);
  expect(features.isOn).toBe(false);
  expect(features.wasOn).toBe(false);
  expect(onChange).not.toHaveBeenCalled();
});

it.each([
  ["a page", () => new Response("<html>")],
  ["another shape", says("yes")],
  ["an error", () => new Response(null, { status: 500 })],
])("stays off with %s for an answer", async (_name, given) => {
  answer = given;
  expect((await start()).isOn).toBe(false);
});

it("comes and goes while Pine runs", async () => {
  const features = await start({ checkIntervalMs: 5 });
  answer = says(true);
  await vi.waitFor(() => expect(features.isOn).toBe(true));
  expect(onChange).toHaveBeenCalledTimes(1);
  answer = says(false);
  await vi.waitFor(() => expect(features.isOn).toBe(false));
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(features.wasOn).toBe(true);
});

it("keeps the last answer without a network, also after a restart", async () => {
  answer = says(true);
  const features = await start({ retryMs: 5 });
  answer = () => Promise.reject(new TypeError("offline"));
  await features.check();
  expect(features.isOn).toBe(true);
  features.stop();

  const again = await start({ retryMs: 5 });
  expect(again.isOn).toBe(true);
  // It asks again before long, and then hears of a change.
  answer = says(false);
  await vi.waitFor(() => expect(again.isOn).toBe(false));
  expect(JSON.parse(await readFile(filePath(), "utf8"))).toEqual({
    userId: "ann",
    cloud: false,
  });
});

it("is about the person who is signed in", async () => {
  answer = says(true);
  const features = await start();
  expect(features.isOn).toBe(true);
  userId = undefined;
  features.accountChanged();
  expect(features.isOn).toBe(false);

  userId = "ben";
  answer = says(false);
  features.accountChanged();
  expect(features.isOn).toBe(false);
  await features.check();
  expect(features.isOn).toBe(false);
});

it("drops an answer about someone who left meanwhile", async () => {
  let reply: (response: Response) => void = () => undefined;
  const features = await start();
  answer = () => new Promise((resolve) => (reply = resolve));
  const checking = features.check();
  await vi.waitFor(() => expect(sent).toHaveLength(2));
  userId = "ben";
  answer = says(false);
  features.accountChanged();
  reply(Response.json({ cloud: true }));
  await checking;
  await features.check();
  expect(features.isOn).toBe(false);
  userId = "ann";
  expect(features.isOn).toBe(false);
});

it("renews a token that was refused once", async () => {
  answer = () =>
    sent.length === 1
      ? new Response(null, { status: 401 })
      : Response.json({ cloud: true });
  const features = await start();
  expect(features.isOn).toBe(true);
  expect(sent.map((request) => request.split(" ").at(-1))).toEqual([
    "ann",
    "renewed",
  ]);
});

it("asks at once when a service refuses, but not again and again", async () => {
  answer = says(true);
  const features = await start({ soonMs: 60_000 });
  const refused = features.watching(() =>
    Promise.resolve(new Response(null, { status: 403 })),
  );
  await refused("https://sync.test");
  expect(sent).toHaveLength(1);

  const eager = await start();
  answer = says(false);
  const response = await eager.watching(() =>
    Promise.resolve(new Response(null, { status: 403 })),
  )("https://sync.test");
  expect(response.status).toBe(403);
  await vi.waitFor(() => expect(eager.isOn).toBe(false));
});

it("starts without what it cannot read", async () => {
  await writeFile(filePath(), "{");
  expect((await start()).isOn).toBe(false);
});
