// @vitest-environment node
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { convertToLlm, SessionManager } from "@earendil-works/pi-coding-agent";
import {
  fauxAssistantMessage,
  fauxThinking,
  fauxToolCall,
} from "@earendil-works/pi-ai/providers/faux";
import {
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PINE_APPROVAL_DECISION_ENTRY,
  PINE_APPROVAL_MODE_ENTRY,
  PINE_LIVE_CONTEXT_ENTRY,
  PINE_ORCHESTRATOR_ENTRY,
  PINE_STOPPED_TOOL_CALL_ENTRY,
  type PineTextMessage,
  replySuggestionFromBranch,
} from "../../shared/sessions";
import {
  PINE_SESSION_FORK_MESSAGE,
  SESSION_FORK_NOTICE,
} from "../../shared/sessionFork";
import { deleteTurnFromSession } from "../../agent/runtime/turn-deletion";
import { ProjectSessionService, SEARCH_INDEX_FILE } from "../sessions";
import { serializeAttachmentMessage } from "../../shared/attachments";

const temporaryDirectories: string[] = [];

async function createTemporaryProjectData(): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "pine-sessions-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

function serviceOptions(rootPath: string) {
  return {
    cacheRoot: path.join(rootPath, "cache"),
    cwd: path.join(rootPath, "source"),
    sessionsRoot: path.join(rootPath, "sessions"),
  };
}

function textOf(message: Pick<PineTextMessage, "blocks">): string {
  return message.blocks
    .map((block) => (block.type === "text" ? (block.text ?? "") : ""))
    .join("");
}

interface TestRepository {
  sessionsRoot: string;
}

interface TestSession {
  manager: SessionManager;
  metadata: { id: string; path: string };
  setName(name: string): Promise<void>;
}

function createRepository(sessionsRoot: string): TestRepository {
  return { sessionsRoot };
}

function createSession(
  repository: TestRepository,
  cwd: string,
): Promise<TestSession> {
  const manager = SessionManager.create(
    cwd,
    path.join(repository.sessionsRoot, path.basename(cwd)),
  );
  return Promise.resolve({
    manager,
    metadata: { id: manager.getSessionId(), path: manager.getSessionFile()! },
    setName: (name) => {
      manager.appendSessionInfo(name);
      return Promise.resolve();
    },
  });
}

async function appendMessage(
  session: TestSession,
  message: AgentMessage,
): Promise<void> {
  session.manager.appendMessage(message as never);
  return Promise.resolve();
}

async function appendCustomEntry(
  session: TestSession,
  customType: string,
  data: Record<string, unknown>,
): Promise<void> {
  session.manager.appendCustomEntry(customType, data);
  return Promise.resolve();
}

async function appendCompaction(
  session: TestSession,
  summary: string,
  tokensBefore: number,
): Promise<void> {
  session.manager.appendCompaction(summary, null, tokensBefore);
  return Promise.resolve();
}

