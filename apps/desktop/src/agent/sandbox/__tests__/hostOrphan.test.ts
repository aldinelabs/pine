// @vitest-environment node
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import hostSource from "../host.mjs?raw";

/** Stands in for the sandbox runtime; this is about the supervisor alone. */
const RUNTIME = `data:text/javascript,${encodeURIComponent(`
export const SandboxManager = {
  initialize: async () => {},
  wrapWithSandbox: async (command) => command,
  reset: async () => {},
};
export const SandboxRuntimeConfigSchema = { parse: (config) => config };
export const getDefaultWritePaths = () => [];
`)}`;

/** Stands in for the agent: starts the supervisor as Pine's does. */
const AGENT = `
const { spawn } = require("node:child_process");
const [source, request] = JSON.parse(process.env.TEST_AGENT);
const host = spawn(process.execPath, ["--input-type=module", "-e", source],
  { detached: true, stdio: ["pipe", "pipe", "pipe", "pipe"] });
host.stdin.end(JSON.stringify(request));
setInterval(() => {}, 1000);
`;

let directory: string;
let command: number | undefined;

beforeEach(async () => {
  command = undefined;
  directory = await mkdtemp(path.join(tmpdir(), "pine-host-orphan-"));
});

afterEach(async () => {
  if (command && isRunning(command)) process.kill(command, "SIGKILL");
  await rm(directory, { recursive: true, force: true });
});

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

it.skipIf(process.platform === "win32")(
  "ends the command when the agent is gone without stopping it",
  async () => {
    const request = {
      id: "1",
      command: "echo $$ > pid; while :; do sleep 1; done",
      shell: "/bin/bash",
      cwd: directory,
      env: { PATH: "/usr/bin:/bin" },
      runtimeUrl: RUNTIME,
      config: { filesystem: { denyWrite: [], allowRead: [] } },
    };
    const agent = spawn(process.execPath, ["-e", AGENT], {
      env: {
        ...process.env,
        TEST_AGENT: JSON.stringify([hostSource, request]),
      },
      stdio: "ignore",
    });
    const pid = await vi.waitFor(
      async () => {
        const text = await readFile(path.join(directory, "pid"), "utf8");
        if (!Number(text)) throw new Error("The command is not running yet.");
        return Number(text);
      },
      { timeout: 10_000 },
    );
    command = pid;
    agent.kill("SIGKILL");
    await vi.waitFor(() => expect(isRunning(pid)).toBe(false), {
      timeout: 6_000,
    });
  },
  20_000,
);
