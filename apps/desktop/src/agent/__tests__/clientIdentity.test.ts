// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import http, { type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  createAgentSession,
  ModelRuntime,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, expect, it } from "vitest";
import { version } from "../../../package.json";
import { identifyAsPine, pineIdentityHeaders } from "../clientIdentity";

const userAgent = `Pine/${version} (${process.platform}; ${process.arch})`;

let directory: string;
let server: http.Server;
let requests: IncomingHttpHeaders[];

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-identity-"));
  requests = [];
  server = http.createServer((request, response) => {
    requests.push(request.headers);
    request.resume();
    response.writeHead(400, { "content-type": "application/json" });
    response.end('{"error":{"message":"no"}}');
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(directory, { force: true, recursive: true });
});

async function createRuntime(
  providerId: string,
  api: string,
  headers?: Record<string, string>,
): Promise<ModelRuntime> {
  const { port } = server.address() as AddressInfo;
  const modelsPath = path.join(directory, "models.json");
  // Shaped like a ChatGPT token, which Codex requests read the account from.
  const claims = Buffer.from(
    JSON.stringify({
      "https://api.openai.com/auth": { chatgpt_account_id: "test" },
    }),
  ).toString("base64url");
  await writeFile(
    modelsPath,
    JSON.stringify({
      providers: {
        [providerId]: {
          api,
          apiKey: `test.${claims}.test`,
          baseUrl: `http://127.0.0.1:${port}/v1`,
          ...(headers ? { headers } : {}),
          models: [{ id: "test-model" }],
        },
      },
    }),
  );
  return identifyAsPine(
    await ModelRuntime.create({
      authPath: path.join(directory, "auth.json"),
      modelsPath,
      modelsStorePath: path.join(directory, "models-store.json"),
    }),
  );
}

it("names Pine to OpenRouter in a conversation", async () => {
  const modelRuntime = await createRuntime("openrouter", "openai-completions");
  const { session } = await createAgentSession({
    agentDir: directory,
    cwd: directory,
    model: modelRuntime.getModel("openrouter", "test-model"),
    modelRuntime,
    sessionManager: SessionManager.inMemory(directory),
  });
  await session.prompt("hello").catch(() => undefined);
  session.dispose();
  expect(requests[0]).toMatchObject({
    "http-referer": "https://aldine.cn/en/pine/",
    "user-agent": userAgent,
    "x-openrouter-categories": "programming-app,personal-agent",
    "x-openrouter-title": "Pine",
  });
});

it("names Pine to Codex", async () => {
  const runtime = await createRuntime("test", "openai-codex-responses");
  await runtime.completeSimple(
    runtime.getModel("test", "test-model")!,
    { messages: [{ role: "user", content: "hello", timestamp: 0 }] },
    { transport: "sse", maxRetries: 0 },
  );
  expect(requests[0]).toMatchObject({
    originator: "pine",
    "user-agent": userAgent,
  });
});

it("keeps headers the user configured", async () => {
  const runtime = await createRuntime("test", "openai-completions", {
    "User-Agent": "mine",
  });
  await runtime.completeSimple(runtime.getModel("test", "test-model")!, {
    messages: [{ role: "user", content: "hello", timestamp: 0 }],
  });
  expect(requests[0]["user-agent"]).toBe("mine");
});

it("adds attribution only for services that take it", () => {
  expect(pineIdentityHeaders()).toEqual({ "User-Agent": userAgent });
  expect(pineIdentityHeaders({ provider: "openrouter" })).toMatchObject({
    "User-Agent": userAgent,
    "X-OpenRouter-Title": "Pine",
  });
});