describe("ProjectSessionService", () => {
  it("lists every session for an empty query, however many there are", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const ids: string[] = [];
    for (let index = 0; index < 60; index += 1) {
      const session = await createSession(repository, options.cwd);
      await appendMessage(session, {
        role: "user",
        content: `Question ${index}`,
        timestamp: Date.UTC(2026, 0, 1, 0, index),
      });
      await appendMessage(session, fauxAssistantMessage("Answer"));
      ids.push(session.metadata.id);
    }

    const service = await ProjectSessionService.create(options);
    try {
      const listed = (await service.search("")).map(({ id }) => id);
      expect(new Set(listed)).toEqual(new Set(ids));
      expect(listed).toHaveLength(60);
    } finally {
      await service.dispose();
    }
  });

  it("heals legacy context edits for history reads without changing agent context or the source file", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const manager = SessionManager.create(
      options.cwd,
      path.join(options.sessionsRoot, "legacy"),
    );
    const omittedId = manager.appendMessage({
      role: "user",
      content: "Original omitted message",
      timestamp: Date.now(),
    });
    manager.appendMessage(fauxAssistantMessage("Original reply"));
    manager.appendContextEdit(omittedId, null);
    const replacedId = manager.appendMessage({
      role: "user",
      content: "Original replaced message",
      timestamp: Date.now(),
    });
    manager.appendContextEdit(replacedId, { content: "Replacement context" });
    manager.appendMessage({
      role: "user",
      content: "Latest message",
      timestamp: Date.now(),
    });
    const sessionFile = manager.getSessionFile()!;
    const sessionId = manager.getSessionId();
    const original = await readFile(sessionFile, "utf8");
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.search("Latest message")).resolves.toEqual([
        expect.objectContaining({ id: sessionId }),
      ]);
      const page = await service.loadMessages(sessionId, undefined, 1);
      expect(page.messages.map(textOf)).toEqual(["Latest message"]);
      const earlier = await service.loadMessages(sessionId, page.nextBefore);
      expect(earlier.messages.map(textOf)).toEqual([
        "Original omitted message",
        "Original reply",
        "Original replaced message",
      ]);
      const exported = await service.exportSession(sessionId, "auto-approve");
      expect(exported.markdown).toContain("Original omitted message");
      expect(exported.markdown).toContain("Latest message");
      await expect(service.attachmentTitle(sessionId)).resolves.toEqual({
        title: "Original omitted message",
        updatedAt: expect.any(String),
      });
      expect(await readFile(sessionFile, "utf8")).toBe(original);

      const reopened = SessionManager.open(sessionFile);
      expect(reopened.buildSessionContext()).toEqual(
        manager.buildSessionContext(),
      );
      expect(JSON.stringify(reopened.buildSessionContext())).not.toContain(
        "Original omitted message",
      );
      expect(JSON.stringify(reopened.buildSessionContext())).toContain(
        "Replacement context",
      );
      reopened.appendMessage({
        role: "user",
        content: "Continued message",
        timestamp: Date.now(),
      });
      await expect(service.search("Continued message")).resolves.toHaveLength(
        1,
      );
    } finally {
      await service.dispose();
    }
  });

  it("keeps a user message's attachments in the outline", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const manager = SessionManager.create(
      options.cwd,
      path.join(options.sessionsRoot, "attached"),
    );
    const attachment = {
      name: "image.jpg",
      path: path.join(rootPath, "attachments", "a.jpg"),
      extension: "jpg",
      kind: "file" as const,
      size: 3,
      modifiedAt: "2026-12-01T00:00:00.000Z",
    };
    manager.appendMessage({
      role: "user",
      content: serializeAttachmentMessage([attachment], "Which lamp is it?"),
      timestamp: Date.now(),
    });
    manager.appendMessage(fauxAssistantMessage("Looking."));
    const sessionId = manager.getSessionId();
    const service = await ProjectSessionService.create(options);

    try {
      const page = await service.loadMessages(sessionId, undefined, 1, true);
      expect(page.outline?.[0]?.blocks).toEqual([
        { type: "attachments", attachments: [attachment] },
        { type: "text", text: "Which lamp is it?" },
      ]);
      expect(page.outlineTurns).toEqual({
        [page.outline![0].id]: { tools: [], reply: "Looking." },
      });
    } finally {
      await service.dispose();
    }
  });

  it("keeps a closed session's reply suggestion in its own file until used", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const manager = SessionManager.create(
      options.cwd,
      path.join(options.sessionsRoot, "suggested"),
    );
    manager.appendMessage({
      role: "user",
      content: "Sort the files",
      timestamp: Date.now(),
    });
    manager.appendMessage(fauxAssistantMessage("Sorted."));
    const sessionId = manager.getSessionId();
    const sessionFile = manager.getSessionFile()!;
    const service = await ProjectSessionService.create(options);

    try {
      const alternatives = {
        alternatives: ["By date too", "Undo it"],
        index: 1,
      };
      const kept = await service.setReplySuggestion(sessionId, alternatives);
      expect(kept.replySuggestion).toEqual(alternatives);
      expect(
        replySuggestionFromBranch(SessionManager.open(sessionFile).getBranch()),
      ).toEqual(alternatives);

      const used = await service.setReplySuggestion(sessionId, null);
      expect(used.replySuggestion).toBeUndefined();
      expect(
        replySuggestionFromBranch(SessionManager.open(sessionFile).getBranch()),
      ).toBeUndefined();
    } finally {
      await service.dispose();
    }
  });

  it("shows and finds nothing of a deleted turn, and keeps an emptied session", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const manager = SessionManager.create(
      options.cwd,
      path.join(options.sessionsRoot, "deleted"),
    );
    for (const text of ["alpha", "bravo", "charlie"]) {
      manager.appendMessage({
        role: "user",
        content: `Question ${text}`,
        timestamp: Date.now(),
      });
      manager.appendMessage(fauxAssistantMessage(`Answer ${text}`));
    }
    const sessionId = manager.getSessionId();
    const service = await ProjectSessionService.create(options);
    const deleteTurn = (text: string) => {
      const target = manager
        .getBranch()
        .find(
          (entry) =>
            entry.type === "message" &&
            entry.message.role === "user" &&
            JSON.stringify(entry.message.content).includes(text),
        )!;
      deleteTurnFromSession(manager, target.id);
    };
    const texts = async (before?: string) =>
      (await service.loadMessages(sessionId, before, 2)).messages.map(textOf);

    try {
      expect(await service.search("bravo")).toHaveLength(1);

      deleteTurn("bravo");
      expect(await service.search("bravo")).toEqual([]);
      const newest = await service.loadMessages(sessionId, undefined, 2);
      expect(newest.messages.map(textOf)).toEqual([
        "Question charlie",
        "Answer charlie",
      ]);
      expect(await texts(newest.nextBefore)).toEqual([
        "Question alpha",
        "Answer alpha",
      ]);

      // The oldest loaded message goes; its place still marks what is earlier.
      deleteTurn("charlie");
      expect(await texts(newest.nextBefore)).toEqual([
        "Question alpha",
        "Answer alpha",
      ]);

      deleteTurn("alpha");
      expect(await texts()).toEqual([]);
      expect((await service.search("")).map(({ id }) => id)).toEqual([
        sessionId,
      ]);
      // Refreshing the list removes files nobody wrote in, not this one.
      expect((await service.describeSession(sessionId)).summary.id).toBe(
        sessionId,
      );
    } finally {
      await service.dispose();
    }
  });

  it("isolates unreadable sessions, retains their last index, and retries after repair", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const damaged = await createSession(repository, options.cwd);
    await appendMessage(damaged, {
      role: "user",
      content: "Previously indexed",
      timestamp: Date.now(),
    });
    const damagedMetadata = damaged.metadata;
    const original = await readFile(damagedMetadata.path, "utf8");
    const service = await ProjectSessionService.create(options);
    const warning = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(service.search("")).resolves.toHaveLength(1);
      await appendFile(damagedMetadata.path, "{broken json}\n", "utf8");
      const healthy = await createSession(repository, options.cwd);
      await appendMessage(healthy, {
        role: "user",
        content: "New healthy conversation",
        timestamp: Date.now(),
      });
      const unindexed = await createSession(repository, options.cwd);
      await appendMessage(unindexed, {
        role: "user",
        content: "Never indexed",
        timestamp: Date.now(),
      });
      const unindexedPath = unindexed.metadata.path;
      await appendFile(unindexedPath, "{broken json}\n", "utf8");
      const unindexedSource = await readFile(unindexedPath, "utf8");
      await expect(service.search("")).resolves.toHaveLength(2);
      await expect(
        service.search("New healthy conversation"),
      ).resolves.toHaveLength(1);
      await expect(service.loadMessages(damagedMetadata.id)).rejects.toThrow();
      expect(warning).toHaveBeenCalled();
      expect(await readFile(damagedMetadata.path, "utf8")).toBe(
        `${original}{broken json}\n`,
      );
      expect(await readFile(unindexedPath, "utf8")).toBe(unindexedSource);
      await writeFile(damagedMetadata.path, original, "utf8");
      await expect(
        service.loadMessages(damagedMetadata.id),
      ).resolves.toMatchObject({
        messages: [{ blocks: [{ text: "Previously indexed" }] }],
      });
      await expect(service.search("")).resolves.toHaveLength(2);
    } finally {
      await service.dispose();
    }
  });

  it("keeps healed v3 sessions resumable after renaming and restarting", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const manager = SessionManager.create(
      options.cwd,
      path.join(options.sessionsRoot, "legacy"),
    );
    const targetId = manager.appendMessage({
      role: "user",
      content: "Rename this legacy conversation",
      timestamp: Date.now(),
    });
    manager.appendMessage(fauxAssistantMessage("Reply before context edit"));
    manager.appendContextEdit(targetId, null);
    const sessionFile = manager.getSessionFile()!;
    const original = await readFile(sessionFile, "utf8");
    const sessionId = manager.getSessionId();
    let service = await ProjectSessionService.create(options);

    try {
      expect(
        (await service.renameSession(sessionId, "Recovered conversation")).name,
      ).toBe("Recovered conversation");
      expect((await readFile(sessionFile, "utf8")).startsWith(original)).toBe(
        true,
      );
      const reopened = SessionManager.open(sessionFile);
      expect(reopened.getSessionId()).toBe(sessionId);
      expect(reopened.getSessionName()).toBe("Recovered conversation");
      expect(reopened.buildSessionContext()).toEqual(
        manager.buildSessionContext(),
      );
      reopened.appendMessage({
        role: "user",
        content: "Continue after rename",
        timestamp: Date.now(),
      });
      await service.dispose();
      service = await ProjectSessionService.create(options);
      await expect(service.search("Continue after rename")).resolves.toEqual([
        expect.objectContaining({
          id: sessionId,
          name: "Recovered conversation",
        }),
      ]);
      expect(
        (await service.loadMessages(sessionId)).messages.map(textOf),
      ).toEqual([
        "Rename this legacy conversation",
        "Reply before context edit",
        "Continue after rename",
      ]);
      await appendFile(sessionFile, "{broken json}\n", "utf8");
      const damagedSource = await readFile(sessionFile, "utf8");
      await expect(
        service.renameSession(sessionId, "Should fail"),
      ).rejects.toThrow();
      expect(await readFile(sessionFile, "utf8")).toBe(damagedSource);
    } finally {
      await service.dispose();
    }
  });

  it("searches session names and message content in English and Chinese", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    await createSession(repository, path.join(rootPath, "other-source"));
    const session = await createSession(repository, options.cwd);
    await session.setName("Search architecture");
    await appendMessage(session, {
      role: "user",
      content: "Investigate SQLite 全文搜索 for previous sessions",
      timestamp: Date.now(),
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.search("")).resolves.toEqual([
        expect.objectContaining({ id: metadata.id }),
      ]);
      await expect(service.search("SQLite")).resolves.toEqual([
        expect.objectContaining({
          id: metadata.id,
          name: "Search architecture",
        }),
      ]);
      await expect(service.search("全文搜索")).resolves.toEqual([
        expect.objectContaining({ id: metadata.id }),
      ]);
      await expect(service.search("全")).resolves.toEqual([
        expect.objectContaining({ id: metadata.id }),
      ]);
      await expect(service.search("搜索")).resolves.toEqual([
        expect.objectContaining({
          snippet:
            "Investigate SQLite 全文\u0001搜索\u0002 for previous sessions",
        }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("keeps the Orchestrator's conversations out of lists and search", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const plain = await createSession(repository, options.cwd);
    await appendMessage(plain, {
      role: "user",
      content: "Fix the homepage",
      timestamp: Date.now(),
    });
    const orchestrator = await createSession(repository, options.cwd);
    await appendCustomEntry(orchestrator, PINE_ORCHESTRATOR_ENTRY, {});
    await appendMessage(orchestrator, {
      role: "user",
      content: "Fix the homepage in Blog",
      timestamp: Date.now(),
    });
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.search("")).resolves.toEqual([
        expect.objectContaining({ id: plain.metadata.id }),
      ]);
      await expect(service.search("homepage")).resolves.toEqual([
        expect.objectContaining({ id: plain.metadata.id }),
      ]);
      await expect(service.orchestratorSessions()).resolves.toEqual([
        expect.objectContaining({
          id: orchestrator.metadata.id,
          orchestrator: true,
        }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("lists sessions whose index row has no Orchestrator flag", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const plain = await createSession(repository, options.cwd);
    await appendMessage(plain, {
      role: "user",
      content: "Fix the homepage",
      timestamp: Date.now(),
    });
    const indexing = await ProjectSessionService.create(options);
    await indexing.search("");
    await indexing.dispose();

    // An older build that predates the column can fill a newer table while
    // both run on one data directory, leaving the flag empty.
    const database = new DatabaseSync(
      path.join(options.cacheRoot, SEARCH_INDEX_FILE),
    );
    database.exec("UPDATE session_search SET orchestrator = NULL");
    database.close();

    const service = await ProjectSessionService.create(options);
    try {
      const listed = [expect.objectContaining({ id: plain.metadata.id })];
      await expect(service.search("")).resolves.toEqual(listed);
      await expect(service.search("ho")).resolves.toEqual(listed);
      await expect(service.search("homepage")).resolves.toEqual(listed);
      await expect(service.orchestratorSessions()).resolves.toEqual([]);
    } finally {
      await service.dispose();
    }
  });

  it("keeps its index when a build with another schema opens the data", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const plain = await createSession(repository, options.cwd);
    await appendMessage(plain, {
      role: "user",
      content: "Fix the homepage",
      timestamp: Date.now(),
    });
    const indexing = await ProjectSessionService.create(options);
    await indexing.search("");
    await indexing.dispose();

    // A build with another index schema keeps its own file and leaves ours.
    const otherBuild = new DatabaseSync(
      path.join(options.cacheRoot, "session-search.sqlite"),
    );
    otherBuild.exec(
      "CREATE TABLE IF NOT EXISTS session_search(x); PRAGMA user_version = 99;",
    );
    otherBuild.close();
    const ours = new DatabaseSync(
      path.join(options.cacheRoot, SEARCH_INDEX_FILE),
    );
    ours.exec("UPDATE session_search SET title = 'Kept row'");
    ours.close();

    const service = await ProjectSessionService.create(options);
    try {
      // A rebuilt index would read the title from the session file again.
      await expect(service.search("")).resolves.toEqual([
        expect.objectContaining({ id: plain.metadata.id, name: "Kept row" }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("lists sessions by their header line and skips other JSONL files", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    // A header longer than one read chunk must still be found whole.
    const longCwd = path.join(rootPath, "source-".padEnd(5_000, "x"));
    const directory = path.join(options.sessionsRoot, "source");
    await mkdir(directory, { recursive: true });
    const header = {
      type: "session",
      version: 3,
      id: "long-header-session",
      timestamp: "2026-10-01T00:00:00.000Z",
      cwd: longCwd,
    };
    const message = {
      type: "message",
      id: "m1",
      parentId: null,
      timestamp: "2026-10-01T00:00:01.000Z",
      message: { role: "user", content: "Long header", timestamp: 1 },
    };
    await writeFile(
      path.join(directory, "long.jsonl"),
      `${JSON.stringify(header)}\n${JSON.stringify(message)}\n`,
    );
    await writeFile(
      path.join(directory, "stray.jsonl"),
      `${JSON.stringify(message)}\n`,
    );
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.search("")).resolves.toEqual([
        expect.objectContaining({
          id: "long-header-session",
          preview: "Long header",
        }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("keeps sessions visible after the project's default folder changes", async () => {
    const rootPath = await createTemporaryProjectData();
    const previousCwd = path.join(rootPath, "previous-source");
    const nextCwd = path.join(rootPath, "next-source");
    const sessionsRoot = path.join(rootPath, "sessions");
    await Promise.all([
      mkdir(previousCwd, { recursive: true }),
      mkdir(nextCwd, { recursive: true }),
    ]);
    const repository = createRepository(sessionsRoot);
    const previousSession = await createSession(repository, previousCwd);
    await appendMessage(previousSession, {
      role: "user",
      content: "Conversation from the previous default folder",
      timestamp: Date.now(),
    });
    const metadata = previousSession.metadata;
    const service = await ProjectSessionService.create({
      cacheRoot: path.join(rootPath, "cache"),
      cwd: nextCwd,
      sessionsRoot,
    });

    try {
      await expect(service.search("")).resolves.toEqual([
        expect.objectContaining({ id: metadata.id }),
      ]);
      await expect(service.loadMessages(metadata.id)).resolves.toEqual(
        expect.objectContaining({
          messages: [
            expect.objectContaining({
              blocks: [
                {
                  type: "text",
                  text: "Conversation from the previous default folder",
                },
              ],
            }),
          ],
        }),
      );
    } finally {
      await service.dispose();
    }
  });

  it("reads the title a session attachment shows", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await session.setName("Architecture review");
    await appendMessage(session, {
      role: "user",
      content: "Review the event flow",
      timestamp: Date.now(),
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.attachmentTitle(metadata.id)).resolves.toEqual({
        title: "Architecture review",
        updatedAt: expect.any(String),
      });
    } finally {
      await service.dispose();
    }
  });

  it("loads text messages backwards with a stable cursor", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    for (const content of ["one", "two", "three", "four"]) {
      await appendMessage(session, {
        role: "user",
        content,
        timestamp: Date.now(),
      });
    }
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const newest = await service.loadMessages(
        metadata.id,
        undefined,
        2,
        true,
      );
      expect(newest.messages.map((message) => textOf(message))).toEqual([
        "three",
        "four",
      ]);
      expect(newest.outline?.map((message) => textOf(message))).toEqual([
        "one",
        "two",
        "three",
        "four",
      ]);
      expect(newest.hasMore).toBe(true);

      const earlier = await service.loadMessages(
        metadata.id,
        newest.nextBefore,
        2,
      );
      expect(earlier.messages.map((message) => textOf(message))).toEqual([
        "one",
        "two",
      ]);
      expect(earlier.hasMore).toBe(false);
    } finally {
      await service.dispose();
    }
  });

  it("replays the todo list with the first history page", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "Start",
      timestamp: Date.now(),
    });
    const snapshot = {
      tasks: [{ id: 1, subject: "Plan", status: "in_progress" as const }],
      nextId: 2,
    };
    for (const [index, tasks] of [[], snapshot.tasks].entries()) {
      await appendMessage(session, {
        role: "toolResult",
        toolCallId: `todo-${index}`,
        toolName: "todo",
        content: [{ type: "text", text: "Updated" }],
        details: { action: "update", params: {}, tasks, nextId: index + 1 },
        isError: false,
        timestamp: Date.now(),
      });
    }
    const service = await ProjectSessionService.create(options);

    try {
      const first = await service.loadMessages(
        session.metadata.id,
        undefined,
        50,
        true,
      );
      expect(first.todos).toEqual(snapshot);
      const page = await service.loadMessages(session.metadata.id);
      expect(page).not.toHaveProperty("todos");
    } finally {
      await service.dispose();
    }
  });

  it("keeps history cursors stable when a legacy session is reopened", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    const sessionId = "019cfe51-7166-79b9-a5b9-c652fcca9eab";
    const sessionDirectory = path.join(
      options.sessionsRoot,
      `--${options.cwd.replace(/^[/\\]/u, "").replace(/[/\\:]/gu, "-")}--`,
    );
    await Promise.all([
      mkdir(options.cwd, { recursive: true }),
      mkdir(sessionDirectory, { recursive: true }),
    ]);
    const records = [
      {
        type: "session",
        version: 3,
        id: sessionId,
        timestamp: "2026-01-01T00:00:00.000Z",
        cwd: options.cwd,
      },
      ...["one", "two", "three", "four"].map((content, index) => ({
        type: "message",
        id: `legacy0${index + 1}`,
        parentId: index === 0 ? null : `legacy0${index}`,
        timestamp: `2026-01-01T00:00:0${index + 1}.000Z`,
        message: {
          role: "user",
          content,
          timestamp: Date.UTC(2026, 0, 1, 0, 0, index + 1),
        },
      })),
    ];
    await writeFile(
      path.join(sessionDirectory, `legacy_${sessionId}.jsonl`),
      `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
      "utf8",
    );
    const service = await ProjectSessionService.create(options);

    try {
      const newest = await service.loadMessages(sessionId, undefined, 2);
      expect(newest.messages.map((message) => textOf(message))).toEqual([
        "three",
        "four",
      ]);
      expect(newest.nextBefore).toBe("seq:3");

      // loadMessages reopens the file each time; cursors are entry positions,
      // which stay stable because session files are append-only.
      const earlier = await service.loadMessages(
        sessionId,
        newest.nextBefore,
        2,
      );
      expect(earlier.messages.map((message) => textOf(message))).toEqual([
        "one",
        "two",
      ]);
      expect(earlier.hasMore).toBe(false);
    } finally {
      await service.dispose();
    }
  });

  it("restores thinking duration and completed tool calls", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    const toolCallId = "call-read-main";
    await appendMessage(
      session,
      fauxAssistantMessage(
        [
          fauxThinking("Find the relevant file."),
          fauxToolCall(
            "read",
            { path: "/project/src/main.ts" },
            {
              id: toolCallId,
            },
          ),
        ],
        { stopReason: "toolUse", timestamp: Date.now() - 1_500 },
      ),
    );
    await appendMessage(session, {
      role: "toolResult",
      toolCallId,
      toolName: "read",
      content: [{ type: "text", text: "export {}" }],
      isError: false,
      timestamp: Date.now(),
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.loadMessages(metadata.id);

      expect(result.messages).toEqual([
        expect.objectContaining({
          thinkingDurationMs: expect.any(Number),
          blocks: [
            { type: "thinking", thinking: "Find the relevant file." },
            {
              type: "toolCall",
              toolCall: expect.objectContaining({
                id: toolCallId,
                name: "read",
                status: "complete",
              }),
            },
          ],
        }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("restores calls a stop cut off as stopped, apart from real failures", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    // A parallel batch: one call failed on its own, one ended because of the
    // stop, and one never started.
    await appendMessage(
      session,
      fauxAssistantMessage(
        [
          fauxToolCall("read", { path: "/missing" }, { id: "call-failed" }),
          fauxToolCall("bash", { command: "sleep 60" }, { id: "call-stopped" }),
          fauxToolCall("read", { path: "/later" }, { id: "call-unstarted" }),
        ],
        { stopReason: "toolUse", timestamp: Date.now() - 1_000 },
      ),
    );
    await appendMessage(session, {
      role: "toolResult",
      toolCallId: "call-failed",
      toolName: "read",
      content: [{ type: "text", text: "ENOENT" }],
      isError: true,
      timestamp: Date.now(),
    });
    await appendCustomEntry(session, PINE_STOPPED_TOOL_CALL_ENTRY, {
      toolCallId: "call-stopped",
    });
    await appendMessage(session, {
      role: "toolResult",
      toolCallId: "call-stopped",
      toolName: "bash",
      content: [{ type: "text", text: "Command aborted" }],
      isError: true,
      timestamp: Date.now(),
    });
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.loadMessages(session.metadata.id);
      const toolCalls = result.messages.flatMap((message) =>
        message.blocks.flatMap((block) =>
          block.type === "toolCall" ? [block.toolCall] : [],
        ),
      );

      expect(
        toolCalls.map(({ id, status, stopped }) => ({ id, status, stopped })),
      ).toEqual([
        { id: "call-failed", status: "error", stopped: undefined },
        { id: "call-stopped", status: "error", stopped: true },
        { id: "call-unstarted", status: "error", stopped: true },
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("restores, exports and indexes a progress report as reply text", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    const toolCallId = "call-report";
    const acknowledgement = "Shown to the user. Continue working.";
    await appendMessage(session, {
      role: "user",
      content: "Why is the build slow?",
      timestamp: Date.now() - 2_000,
    });
    await appendMessage(
      session,
      fauxAssistantMessage(
        [
          { type: "text", text: "Let me check." },
          fauxToolCall(
            "report_progress",
            { content: "Probably the zanzibar cache." },
            { id: toolCallId },
          ),
        ],
        { stopReason: "toolUse", timestamp: Date.now() - 1_500 },
      ),
    );
    await appendMessage(session, {
      role: "toolResult",
      toolCallId,
      toolName: "report_progress",
      content: [{ type: "text", text: acknowledgement }],
      isError: false,
      timestamp: Date.now() - 1_000,
    });
    await appendMessage(
      session,
      fauxAssistantMessage([{ type: "text", text: "Confirmed." }]),
    );
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.loadMessages(metadata.id);
      expect(result.messages.map((message) => message.blocks)).toEqual([
        [{ type: "text", text: "Why is the build slow?" }],
        [
          { type: "text", text: "Let me check." },
          {
            type: "text",
            text: "Probably the zanzibar cache.",
            report: true,
          },
        ],
        [{ type: "text", text: "Confirmed." }],
      ]);

      const exported = await service.exportSession(metadata.id, "auto-approve");
      // The preamble and the report stay separate paragraphs.
      expect(exported.markdown).toContain(
        "Let me check.\n\nProbably the zanzibar cache.\n",
      );
      expect(exported.markdown).not.toContain("report_progress");
      expect(exported.markdown).not.toContain("#### Tool call");
      expect(exported.markdown).not.toContain(acknowledgement);

      await expect(service.search("zanzibar")).resolves.toEqual([
        expect.objectContaining({ id: metadata.id }),
      ]);
      await expect(service.search("Shown to the user")).resolves.toEqual([]);
    } finally {
      await service.dispose();
    }
  });

  it("finds only the successful presented path in persisted tool history", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    const presentedPath = path.join(rootPath, "tmp", "tool_probe.txt");
    await appendMessage(
      session,
      fauxAssistantMessage(
        [
          fauxToolCall(
            "ui_present_file",
            { path: presentedPath },
            { id: "present-ok" },
          ),
          fauxToolCall(
            "ui_present_file",
            { path: "/private/file" },
            { id: "present-error" },
          ),
          fauxToolCall("read", { path: "/private/file" }, { id: "read-call" }),
        ],
        { stopReason: "toolUse" },
      ),
    );
    for (const [toolCallId, toolName, isError, filePath] of [
      ["present-ok", "ui_present_file", false, presentedPath],
      ["present-error", "ui_present_file", true, "/private/file"],
      ["read-call", "read", false, "/private/file"],
    ] as const) {
      await appendMessage(session, {
        role: "toolResult",
        toolCallId,
        toolName,
        content: [{ type: "text", text: "done" }],
        details: { path: filePath },
        isError,
        timestamp: Date.now(),
      });
    }
    const service = await ProjectSessionService.create(options);
    try {
      expect(
        await service.presentedFilePath(session.metadata.id, "present-ok"),
      ).toBe(presentedPath);
      expect(
        await service.presentedFilePath(session.metadata.id, "present-error"),
      ).toBeNull();
      expect(
        await service.presentedFilePath(session.metadata.id, "read-call"),
      ).toBeNull();
      expect(
        await service.presentedFilePath(session.metadata.id, "unknown"),
      ).toBeNull();
      // A pre-feature session lists its presentations as artifacts.
      await expect(service.listArtifacts(session.metadata.id)).resolves.toEqual(
        [{ toolCallId: "present-ok", path: presentedPath, submitted: false }],
      );
      await expect(service.listArtifacts("missing")).resolves.toEqual([]);

      // The first page brings the artifacts of the messages before it.
      await appendMessage(session, fauxAssistantMessage("Later."));
      const first = await service.loadMessages(
        session.metadata.id,
        undefined,
        1,
        true,
      );
      expect(first.earlierArtifacts).toEqual([
        {
          messageId: expect.any(String),
          submitted: [],
          legacy: [
            { toolCallId: "present-ok", path: presentedPath, submitted: false },
          ],
          hasSubmission: false,
        },
      ]);
      const whole = await service.loadMessages(
        session.metadata.id,
        undefined,
        50,
        true,
      );
      expect(whole.earlierArtifacts).toEqual([]);
    } finally {
      await service.dispose();
    }
  });

  it("lists submitted artifacts newest first and checks their reopen path", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    const file = (name: string) => path.join(rootPath, "tmp", name);
    const calls: {
      id: string;
      toolName: string;
      input: Parameters<typeof fauxToolCall>[1];
      details: Parameters<typeof fauxToolCall>[1];
    }[] = [
      {
        id: "present-old",
        toolName: "ui_present_file",
        input: { path: file("old.md") },
        details: { path: file("old.md") },
      },
      {
        id: "present-new",
        toolName: "ui_present_file",
        input: { path: file("step.md") },
        details: { path: file("step.md"), artifact: false },
      },
      {
        id: "submit-1",
        toolName: "ui_submit_artifact",
        input: { files: [{ path: "a.md" }, { path: "b.md" }] },
        details: {
          files: [
            { path: file("a.md"), requestedPath: "a.md", title: "A" },
            { path: file("b.md"), requestedPath: "b.md" },
          ],
          rejected: [],
        },
      },
      {
        id: "submit-2",
        toolName: "ui_submit_artifact",
        input: { files: [{ path: "c.md" }, { path: "a.md" }] },
        details: {
          files: [
            { path: file("c.md"), requestedPath: "c.md" },
            { path: file("a.md"), requestedPath: "a.md", title: "A2" },
          ],
          rejected: [],
        },
      },
    ];
    for (const call of calls) {
      await appendMessage(
        session,
        fauxAssistantMessage(
          [fauxToolCall(call.toolName, call.input, { id: call.id })],
          { stopReason: "toolUse" },
        ),
      );
      await appendMessage(session, {
        role: "toolResult",
        toolCallId: call.id,
        toolName: call.toolName,
        content: [{ type: "text", text: "done" }],
        details: call.details,
        isError: false,
        timestamp: Date.now(),
      });
    }
    const service = await ProjectSessionService.create(options);
    try {
      await expect(service.listArtifacts(session.metadata.id)).resolves.toEqual(
        [
          { toolCallId: "submit-2", path: file("c.md"), submitted: true },
          {
            toolCallId: "submit-2",
            path: file("a.md"),
            title: "A2",
            submitted: true,
          },
          { toolCallId: "submit-1", path: file("b.md"), submitted: true },
        ],
      );
      const id = session.metadata.id;
      await expect(
        service.presentedFilePath(id, "submit-1", file("b.md")),
      ).resolves.toBe(file("b.md"));
      await expect(
        service.presentedFilePath(id, "submit-1", file("c.md")),
      ).resolves.toBeNull();
      await expect(
        service.presentedFilePath(id, "submit-1"),
      ).resolves.toBeNull();
      // A presentation ignores the artifact path.
      await expect(
        service.presentedFilePath(id, "present-new", file("a.md")),
      ).resolves.toBe(file("step.md"));
    } finally {
      await service.dispose();
    }
  });

  it("preserves structured tool details when replaying old questionnaires", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    const toolCallId = "call-questionnaire-main";
    const details = {
      answers: [{ questionIndex: 0 }, { questionIndex: 1 }],
      cancelled: false,
    };
    await appendMessage(
      session,
      fauxAssistantMessage(
        [
          fauxToolCall(
            "ask_user_question",
            { questions: [{ question: "Pick one" }] },
            { id: toolCallId },
          ),
        ],
        { stopReason: "toolUse" },
      ),
    );
    await appendMessage(session, {
      role: "toolResult",
      toolCallId,
      toolName: "ask_user_question",
      content: [{ type: "text", text: "User has answered your questions." }],
      details,
      isError: false,
      timestamp: Date.now(),
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.loadMessages(metadata.id);
      const toolCall = result.messages[0]?.blocks[0];
      expect(toolCall).toEqual(
        expect.objectContaining({
          type: "toolCall",
          toolCall: expect.objectContaining({
            output: {
              content: [{ type: "text", text: expect.any(String) }],
              details,
            },
          }),
        }),
      );
    } finally {
      await service.dispose();
    }
  });

  it("restores denied approval markers from persisted decisions", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    const toolCallId = "call-denied-main";
    await appendMessage(
      session,
      fauxAssistantMessage(
        [
          fauxToolCall(
            "bash",
            { command: "rm -rf important-data" },
            { id: toolCallId },
          ),
        ],
        { stopReason: "toolUse" },
      ),
    );
    await appendCustomEntry(session, PINE_APPROVAL_DECISION_ENTRY, {
      requestId: "judge-1",
      toolCallId,
      verdict: "denied",
      decidedBy: "judge",
      reason: "Use a safer command.",
      reviews: [
        {
          kind: "model",
          providerId: "custom",
          modelId: "actual-reviewer",
          outcome: "deny",
        },
      ],
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.loadMessages(metadata.id)).resolves.toEqual({
        hasMore: false,
        messages: [
          expect.objectContaining({
            blocks: [
              {
                type: "toolCall",
                toolCall: expect.objectContaining({
                  id: toolCallId,
                  approval: {
                    state: "denied",
                    decidedBy: "judge",
                    reason: "Use a safer command.",
                    reviews: [
                      {
                        kind: "model",
                        providerId: "custom",
                        modelId: "actual-reviewer",
                        outcome: "deny",
                      },
                    ],
                  },
                }),
              },
            ],
          }),
        ],
      });
    } finally {
      await service.dispose();
    }
  });

  it("exports the complete conversation with persisted settings", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await session.setName("Export me");
    await appendCustomEntry(session, PINE_APPROVAL_MODE_ENTRY, {
      approvalMode: "YOLO",
    });
    await appendMessage(session, {
      role: "user",
      content: "Inspect the project",
      timestamp: Date.now(),
    });
    await appendMessage(session, {
      ...fauxAssistantMessage([{ type: "text", text: "Done." }]),
      provider: "openai",
      model: "gpt-test",
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.exportSession(metadata.id, "auto-approve");

      expect(result.fileName).toBe("Export me.md");
      expect(result.markdown).toContain("- Approval mode: YOLO");
      expect(result.markdown).toContain("- Models used:\n  - openai/gpt-test");
      expect(result.markdown).toContain("Inspect the project");
      expect(result.markdown).toContain("Done.");
    } finally {
      await service.dispose();
    }
  });

  it("uses a portable fallback for Windows-reserved export names", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "Start",
      timestamp: Date.now(),
    });
    await session.setName("CON");
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.exportSession(metadata.id, "auto-approve");

      expect(result.fileName).toBe(`conversation-${metadata.id}.md`);
    } finally {
      await service.dispose();
    }
  });

  it("restores assistant request errors from session history", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(
      session,
      fauxAssistantMessage([], {
        stopReason: "error",
        errorMessage: "Provider request failed",
      }),
    );
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.loadMessages(metadata.id)).resolves.toEqual({
        hasMore: false,
        messages: [
          expect.objectContaining({
            blocks: [
              {
                type: "error",
                error: { message: "Provider request failed", retryable: true },
              },
            ],
          }),
        ],
      });
    } finally {
      await service.dispose();
    }
  });

  it("restores completed compaction markers from session history", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "A long conversation",
      timestamp: Date.now(),
    });
    await appendCompaction(
      session,
      "The earlier conversation was summarized.",
      25_000,
    );
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const result = await service.loadMessages(metadata.id);

      expect(result.messages).toEqual([
        expect.objectContaining({
          blocks: [{ type: "text", text: "A long conversation" }],
        }),
        expect.objectContaining({
          id: expect.stringMatching(/^compaction-/),
          blocks: [
            {
              type: "compaction",
              compaction: {
                id: expect.any(String),
                status: "complete",
              },
            },
          ],
        }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("keeps an empty Live Context session but removes other empty ones", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    // Saved before any message, as the worker saves a Live Context session.
    const saveEmpty = async (session: TestSession) => {
      await mkdir(path.dirname(session.metadata.path), { recursive: true });
      await writeFile(
        session.metadata.path,
        [session.manager.getHeader(), ...session.manager.getEntries()]
          .map((entry) => `${JSON.stringify(entry)}\n`)
          .join(""),
      );
    };
    const live = await createSession(repository, options.cwd);
    await appendCustomEntry(live, PINE_LIVE_CONTEXT_ENTRY, {});
    await saveEmpty(live);
    const stray = await createSession(repository, options.cwd);
    await saveEmpty(stray);
    const service = await ProjectSessionService.create(options);

    try {
      const listed = await service.search("");
      expect(listed.map(({ id }) => id)).toEqual([live.metadata.id]);
      // An unchanged empty row is checked again, not dropped.
      await expect(service.search("")).resolves.toHaveLength(1);
      await expect(readFile(live.metadata.path, "utf8")).resolves.toContain(
        PINE_LIVE_CONTEXT_ENTRY,
      );
      await expect(readFile(stray.metadata.path, "utf8")).rejects.toThrow();
    } finally {
      await service.dispose();
    }
  });

  it("deletes a session and removes it from search", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "Delete this conversation",
      timestamp: Date.now(),
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      await expect(service.search("")).resolves.toHaveLength(1);
      await expect(service.deleteSession(metadata.id)).resolves.toBe(true);
      await expect(service.search("")).resolves.toEqual([]);
      await expect(service.deleteSession(metadata.id)).resolves.toBe(false);
    } finally {
      await service.dispose();
    }
  });

  it("persists a renamed session and refreshes its search title", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "Original first message",
      timestamp: Date.now(),
    });
    const metadata = session.metadata;
    const service = await ProjectSessionService.create(options);

    try {
      const renamed = await service.renameSession(
        metadata.id,
        "Renamed conversation",
      );

      expect(renamed.name).toBe("Renamed conversation");
      const userMarkers = () =>
        readFile(metadata.path, "utf8").then(
          (text) => text.split("pine.user-title").length - 1,
        );
      expect(await userMarkers()).toBe(1);
      await service.renameSession(metadata.id, "Agent title", "agent");
      expect(await userMarkers()).toBe(1);
      await service.renameSession(metadata.id, "Renamed conversation");
      await expect(service.search("Renamed conversation")).resolves.toEqual([
        expect.objectContaining({
          id: metadata.id,
          name: "Renamed conversation",
          preview: "Original first message",
        }),
      ]);
    } finally {
      await service.dispose();
    }
  });

  it("parses a session file once while paging and again after it changes", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    for (const content of ["one", "two", "three", "four", "five", "six"]) {
      await appendMessage(session, {
        role: "user",
        content,
        timestamp: Date.now(),
      });
    }
    const service = await ProjectSessionService.create(options);
    const opens = vi.spyOn(SessionManager, "open");

    try {
      const described = await service.describeSession(session.metadata.id);
      expect(described.summary.preview).toBe("one");
      let page = await service.loadMessages(
        session.metadata.id,
        undefined,
        2,
        true,
      );
      const seen = page.messages.map((message) => textOf(message));
      while (page.hasMore) {
        page = await service.loadMessages(
          session.metadata.id,
          page.nextBefore,
          2,
        );
        seen.unshift(...page.messages.map((message) => textOf(message)));
      }
      expect(seen).toEqual(["one", "two", "three", "four", "five", "six"]);
      expect(opens).toHaveBeenCalledTimes(1);

      await appendMessage(session, {
        role: "user",
        content: "seven",
        timestamp: Date.now(),
      });
      const latest = await service.loadMessages(session.metadata.id);
      expect(latest.messages.map((message) => textOf(message)).at(-1)).toBe(
        "seven",
      );
      expect(opens).toHaveBeenCalledTimes(2);

      await service.renameSession(session.metadata.id, "Renamed");
      await expect(
        service.describeSession(session.metadata.id),
      ).resolves.toMatchObject({ summary: { name: "Renamed" } });
    } finally {
      opens.mockRestore();
      await service.dispose();
    }
  });

  it("finds a known session without listing the library, and rescans when it moves", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "Where am I",
      timestamp: Date.now(),
    });
    const service = await ProjectSessionService.create(options);
    const listings = vi.spyOn(
      service as unknown as { listSessions: () => Promise<unknown[]> },
      "listSessions",
    );

    try {
      await expect(service.search("")).resolves.toHaveLength(1);
      expect(listings).toHaveBeenCalledTimes(1);
      await service.loadMessages(session.metadata.id);
      await service.describeSession(session.metadata.id);
      expect(listings).toHaveBeenCalledTimes(1);

      const movedDirectory = path.join(options.sessionsRoot, "elsewhere");
      await mkdir(movedDirectory, { recursive: true });
      const movedPath = path.join(
        movedDirectory,
        path.basename(session.metadata.path),
      );
      await writeFile(
        movedPath,
        await readFile(session.metadata.path, "utf8"),
        "utf8",
      );
      await rm(session.metadata.path);

      await expect(
        service.describeSession(session.metadata.id),
      ).resolves.toMatchObject({ sessionFile: movedPath });
      expect(listings).toHaveBeenCalledTimes(2);
      await expect(
        service.loadMessages(session.metadata.id),
      ).resolves.toMatchObject({
        messages: [{ blocks: [{ text: "Where am I" }] }],
      });
      expect(listings).toHaveBeenCalledTimes(2);
      await expect(service.loadMessages("missing")).rejects.toThrow(
        "Session not found",
      );
    } finally {
      await service.dispose();
    }
  });

  it("shares index refreshes between concurrent callers", async () => {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const repository = createRepository(options.sessionsRoot);
    const session = await createSession(repository, options.cwd);
    await appendMessage(session, {
      role: "user",
      content: "Shared refresh",
      timestamp: Date.now(),
    });
    const service = await ProjectSessionService.create(options);
    const refreshes = vi.spyOn(
      service as unknown as { refreshIndexNow: () => Promise<void> },
      "refreshIndexNow",
    );

    try {
      const results = await Promise.all([
        service.search(""),
        service.search("Shared"),
        service.search("refresh"),
        service.search(""),
      ]);
      expect(results.map((result) => result.length)).toEqual([1, 1, 1, 1]);
      // One running refresh plus one follow-up for callers that arrived late.
      expect(refreshes).toHaveBeenCalledTimes(2);

      await service.search("");
      expect(refreshes).toHaveBeenCalledTimes(3);
    } finally {
      await service.dispose();
    }
  });
});

describe("forkSession", () => {
  async function conversation() {
    const rootPath = await createTemporaryProjectData();
    const options = serviceOptions(rootPath);
    await mkdir(options.cwd, { recursive: true });
    const manager = SessionManager.create(
      options.cwd,
      path.join(options.sessionsRoot, "forked"),
    );
    manager.appendCustomEntry(PINE_APPROVAL_MODE_ENTRY, {
      approvalMode: "autonomous",
    });
    manager.appendMessage({
      role: "user",
      content: "Draft the report",
      timestamp: Date.UTC(2026, 0, 1),
    });
    manager.appendMessage(
      fauxAssistantMessage(
        [fauxThinking("Look first."), fauxToolCall("read", {}, { id: "c1" })],
        { stopReason: "toolUse" },
      ),
    );
    manager.appendMessage({
      role: "toolResult",
      toolCallId: "c1",
      toolName: "read",
      content: [{ type: "text", text: "notes" }],
      isError: false,
      timestamp: Date.UTC(2026, 0, 1, 0, 1),
    });
    manager.appendMessage(fauxAssistantMessage("Here is the draft."));
    manager.appendCustomEntry("pine.title-suggestion", { name: "Report" });
    const service = await ProjectSessionService.create(options);
    return { manager, service };
  }

  it("copies the conversation and tells the model it is a copy, after it", async () => {
    const { manager, service } = await conversation();
    const sourceId = manager.getSessionId();
    const sourceFile = manager.getSessionFile()!;
    const original = await readFile(sourceFile, "utf8");

    try {
      const copy = await service.forkSession(sourceId, "Report (copy)");

      expect(copy.id).not.toBe(sourceId);
      expect(copy.name).toBe("Report (copy)");
      expect(copy.approvalMode).toBe("autonomous");
      expect(copy.titleSuggestion).toBeUndefined();
      expect(await readFile(sourceFile, "utf8")).toBe(original);

      const { sessionFile } = await service.describeSession(copy.id);
      expect(path.dirname(sessionFile)).toBe(path.dirname(sourceFile));
      const before = manager.buildSessionContext().messages;
      const after =
        SessionManager.open(sessionFile).buildSessionContext().messages;
      // What the model was sent is sent again, with the notice behind it.
      expect(after.slice(0, -1)).toEqual(before);
      expect(after.at(-1)).toMatchObject({
        role: "custom",
        customType: PINE_SESSION_FORK_MESSAGE,
        display: false,
        details: { sourceSessionId: sourceId },
      });
      expect(convertToLlm(after).at(-1)).toMatchObject({
        role: "user",
        content: [{ type: "text", text: SESSION_FORK_NOTICE }],
      });

      // The transcript reads the same, without the notice.
      const shown = await service.loadMessages(copy.id);
      expect(shown.messages).toEqual(
        (await service.loadMessages(sourceId)).messages,
      );
      expect((await service.search("")).map(({ id }) => id).sort()).toEqual(
        [sourceId, copy.id].sort(),
      );
    } finally {
      await service.dispose();
    }
  });

  it("leaves out a tool step the original is still running", async () => {
    const { manager, service } = await conversation();
    manager.appendMessage({
      role: "user",
      content: "Now publish it",
      timestamp: Date.UTC(2026, 0, 2),
    });
    const settled = manager.buildSessionContext().messages;
    manager.appendMessage(
      fauxAssistantMessage(fauxToolCall("bash", {}, { id: "c2" }), {
        stopReason: "toolUse",
      }),
    );
    // Half of a line the original is still writing.
    await appendFile(manager.getSessionFile()!, '{"type":"custom","id":');

    try {
      const copy = await service.forkSession(manager.getSessionId(), "Copy");

      const { sessionFile } = await service.describeSession(copy.id);
      const messages =
        SessionManager.open(sessionFile).buildSessionContext().messages;
      expect(messages.slice(0, -1)).toEqual(settled);
    } finally {
      await service.dispose();
    }
  });

  it("makes another copy each time", async () => {
    const { manager, service } = await conversation();

    try {
      const first = await service.forkSession(manager.getSessionId(), "One");
      const second = await service.forkSession(manager.getSessionId(), "Two");

      expect(first.id).not.toBe(second.id);
      expect(await service.search("")).toHaveLength(3);
    } finally {
      await service.dispose();
    }
  });
});
