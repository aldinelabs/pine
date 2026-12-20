// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forkAgentProcess } from "../../server/agentProcess";
import { AgentProcessHost } from "../agentProcessHost";

/**
 * An agent with the children Pine's has: a supervisor in a session of its own
 * with a command under it, and a server on pipes that outlives their end.
 * Each ignores a polite request to end when `stubborn`.
 */
const AGENT = `
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const [directory, stubborn, stuck] = process.env.TEST_AGENT.split("|");
const ignore = stubborn === "yes" ? "process.on('SIGTERM',()=>{});" : "";
const note = (name) =>
  "require('fs').writeFileSync(" + JSON.stringify(directory + "/" + name) + ",String(process.pid));";
const stay = "setInterval(()=>{},1000);";
const command = ignore + note("command") + stay;
const supervisor =
  ignore + note("supervisor") +
  "require('child_process').spawn(process.execPath,['-e'," + JSON.stringify(command) +
  "],{detached:true,stdio:'ignore'});" + stay;
spawn(process.execPath, ["-e", supervisor], { detached: true, stdio: ["pipe", "pipe", "pipe"] });
spawn(process.execPath, ["-e", ignore + note("server") + stay], { stdio: ["pipe", "pipe", "pipe"] });
writeFileSync(directory + "/agent", String(process.pid));
process.on("message", (message) => {
  if (stuck === "yes") for (;;);
  process.send({ type: "response", id: message.id, ok: true, result: {} });
});
process.send({ type: "ready" });
`;

const NAMES = ["agent", "supervisor", "command", "server"];
let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-agent-tree-"));
});

afterEach(async () => {
  for (const pid of await pids().catch(() => []))
    if (isRunning(pid)) process.kill(pid, "SIGKILL");
  await rm(directory, { recursive: true, force: true });
});

function pids(): Promise<number[]> {
  return Promise.all(
    NAMES.map(async (name) => {
      const pid = Number(await readFile(path.join(directory, name), "utf8"));
      if (!pid) throw new Error(`${name} is not running yet.`);
      return pid;
    }),
  );
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function start(options: { stubborn: boolean; stuck: boolean }) {
  const file = path.join(directory, "agent.mjs");
  await writeFile(file, AGENT);
  const flag = (value: boolean) => (value ? "yes" : "no");
  const host = new AgentProcessHost(() =>
    forkAgentProcess(file, {
      ...process.env,
      TEST_AGENT: [directory, flag(options.stubborn), flag(options.stuck)].join(
        "|",
      ),
    }),
  );
  void host.abort("session").catch(() => undefined);
  const running = await vi.waitFor(pids, { timeout: 10_000, interval: 50 });
  expect(running.every(isRunning)).toBe(true);
  return { host, running };
}

describe.skipIf(process.platform === "win32")("ending the agent", () => {
  it("ends what it left running along with it", async () => {
    const { host, running } = await start({ stubborn: false, stuck: false });
    await host.dispose();
    await vi.waitFor(() => expect(running.filter(isRunning)).toEqual([]));
  }, 20_000);

  it("ends an agent that is stuck and children that refuse, in time", async () => {
    const { host, running } = await start({ stubborn: true, stuck: true });
    const startedAt = Date.now();
    await host.dispose(500);
    expect(Date.now() - startedAt).toBeLessThan(5_000);
    await vi.waitFor(() => expect(running.filter(isRunning)).toEqual([]));
  }, 20_000);
});
