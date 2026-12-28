// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LinkRequests } from "../../main/remote/linkRequests";
import {
  TerminalLinkRequests,
  TerminalSignIn,
  allowDevice,
  readCallbackAddress,
} from "../accountCli";

const AUTHORIZE =
  "https://account.test/authorize?redirect_uri=http%3A%2F%2F127.0.0.1%3A4100%2Fcallback";

describe("a device that asks a server", () => {
  let directory: string;
  let lines: string[];
  let requests: LinkRequests;
  let terminal: TerminalLinkRequests;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "pine-account-cli-"));
    lines = [];
    terminal = new TerminalLinkRequests({
      dataDirectory: directory,
      requests: () => requests,
      write: (line) => lines.push(line),
      pollMs: 20,
    });
    requests = new LinkRequests({
      onChange: () => terminal.update(requests.list()),
    });
  });
  afterEach(async () => {
    terminal.stop();
    await rm(directory, { recursive: true, force: true });
  });

  const ask = () => {
    void requests.begin("laptop", "s");
    return requests.ask("s", {
      name: "Lap\u001b[2Jtop",
      kind: "desktop",
      code: "012345",
    });
  };

  it("is let in by the digits it shows, which are not printed", async () => {
    const answer = ask();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Lap\[2Jtop, .*remote allow/);
    expect(lines[0]).not.toContain("012345");
    await expect(allowDevice(directory, "012345")).resolves.toContain(
      "Allowed",
    );
    await expect(answer).resolves.toBe("allowed");
  });

  it("is not let in by other digits", async () => {
    void ask();
    await expect(allowDevice(directory, "999999", 300)).rejects.toThrow(
      /No device/,
    );
    expect(requests.list()).toHaveLength(1);
  });

  it("is not let in by digits from before it asked", async () => {
    await expect(allowDevice(directory, "012345", 300)).rejects.toThrow();
    void ask();
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(requests.list()).toHaveLength(1);
  });
});

describe("signing in from a terminal", () => {
  it("takes only the address this sign-in ends at", () => {
    const good = "http://127.0.0.1:4100/callback?code=a&state=b";
    expect(readCallbackAddress(` ${good}\n`, AUTHORIZE)).toBe(good);
    for (const other of [
      "http://127.0.0.1:4101/callback?code=a",
      "http://127.0.0.1:4100/other",
      "https://evil.test/callback",
      "nonsense",
    ])
      expect(readCallbackAddress(other, AUTHORIZE)).toBeUndefined();
  });

  it("finishes with the address pasted from another computer", async () => {
    const answers = ["nonsense", "http://127.0.0.1:4100/callback?code=a"];
    const close = vi.fn();
    const written: string[] = [];
    let finish: () => void = () => undefined;
    const fetched = new Promise<void>((resolve) => (finish = resolve));
    const get = vi.fn(() => {
      finish();
      return Promise.resolve(new Response("ok"));
    });
    const signIn: TerminalSignIn = new TerminalSignIn({
      write: (text) => written.push(text),
      prompt: () => ({
        question: () => Promise.resolve(answers.shift()!),
        close,
      }),
      fetch: get,
    });
    await signIn.run({
      signIn: async () => {
        await signIn.open(AUTHORIZE);
        await fetched;
        return { ok: true };
      },
    });
    expect(get).toHaveBeenCalledTimes(1);
    expect(written[0]).toContain(AUTHORIZE);
    expect(written.at(-1)).toBe("Signed in to Aldine Account.");
    await vi.waitFor(() => expect(close).toHaveBeenCalled());
  });
});
