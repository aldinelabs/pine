import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OCTAVO_CONTENT_DIRECTORY,
  OctavoContentService,
} from "../octavoContent";

let directory: string;
let now: number;
const fetch = vi.fn<(url: string) => Promise<Response>>();
const onContent = vi.fn();
const answer = (credits: string, maxAge = 300) =>
  Response.json(
    { notes: { credits } },
    { headers: { "Cache-Control": `public, max-age=${maxAge}` } },
  );
const start = (octavoUrl = "https://octavo.example") =>
  new OctavoContentService({
    octavoUrl,
    octavoResource: "https://octavo.example",
    directory,
    fetch,
    onContent,
    now: () => now,
  });
const credits = async (content: ReturnType<OctavoContentService["last"]>) =>
  (await content)?.notes?.credits;

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-content-"));
  now = 0;
  fetch.mockReset();
  onContent.mockReset();
});
afterEach(() => rm(directory, { recursive: true, force: true }));

describe("OctavoContentService", () => {
  it("asks once for as long as an answer holds", async () => {
    fetch.mockImplementation(() => Promise.resolve(answer("One", 60)));
    const service = start();
    await Promise.all([service.latest("en-US"), service.latest("en-US")]);
    now = 59_000;
    expect(await credits(service.latest("en-US"))).toBe("One");
    expect(fetch).toHaveBeenCalledOnce();
    now = 60_000;
    await service.latest("en-US");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps each language's last answer across a restart and an outage", async () => {
    fetch.mockImplementation((url) =>
      Promise.resolve(answer(url.endsWith("zh-CN") ? "一" : "One")),
    );
    const first = start();
    await first.latest("en-US");
    await first.latest("zh-CN");
    expect(onContent).toHaveBeenCalledTimes(2);

    fetch.mockRejectedValue(new Error("offline"));
    const second = start();
    expect(await credits(second.last("en-US"))).toBe("One");
    expect(await credits(second.latest("zh-CN"))).toBe("一");
    expect(await second.latest("fr-FR")).toBeUndefined();
    expect(onContent).toHaveBeenCalledTimes(2);
  });

  it("still has the last answer after Octavo moved to another address", async () => {
    fetch.mockResolvedValueOnce(answer("One"));
    await start().latest("en-US");
    fetch.mockRejectedValue(new Error("offline"));
    const moved = start("https://octavo.moved.example");
    expect(await credits(moved.latest("en-US"))).toBe("One");
    expect(fetch.mock.lastCall?.[0]).toMatch(
      /^https:\/\/octavo\.moved\.example\//,
    );
  });

  it("asks again soon after a failure, and keeps the last through nonsense", async () => {
    fetch.mockResolvedValueOnce(answer("One", 0));
    const service = start();
    await service.latest("en-US");
    fetch.mockResolvedValueOnce(Response.json({ plans: "none" }));
    expect(await credits(service.latest("en-US"))).toBe("One");
    now = 30_000;
    fetch.mockResolvedValueOnce(answer("Two"));
    expect(await credits(service.latest("en-US"))).toBe("Two");
  });

  it("does without a damaged file", async () => {
    fetch.mockImplementation(() => Promise.resolve(answer("One")));
    await start().latest("en-US");
    const folder = path.join(directory, OCTAVO_CONTENT_DIRECTORY);
    const [file] = await readdir(folder);
    await writeFile(path.join(folder, file), "{");
    expect(await start().last("en-US")).toBeUndefined();
  });
});
