import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { effect, isReactive } from "vue";
import {
  SANDBOX_DENIED_MESSAGE,
  type PineAgentEvent,
  type PineAssistantMessageUpdate,
  type PineSessionEvent,
} from "@/shared/agent";
import type { PineContextUsage, PineSessionSummary } from "@/shared/sessions";
import type { WebSessionSnapshot } from "@/shared/webControl";
import { useContentTabsStore } from "../contentTabs";
import { useModelsStore } from "../models";
import { useSessionStore } from "../session";

const PROJECT_ID = "7f48c81c-f1dc-4be6-a8ee-55729ef647ba";

/** Seed a project's session list through the store's own loader. */
async function seedRecent(
  store: ReturnType<typeof useSessionStore>,
  sessions: PineSessionSummary[],
): Promise<void> {
  const pine = window.pine as unknown as Record<string, unknown>;
  const original = pine.searchSessions;
  pine.searchSessions = vi.fn().mockResolvedValue({ sessions });
  await store.loadRecent(PROJECT_ID);
  pine.searchSessions = original;
}

const session: PineSessionSummary = {
  id: "019cfe51-7166-79b9-a5b9-c652fcca9eab",
  createdAt: "2026-07-14T00:00:00.000Z",
  updatedAt: "2026-07-14T00:00:00.000Z",
  messageCount: 1,
  name: "Session search",
};

const contextUsage: PineContextUsage = {
  tokens: 86_400,
  contextWindow: 200_000,
  percent: 43.2,
  cost: 0.1234,
  cacheHitRate: null,
  responseSpeed: null,
};

describe("session store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    document.documentElement.lang = "en-US";
  });

  it("keeps the newest search response when requests finish out of order", async () => {
    let resolveFirst: ((value: { sessions: [] }) => void) | undefined;
    const firstResult = new Promise<{ sessions: [] }>((resolve) => {
      resolveFirst = resolve;
    });
    const projectSession = { ...session, projectId: PROJECT_ID };
    const searchAllSessions = vi
      .fn()
      .mockReturnValueOnce(firstResult)
      .mockResolvedValueOnce({ sessions: [projectSession] });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { searchAllSessions },
    });
    const store = useSessionStore();

    const firstSearch = store.search("old");
    await store.search("new");
    resolveFirst?.({ sessions: [] });
    await firstSearch;

    expect(searchAllSessions).toHaveBeenLastCalledWith({ query: "new" });
    expect(store.searchResults).toEqual([projectSession]);
    expect(store.projectOf(session.id)).toBe(PROJECT_ID);
    expect(store.isSearching).toBe(false);
  });

  it("activates a resumed session", async () => {
    const sessionWithModel: PineSessionSummary = {
      ...session,
      modelSelection: {
        providerId: "anthropic",
        modelId: "claude-sonnet",
        thinkingLevel: "high",
      },
    };
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        resumeSession: vi
          .fn()
          .mockResolvedValue({ session: sessionWithModel, contextUsage }),
      },
    });
    const store = useSessionStore();

    await expect(store.resume(PROJECT_ID, session.id)).resolves.toEqual(
      sessionWithModel,
    );
    expect(store.activeSession).toEqual(sessionWithModel);
    expect(store.contextUsage).toEqual(contextUsage);
    expect(useModelsStore().selectionFor(session.id)).toEqual(
      sessionWithModel.modelSelection,
    );
  });

  it("shows the transcript while the agent is still opening the session", async () => {
    let opened!: (result: { session: PineSessionSummary }) => void;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [
            {
              id: "m1",
              blocks: [{ type: "text", text: "Earlier reply" }],
              createdAt: "2026-01-01T00:00:00.000Z",
              role: "assistant",
            },
          ],
        }),
        resumeSession: vi.fn(
          () => new Promise((resolve) => (opened = resolve)),
        ),
      },
    });
    const store = useSessionStore();

    const resumed = store.resume(PROJECT_ID, session.id);
    await vi.waitFor(() => expect(store.messages).toHaveLength(1));
    expect(store.isLoadingMessages).toBe(false);
    expect(store.activeSession).toBeNull();

    opened({ session });
    await expect(resumed).resolves.toEqual(session);
    expect(store.activeSession).toEqual(session);
    expect(store.messages).toHaveLength(1);
  });

  it("reports a transcript that cannot be read once the session is open", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockRejectedValue(new Error("Damaged.")),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();

    await expect(store.resume(PROJECT_ID, session.id)).rejects.toThrow(
      "Damaged.",
    );
    expect(store.activeSession).toBeNull();
    expect(store.isLoadingMessages).toBe(false);
  });

  it("reuses the cached transcript array across resumes without re-fetching", async () => {
    const loadedMessages = [
      {
        id: "m1",
        blocks: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        role: "assistant" as const,
      },
    ];
    const loadSessionMessages = vi.fn().mockResolvedValue({
      hasMore: false,
      messages: loadedMessages,
    });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages,
        resumeSession: vi.fn().mockResolvedValue({ session, contextUsage }),
      },
    });
    const store = useSessionStore();

    await store.resume(PROJECT_ID, session.id);
    const firstArray = store.messages;
    expect(loadSessionMessages).toHaveBeenCalledTimes(1);
    expect(store.isLoadingMessages).toBe(false);
    expect(store.contextUsage).toEqual(contextUsage);

    useModelsStore().setSessionSelection(session.id, {
      providerId: "provider-b",
      modelId: "model-b",
      thinkingLevel: "high",
    });

    // Switching back to the same session restores the same array reference and
    // its persisted usage snapshot without re-fetching from disk.
    store.startDraft();
    expect(store.contextUsage).toBeNull();
    await store.resume(PROJECT_ID, session.id);
    expect(store.messages).toBe(firstArray);
    expect(store.contextUsage).toEqual(contextUsage);
    expect(useModelsStore().selectionFor(session.id)).toEqual({
      providerId: "provider-b",
      modelId: "model-b",
      thinkingLevel: "high",
    });
    expect(loadSessionMessages).toHaveBeenCalledTimes(1);
    expect(store.isLoadingMessages).toBe(false);
  });

  it("applies background stream events without reloading its cached transcript", async () => {
    const updatedMessage = {
      id: "reply",
      blocks: [{ type: "text" as const, text: "Latest reply" }],
      createdAt: "2026-01-01T00:00:00.000Z",
      role: "assistant" as const,
    };
    const loadSessionMessages = vi
      .fn()
      .mockResolvedValueOnce({ hasMore: false, messages: [] })
      .mockResolvedValueOnce({ hasMore: false, messages: [updatedMessage] });
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages,
        resumeSession: vi.fn().mockResolvedValue({ session }),
        onSessionEvent: vi.fn((callback) => {
          listener = callback;
          return () => undefined;
        }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.resume(PROJECT_ID, session.id);
    store.startDraft();
    listener?.({ type: "run-state", sessionId: session.id, state: "running" });
    listener?.({
      type: "message-end",
      sessionId: session.id,
      messageId: updatedMessage.id,
      message: {
        role: "assistant",
        content: [{ type: "text", text: "Latest reply" }],
      },
    });

    await store.resume(PROJECT_ID, session.id);

    expect(loadSessionMessages).toHaveBeenCalledTimes(1);
    expect(store.messages[0]?.blocks).toEqual(updatedMessage.blocks);
    expect(store.isRunning).toBe(true);
  });

  // A WeChat run (or one from before a reload) is under way when this window
  // starts listening: its `run-state` went out earlier, but its stream does
  // reach the window. Without the resume reply's run flag the transcript
  // streams while the composer offers Send and the scroll stops animating.
  it("treats a session joined mid-run as running", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi
          .fn()
          .mockResolvedValue({ hasMore: false, messages: [] }),
        resumeSession: vi.fn().mockResolvedValue({ session, running: true }),
        onSessionEvent: vi.fn((callback) => {
          listener = callback;
          return () => undefined;
        }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();

    await store.resume(PROJECT_ID, session.id);
    listener?.({
      type: "message-update",
      sessionId: session.id,
      messageId: "streaming",
      updates: [{ type: "thinking-start", contentIndex: 0, thinking: "Hm" }],
    });

    expect(store.messages.at(-1)?.status).toBe("streaming");
    expect(store.isRunning).toBe(true);

    listener?.({ type: "run-state", sessionId: session.id, state: "idle" });
    expect(store.isRunning).toBe(false);
  });

  it("shows what a run finished between the first read and joining it", async () => {
    const reply = (id: string, status: string) => ({
      id,
      role: "assistant",
      createdAt: session.createdAt,
      blocks: [
        {
          type: "toolCall",
          toolCall: { id: `${id}-call`, name: "bash", status },
        },
      ],
    });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi
          .fn()
          .mockResolvedValueOnce({
            hasMore: false,
            messages: [reply("m1", "pending")],
          })
          .mockResolvedValue({
            hasMore: false,
            messages: [reply("m1", "success"), reply("m2", "pending")],
          }),
        resumeSession: vi.fn().mockResolvedValue({ session, running: true }),
      },
    });
    const store = useSessionStore();

    await store.resume(PROJECT_ID, session.id);

    expect(store.messages.map(({ id }) => id)).toEqual(["m1", "m2"]);
    expect(store.messages[0]?.blocks[0]).toMatchObject({
      toolCall: { status: "success" },
    });
  });

  it("closes a folder and drops it from the conversation", async () => {
    const folder = { path: "/code/logos", access: "read-write" as const };
    const revokeFolderAccess = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi
          .fn()
          .mockResolvedValue({ hasMore: false, messages: [] }),
        resumeSession: vi.fn().mockResolvedValue({
          session: { ...session, folderGrants: [folder] },
          running: false,
          waitingFor: [],
        }),
        revokeFolderAccess,
        onSessionEvent: vi.fn(() => vi.fn()),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);
    expect(store.activeSession?.folderGrants).toEqual([folder]);

    await store.revokeFolderAccess(folder.path);
    expect(revokeFolderAccess).toHaveBeenCalledWith({
      path: folder.path,
      sessionId: session.id,
    });
    expect(store.activeSession?.folderGrants).toBeUndefined();
  });

  it("shows an approval requested before this window joined, once", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    const request = {
      type: "approval-request",
      requestId: "approval",
      sessionId: session.id,
      toolCallId: "call",
      toolName: "bash",
      trigger: "policy",
    } as unknown as PineAgentEvent;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [
            {
              id: "m1",
              role: "assistant",
              createdAt: session.createdAt,
              text: "",
              blocks: [
                {
                  type: "toolCall",
                  toolCall: { id: "call", name: "bash", status: "pending" },
                },
              ],
            },
          ],
        }),
        resumeSession: vi.fn().mockResolvedValue({
          session,
          running: true,
          waitingFor: [request],
        }),
        onSessionEvent: vi.fn((callback) => {
          listener = callback;
          return () => undefined;
        }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();

    await store.resume(PROJECT_ID, session.id);

    expect(store.pendingApprovals).toHaveLength(1);
    expect(store.messages[0]?.blocks[0]).toMatchObject({
      toolCall: { approval: { state: "awaiting-user" } },
    });

    // The other window answers it.
    listener?.({
      type: "approval-decided",
      sessionId: session.id,
      requestId: "approval",
      toolCallId: "call",
      verdict: "approved",
      decidedBy: "user",
    } as unknown as PineAgentEvent);
    expect(store.pendingApprovals).toHaveLength(0);
  });

  it("leaves a resumed idle session idle", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi
          .fn()
          .mockResolvedValue({ hasMore: false, messages: [] }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();

    await store.resume(PROJECT_ID, session.id);

    expect(store.isRunning).toBe(false);
  });

  it("keeps transcript messages as plain records and replaces the array on change", () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((callback) => {
          listener = callback;
          return () => undefined;
        }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    const state = store.stateFor(session.id);
    const seen: unknown[] = [];
    effect(() => seen.push(state.messages));
    const stream = (text: string) =>
      listener?.({
        type: "message-update",
        sessionId: session.id,
        messageId: "streaming",
        updates: [{ type: "text-start", contentIndex: 0, text }],
      });

    stream("Hel");
    stream("Hello");

    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(3);
    expect(isReactive(state.messages)).toBe(false);
    expect(isReactive(state.messages[0])).toBe(false);
    expect(state.messages[0]?.blocks).toEqual([
      { type: "text", text: "Hello" },
    ]);
  });

  it("loads the earlier page with the cursor returned by the initial page", async () => {
    const newerMessage = {
      id: "newer-message",
      blocks: [],
      createdAt: "2026-01-02T00:00:00.000Z",
      role: "assistant" as const,
    };
    const earlierMessage = {
      id: "earlier-message",
      blocks: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      role: "user" as const,
    };
    const loadSessionMessages = vi
      .fn()
      .mockResolvedValueOnce({
        hasMore: true,
        messages: [newerMessage],
        nextBefore: "newer-message",
      })
      .mockResolvedValueOnce({
        hasMore: false,
        messages: [earlierMessage],
      });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages,
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();

    await store.resume(PROJECT_ID, session.id);
    await store.loadEarlierMessages();

    expect(loadSessionMessages).toHaveBeenNthCalledWith(2, {
      before: "newer-message",
      projectId: PROJECT_ID,
      sessionId: session.id,
      limit: 50,
    });
    expect(store.messages.map((message) => message.id)).toEqual([
      "earlier-message",
      "newer-message",
    ]);
    expect(store.hasEarlierMessages).toBe(false);
  });

  it("lets a navigation wait for an in-flight history page", async () => {
    const newer = {
      id: "newer",
      blocks: [],
      createdAt: "2026-01-02T00:00:00.000Z",
      role: "assistant" as const,
    };
    const older = { ...newer, id: "older" };
    let resolvePage:
      | ((value: { hasMore: false; messages: (typeof older)[] }) => void)
      | undefined;
    const pendingPage = new Promise<{
      hasMore: false;
      messages: (typeof older)[];
    }>((resolve) => {
      resolvePage = resolve;
    });
    const loadSessionMessages = vi
      .fn()
      .mockResolvedValueOnce({
        hasMore: true,
        messages: [newer],
        nextBefore: "newer",
      })
      .mockReturnValueOnce(pendingPage);
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages,
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    const first = store.loadEarlierMessages();
    const second = store.loadEarlierMessages();
    let secondFinished = false;
    void second.then(() => {
      secondFinished = true;
    });
    await Promise.resolve();
    expect(loadSessionMessages).toHaveBeenCalledTimes(2);
    expect(secondFinished).toBe(false);

    resolvePage?.({ hasMore: false, messages: [older] });
    await Promise.all([first, second]);
    expect(secondFinished).toBe(true);
    expect(store.messages.map((message) => message.id)).toEqual([
      "older",
      "newer",
    ]);
  });

  it("keeps the complete outline separate from the paginated transcript", async () => {
    const newerMessage = {
      id: "newer-message",
      blocks: [],
      createdAt: "2026-01-02T00:00:00.000Z",
      role: "assistant" as const,
    };
    const earlierTurn = {
      id: "earlier-turn",
      blocks: [{ type: "text" as const, text: "Earlier" }],
      createdAt: "2026-01-01T00:00:00.000Z",
      role: "user" as const,
    };
    const currentTurn = {
      id: "current-turn",
      blocks: [{ type: "text" as const, text: "Current" }],
      createdAt: "2026-01-02T00:00:00.000Z",
      role: "user" as const,
    };
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: true,
          messages: [newerMessage],
          nextBefore: "newer-message",
          outline: [earlierTurn, currentTurn],
          outlineTurns: { "earlier-turn": { tools: [], reply: "Done" } },
        }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();

    await store.resume(PROJECT_ID, session.id);

    expect(store.messages.map((message) => message.id)).toEqual([
      "newer-message",
    ]);
    expect(store.outlineMessages.map((message) => message.id)).toEqual([
      "earlier-turn",
      "current-turn",
    ]);
    expect(store.stateFor(session.id).outlineTurns).toEqual({
      "earlier-turn": { tools: [], reply: "Done" },
    });
  });

  it("keeps the outline in order as earlier pages load", async () => {
    const turns = ["one", "two", "three", "four"].map((id) => ({
      id,
      blocks: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      role: "user" as const,
    }));
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi
          .fn()
          .mockResolvedValueOnce({
            hasMore: true,
            messages: [turns[3]],
            nextBefore: "four",
            outline: turns,
          })
          .mockResolvedValueOnce({
            hasMore: true,
            messages: [turns[2]],
            nextBefore: "three",
          }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    await store.loadEarlierMessages(session.id);

    expect(store.messages.map(({ id }) => id)).toEqual(["three", "four"]);
    expect(store.outlineMessages.map(({ id }) => id)).toEqual([
      "one",
      "two",
      "three",
      "four",
    ]);
  });

  it("hands artifacts over to their messages as earlier pages load", async () => {
    const messages = ["one", "two", "three"].map((id) => ({
      id,
      blocks: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      role: "assistant" as const,
    }));
    const artifactsOf = (messageId: string) => ({
      messageId,
      submitted: [
        { toolCallId: messageId, path: `/${messageId}.md`, submitted: true },
      ],
      legacy: [],
      hasSubmission: true,
    });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi
          .fn()
          .mockResolvedValueOnce({
            hasMore: true,
            messages: [messages[2]],
            nextBefore: "three",
            earlierArtifacts: [artifactsOf("one"), artifactsOf("two")],
          })
          .mockResolvedValueOnce({
            hasMore: true,
            messages: [messages[1]],
            nextBefore: "two",
          }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);
    expect(store.earlierArtifacts).toHaveLength(2);

    await store.loadEarlierMessages(session.id);

    expect(store.earlierArtifacts).toEqual([artifactsOf("one")]);
  });

  it("keeps the indexed title when the live resume summary omits it", async () => {
    const liveSession = { ...session };
    delete liveSession.name;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        resumeSession: vi.fn().mockResolvedValue({ session: liveSession }),
      },
    });
    const store = useSessionStore();
    await seedRecent(store, [session]);

    await store.resume(PROJECT_ID, session.id);

    expect(store.activeSession?.name).toBe("Session search");
  });

  it("moves a teleported session between project lists", async () => {
    let listener!: (event: PineSessionEvent) => void;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: (next: typeof listener) => {
          listener = next;
          return () => undefined;
        },
        searchSessions: vi
          .fn()
          .mockResolvedValueOnce({ sessions: [session] })
          .mockResolvedValueOnce({ sessions: [] }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.loadRecent(PROJECT_ID);
    await store.loadRecent("destination");

    listener({
      type: "session-teleported",
      sessionId: session.id,
      fromProjectId: PROJECT_ID,
      projectId: "destination",
    });

    expect(store.recentSessionsFor(PROJECT_ID)).toEqual([]);
    expect(store.recentSessionsFor("destination")).toEqual([session]);
    expect(store.projectOf(session.id)).toBe("destination");
  });

  it("renames a session across recent, search, active, and cached state", async () => {
    const renamed = {
      ...session,
      name: "Renamed conversation",
      updatedAt: "2026-07-14T00:01:00.000Z",
    };
    const renameSession = vi.fn().mockResolvedValue({ session: renamed });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        renameSession,
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await seedRecent(store, [session]);
    store.searchResults = [
      { ...session, projectId: PROJECT_ID, snippet: "matching text" },
    ];
    await store.resume(PROJECT_ID, session.id);

    await expect(
      store.renameSession(session.id, "Renamed conversation"),
    ).resolves.toEqual(renamed);

    expect(renameSession).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      sessionId: session.id,
      name: "Renamed conversation",
    });
    expect(store.recentSessionsFor(PROJECT_ID)[0]?.name).toBe(
      "Renamed conversation",
    );
    expect(store.searchResults[0]).toEqual(
      expect.objectContaining({
        name: "Renamed conversation",
        snippet: "matching text",
      }),
    );
    expect(store.activeSession?.name).toBe("Renamed conversation");

    store.startDraft();
    await store.resume(PROJECT_ID, session.id);
    expect(store.activeSession?.name).toBe("Renamed conversation");
  });

  it("starts a new session without persisting it", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    store.startDraft();

    expect(store.activeSession).toBeNull();
  });

  it("adds a newly prompted session to the recent list immediately", async () => {
    const promptSession = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        promptSession,
      },
    });
    const store = useSessionStore();

    await store.prompt("Describe the task", { projectId: PROJECT_ID });

    expect(store.recentSessionsFor(PROJECT_ID)).toEqual([
      expect.objectContaining({
        id: session.id,
        preview: "Describe the task",
      }),
    ]);
    expect(store.activeSession?.id).toBe(session.id);
    expect(promptSession).toHaveBeenCalledWith({
      locale: "en-US",
      message: "Describe the task",
      target: { kind: "new", projectId: PROJECT_ID },
    });
  });

  it("starts and shows an empty session for Live Context", async () => {
    const empty = { ...session, messageCount: 0, name: undefined };
    const createSession = vi.fn().mockResolvedValue(empty);
    const loadSessionMessages = vi.fn();
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { liveContext: { createSession }, loadSessionMessages },
    });
    const store = useSessionStore();

    const created = await store.createLiveContextSession(
      PROJECT_ID,
      "let-me-review",
    );

    expect(createSession).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      approvalMode: "let-me-review",
    });
    expect(created.id).toBe(session.id);
    expect(store.activeSession?.id).toBe(session.id);
    expect(store.projectOf(session.id)).toBe(PROJECT_ID);
    expect(store.recentSessionsFor(PROJECT_ID)).toEqual([
      expect.objectContaining({ id: session.id }),
    ]);
    expect(loadSessionMessages).not.toHaveBeenCalled();
  });

  it("leaves the newer tab in front when Live Context's session arrives late", async () => {
    let resolve: (value: PineSessionSummary) => void = () => undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        liveContext: {
          createSession: vi.fn(
            () => new Promise<PineSessionSummary>((done) => (resolve = done)),
          ),
        },
      },
    });
    const store = useSessionStore();

    const creating = store.createLiveContextSession(PROJECT_ID);
    store.activate("another-session");
    resolve(session);
    await creating;

    expect(store.activeSession?.id).not.toBe(session.id);
    expect(store.projectOf(session.id)).toBe(PROJECT_ID);
  });

  it("sends a draft's mutators as plain objects the desktop IPC can clone", async () => {
    // Electron clones IPC arguments and rejects a Vue proxy; do the same here.
    const promptSession = vi.fn((request: unknown) => {
      structuredClone(request);
      return Promise.resolve({ session });
    });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { promptSession },
    });
    const tabs = useContentTabsStore();
    const draft = tabs.createSessionTab({
      projectId: PROJECT_ID,
      reuseDraft: false,
      mutators: [{ kind: "activate-authoring", target: "mcp" }],
    });
    const mutators = tabs.mutatorsFor(draft.id);
    expect(isReactive(mutators[0])).toBe(true);

    await useSessionStore().prompt(
      "Add the GitHub MCP server",
      { projectId: PROJECT_ID },
      "auto-approve",
      undefined,
      mutators,
    );

    const sent = promptSession.mock.calls[0]?.[0] as {
      mutators: unknown[];
    };
    expect(sent.mutators).toEqual([
      { kind: "activate-authoring", target: "mcp" },
    ]);
    expect(isReactive(sent.mutators[0])).toBe(false);
  });

  it("passes the current interface language to title generation", async () => {
    document.documentElement.lang = "zh-CN";
    const promptSession = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { promptSession },
    });

    await useSessionStore().prompt("描述任务", { projectId: PROJECT_ID });

    expect(promptSession).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "zh-CN" }),
    );
  });

  it("targets the active session when sending a follow-up", async () => {
    const promptSession = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        promptSession,
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    await store.prompt("Continue here", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    expect(promptSession).toHaveBeenCalledWith({
      locale: "en-US",
      message: "Continue here",
      target: {
        kind: "session",
        projectId: PROJECT_ID,
        sessionId: session.id,
      },
    });
  });

  it("knows which sessions WeChat started or used", async () => {
    Object.defineProperty(window, "pine", { configurable: true, value: {} });
    const store = useSessionStore();
    const started = { ...session, id: "started", origin: "wechat" as const };
    const used = { ...session, id: "used", origin: "wechat-used" as const };
    const run = {
      ...session,
      id: "run",
      origin: "wechat" as const,
      automationRun: {
        automationId: "a1",
        runId: "r1",
        name: "Daily summary",
        startedAt: "2026-11-03T09:00:00.000Z",
      },
    };
    await seedRecent(store, [started, used, session, run]);

    expect(store.originOf("started")).toBe("wechat");
    expect(store.originOf("used")).toBe("wechat-used");
    expect(store.originOf(session.id)).toBeUndefined();
    expect(store.originOf("run")).toBeUndefined();
    expect(store.originOf("unknown")).toBeUndefined();

    // A loaded session's own summary wins over the list it came from.
    store.stateFor(session.id).summary = { ...session, origin: "wechat-used" };
    expect(store.originOf(session.id)).toBe("wechat-used");
  });

  it("treats a run's session as ordinary once the user replies", async () => {
    const run = {
      automationId: "a1",
      runId: "r1",
      name: "Daily summary",
      startedAt: "2026-11-03T09:00:00.000Z",
    };
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
        resumeSession: vi
          .fn()
          .mockResolvedValue({ session: { ...session, automationRun: run } }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);
    expect(store.automationRunOf(session.id)).toEqual(run);

    await store.prompt("Continue here", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    expect(store.automationRunOf(session.id)).toBeUndefined();
    expect(
      store.recentSessionsFor(PROJECT_ID)[0]?.automationRun,
    ).toBeUndefined();
  });

  it("drops the edited message and its tail before rewriting history", async () => {
    const text = (id: string, role: "assistant" | "user") => ({
      createdAt: "2026-10-02T00:00:00.000Z",
      id,
      role,
      blocks: [{ type: "text" as const, text: id }],
    });
    const promptSession = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [
            text("u1", "user"),
            text("a1", "assistant"),
            text("u2", "user"),
            text("a2", "assistant"),
          ],
        }),
        promptSession,
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    await store.rewrite(session.id, "u1", "Edited", "auto-approve");

    expect(store.messages.map((message) => message.id)).toEqual([]);
    expect(store.outlineMessages).toEqual([]);
    expect(store.isRunning).toBe(true);
    expect(promptSession).toHaveBeenCalledWith({
      approvalMode: "auto-approve",
      locale: "en-US",
      message: "Edited",
      rewrite: { messageId: "u1", userMessagesAfter: 1 },
      target: {
        kind: "session",
        projectId: PROJECT_ID,
        sessionId: session.id,
      },
    });
  });

  describe("deleting a turn", () => {
    const message = (
      id: string,
      role: "assistant" | "user",
      block: object = { type: "text", text: id },
    ) => ({
      createdAt: "2026-10-02T00:00:00.000Z",
      id,
      role,
      blocks: [block],
    });
    const setup = async (deleteSessionTurn: ReturnType<typeof vi.fn>) => {
      const todos = {
        tasks: [{ id: 1, subject: "Task", status: "pending" }],
        nextId: 2,
      };
      const loadSessionMessages = vi.fn().mockResolvedValue({
        hasMore: false,
        messages: [
          message("u1", "user"),
          message("a1", "assistant"),
          message("u2", "user"),
          message("a2", "assistant"),
          message("compaction-c", "assistant", {
            type: "compaction",
            compaction: { id: "c", status: "complete" },
          }),
          message("a3", "assistant"),
          message("u3", "user"),
          message("a4", "assistant"),
        ],
        todos,
      });
      Object.defineProperty(window, "pine", {
        configurable: true,
        value: {
          deleteSessionTurn,
          loadSessionMessages,
          resumeSession: vi.fn().mockResolvedValue({ session }),
        },
      });
      const store = useSessionStore();
      await store.resume(PROJECT_ID, session.id);
      return { loadSessionMessages, store };
    };
    const ids = (messages: readonly { id: string }[]) =>
      messages.map(({ id }) => id);

    it("drops the message and the work after it, once that has faded", async () => {
      const deleteSessionTurn = vi.fn().mockResolvedValue({ session });
      const { loadSessionMessages, store } = await setup(deleteSessionTurn);
      loadSessionMessages.mockResolvedValue({
        hasMore: false,
        messages: [],
        todos: { tasks: [], nextId: 1 },
      });
      const beforeRemoval = vi.fn((messageIds: readonly string[]) => {
        expect(messageIds).toEqual(["u2", "a2", "a3"]);
        expect(ids(store.messages)).toContain("u2");
        return Promise.resolve();
      });

      await store.deleteTurn(session.id, "u2", beforeRemoval);

      expect(deleteSessionTurn).toHaveBeenCalledWith({
        projectId: PROJECT_ID,
        sessionId: session.id,
        target: { messageId: "u2", userMessagesAfter: 1 },
      });
      expect(beforeRemoval).toHaveBeenCalledOnce();
      expect(ids(store.messages)).toEqual([
        "u1",
        "a1",
        "compaction-c",
        "u3",
        "a4",
      ]);
      expect(ids(store.outlineMessages)).not.toContain("u2");
      expect(store.todos?.tasks).toEqual([]);
    });

    it("keeps the transcript when the deletion fails", async () => {
      const { store } = await setup(
        vi.fn().mockRejectedValue(new Error("busy")),
      );
      const before = ids(store.messages);
      const beforeRemoval = vi.fn();
      await expect(
        store.deleteTurn(session.id, "u2", beforeRemoval),
      ).rejects.toThrow("busy");
      expect(beforeRemoval).not.toHaveBeenCalled();
      expect(ids(store.messages)).toEqual(before);
    });
  });

  it("restores the transcript when a rewrite is rejected", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [
            {
              createdAt: "2026-10-02T00:00:00.000Z",
              id: "u1",
              role: "user",
              blocks: [{ type: "text", text: "u1" }],
            },
          ],
        }),
        promptSession: vi.fn().mockRejectedValue(new Error("busy")),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    await expect(store.rewrite(session.id, "u1", "Edited")).rejects.toThrow(
      "busy",
    );

    expect(store.messages.map((message) => message.id)).toEqual(["u1"]);
    expect(store.isRunning).toBe(false);
  });

  it("retries a failed run without changing the transcript", async () => {
    const retrySession = vi
      .fn()
      .mockResolvedValueOnce({ accepted: true, session })
      .mockRejectedValueOnce(new Error("busy"));
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [
            {
              createdAt: "2026-10-02T00:00:00.000Z",
              id: "a1",
              role: "assistant",
              blocks: [
                { type: "error", error: { message: "401", retryable: true } },
              ],
            },
          ],
        }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
        retrySession,
      },
    });
    const store = useSessionStore();
    await store.resume(PROJECT_ID, session.id);

    await store.retry(session.id, "auto-approve");
    expect(retrySession).toHaveBeenCalledWith({
      approvalMode: "auto-approve",
      locale: "en-US",
      projectId: PROJECT_ID,
      sessionId: session.id,
    });
    expect(store.isRunning).toBe(true);
    expect(store.messages.map((message) => message.id)).toEqual(["a1"]);

    await expect(store.retry(session.id)).rejects.toThrow("busy");
    expect(store.isRunning).toBe(false);
  });

  it("queues steering on the active session and exposes pi queue updates", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    const promptSession = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession,
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.resume(PROJECT_ID, session.id);

    await store.prompt(
      "Change direction",
      { projectId: PROJECT_ID, sessionId: session.id },
      "auto-approve",
      "steer",
    );
    listener?.({
      type: "steering-queue",
      sessionId: session.id,
      messages: ["Change direction"],
    });

    expect(promptSession).toHaveBeenCalledWith({
      locale: "en-US",
      message: "Change direction",
      target: {
        kind: "session",
        projectId: PROJECT_ID,
        sessionId: session.id,
      },
      approvalMode: "auto-approve",
      streamingBehavior: "steer",
    });
    expect(store.steeringMessages).toEqual(["Change direction"]);
  });

  it("removes a deleted session and clears it when active", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        deleteSession: vi.fn().mockResolvedValue({ deleted: true }),
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    await seedRecent(store, [session]);
    await store.resume(PROJECT_ID, session.id);

    await expect(store.deleteSession(session.id)).resolves.toBe(true);

    expect(store.recentSessionsFor(PROJECT_ID)).toEqual([]);
    expect(store.activeSession).toBeNull();
    expect(store.messages).toEqual([]);
  });

  it("builds a text transcript from streaming agent events", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    let resolvePrompt:
      ((value: { session: PineSessionSummary }) => void) | undefined;
    const promptResult = new Promise<{ session: PineSessionSummary }>(
      (resolve) => {
        resolvePrompt = resolve;
      },
    );
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockReturnValue(promptResult),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    const prompt = store.prompt("Hello", { projectId: PROJECT_ID });

    listener?.({
      type: "run-state",
      sessionId: session.id,
      state: "running",
    });
    listener?.({
      type: "message-start",
      sessionId: session.id,
      messageId: "019cfe51-7166-79b9-a5b9-c652fcca9eac",
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [{ type: "text", text: "Hello" }],
      },
    });
    listener?.({
      type: "message-end",
      sessionId: session.id,
      messageId: "019cfe51-7166-79b9-a5b9-c652fcca9eac",
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [
          { type: "thinking", thinking: "Check the incoming message." },
          { type: "text", text: "Hello, world" },
        ],
      },
    });
    resolvePrompt?.({ session });
    await prompt;

    expect(store.messages).toEqual([
      expect.objectContaining({
        id: "019cfe51-7166-79b9-a5b9-c652fcca9eac",
        role: "assistant",
        status: "complete",
        blocks: [
          { type: "thinking", thinking: "Check the incoming message." },
          { type: "text", text: "Hello, world" },
        ],
      }),
    ]);
    expect(store.isRunning).toBe(true);
  });

  it("marks every call a stop cut off as stopped once the run is idle", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Run the tools", { projectId: PROJECT_ID });
    const emit = (event: PineAgentEvent) => listener?.(event);
    const toolCall = (id: string) => ({
      type: "toolCall",
      id,
      name: "bash",
      arguments: { command: id },
    });
    const tool = (
      type: "tool-start" | "tool-end",
      toolCallId: string,
      extra: { isError?: boolean; stopped?: boolean } = {},
    ) =>
      emit({
        type,
        sessionId: session.id,
        toolCallId,
        toolName: "bash",
        ...extra,
      });

    emit({ type: "run-state", sessionId: session.id, state: "running" });
    const message = {
      role: "assistant",
      timestamp: 1_784_000_000_000,
      content: [
        toolCall("done"),
        toolCall("ended"),
        toolCall("hung"),
        toolCall("unstarted"),
      ],
    };
    emit({
      type: "message-start",
      sessionId: session.id,
      messageId: "assistant-1",
      message,
    });
    emit({
      type: "message-end",
      sessionId: session.id,
      messageId: "assistant-1",
      message,
    });
    tool("tool-start", "done");
    tool("tool-end", "done", { isError: false });
    tool("tool-start", "ended");
    tool("tool-start", "hung");
    emit({ type: "run-state", sessionId: session.id, state: "aborting" });
    tool("tool-end", "ended", { isError: true, stopped: true });

    const calls = () =>
      store.messages.flatMap((entry) =>
        entry.blocks.flatMap((block) =>
          block.type === "toolCall"
            ? [
                {
                  id: block.toolCall.id,
                  status: block.toolCall.status,
                  stopped: block.toolCall.stopped === true,
                },
              ]
            : [],
        ),
      );
    expect(calls()).toEqual([
      { id: "done", status: "complete", stopped: false },
      { id: "ended", status: "error", stopped: true },
      { id: "hung", status: "running", stopped: false },
      { id: "unstarted", status: "pending", stopped: false },
    ]);

    emit({ type: "run-state", sessionId: session.id, state: "idle" });

    expect(calls()).toEqual([
      { id: "done", status: "complete", stopped: false },
      { id: "ended", status: "error", stopped: true },
      { id: "hung", status: "error", stopped: true },
      { id: "unstarted", status: "error", stopped: true },
    ]);
  });

  it("surfaces model and runtime errors in the transcript", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Try the provider", { projectId: PROJECT_ID });

    listener?.({
      type: "message-end",
      sessionId: session.id,
      messageId: "model-error",
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [],
        stopReason: "error",
        errorMessage: "Rate limit exceeded",
      },
    });
    listener?.({
      type: "session-error",
      sessionId: session.id,
      errorId: "compaction-error",
      message: "Compaction failed",
    });
    listener?.({
      type: "session-error",
      sessionId: session.id,
      errorId: "retries-failed",
      message: "Retry failed",
      retryable: true,
    });

    expect(store.messages).toEqual([
      expect.objectContaining({
        id: "model-error",
        blocks: [
          {
            type: "error",
            error: { message: "Rate limit exceeded", retryable: true },
          },
        ],
      }),
      expect.objectContaining({
        id: "error-compaction-error",
        blocks: [{ type: "error", error: { message: "Compaction failed" } }],
      }),
      expect.objectContaining({
        id: "error-retries-failed",
        blocks: [
          {
            type: "error",
            error: { message: "Retry failed", retryable: true },
          },
        ],
      }),
    ]);
  });

  it("tracks compaction progress in the transcript", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Keep working", { projectId: PROJECT_ID });

    listener?.({
      type: "compaction-start",
      sessionId: session.id,
      compactionId: "compaction-1",
    });
    expect(store.messages).toEqual([
      expect.objectContaining({
        id: "compaction-compaction-1",
        status: "streaming",
        blocks: [
          {
            type: "compaction",
            compaction: { id: "compaction-1", status: "running" },
          },
        ],
      }),
    ]);

    listener?.({
      type: "compaction-end",
      sessionId: session.id,
      compactionId: "compaction-1",
      status: "complete",
    });
    expect(store.messages[0]).toEqual(
      expect.objectContaining({
        id: "compaction-compaction-1",
        status: "complete",
        blocks: [
          {
            type: "compaction",
            compaction: { id: "compaction-1", status: "complete" },
          },
        ],
      }),
    );
  });

  it("tracks thinking completion and tool execution by call id", async () => {
    vi.useFakeTimers();
    try {
      let listener: ((event: PineAgentEvent) => void) | undefined;
      let resolvePrompt:
        ((value: { session: PineSessionSummary }) => void) | undefined;
      const promptResult = new Promise<{ session: PineSessionSummary }>(
        (resolve) => {
          resolvePrompt = resolve;
        },
      );
      Object.defineProperty(window, "pine", {
        configurable: true,
        value: {
          onSessionEvent: vi.fn((nextListener) => {
            listener = nextListener;
            return () => undefined;
          }),
          promptSession: vi.fn().mockReturnValue(promptResult),
        },
      });
      const store = useSessionStore();
      store.connectAgentEvents();
      const prompt = store.prompt("Inspect the file", {
        projectId: PROJECT_ID,
      });
      const messageId = "assistant-with-tool";

      listener?.({
        type: "run-state",
        sessionId: session.id,
        state: "running",
      });
      vi.setSystemTime(1_000);
      listener?.({
        type: "message-update",
        sessionId: session.id,
        messageId,
        updates: [
          { type: "thinking-start", contentIndex: 0, thinking: "" },
          {
            type: "thinking-delta",
            contentIndex: 0,
            delta: "Inspect.\nRead the file.",
          },
        ],
      });
      vi.setSystemTime(3_500);
      listener?.({
        type: "message-update",
        sessionId: session.id,
        messageId,
        updates: [
          {
            type: "thinking-end",
            contentIndex: 0,
            thinking: "Inspect.\nRead the file.",
          },
        ],
      });
      listener?.({
        type: "message-end",
        sessionId: session.id,
        messageId,
        message: {
          role: "assistant",
          timestamp: 500,
          content: [
            { type: "thinking", thinking: "Inspect.\nRead the file." },
            {
              type: "toolCall",
              id: "call-read",
              name: "read",
              arguments: { path: "/project/src/main.ts" },
            },
          ],
        },
      });
      listener?.({
        type: "tool-start",
        sessionId: session.id,
        toolCallId: "call-read",
        toolName: "read",
        payload: { path: "/project/src/main.ts" },
      });
      vi.setSystemTime(4_500);
      listener?.({
        type: "tool-end",
        sessionId: session.id,
        toolCallId: "call-read",
        toolName: "read",
        payload: { content: [{ type: "text", text: "export {}" }] },
        isError: false,
      });
      resolvePrompt?.({ session });
      await prompt;

      expect(store.messages).toEqual([
        expect.objectContaining({
          id: messageId,
          thinkingDurationMs: 2_500,
          thinkingStatus: "complete",
          blocks: [
            { type: "thinking", thinking: "Inspect.\nRead the file." },
            {
              type: "toolCall",
              toolCall: expect.objectContaining({
                durationMs: 1_000,
                id: "call-read",
                input: { path: "/project/src/main.ts" },
                status: "complete",
              }),
            },
          ],
        }),
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows bounded live tool argument previews before execution", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ accepted: true, session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("go", { projectId: PROJECT_ID });
    const sessionId = session.id;
    const messageId = "assistant-streaming-tool";

    listener?.({ type: "run-state", sessionId, state: "running" });
    listener?.({
      type: "message-update",
      sessionId,
      messageId,
      updates: [
        {
          type: "tool-call-start",
          contentIndex: 0,
          id: "call-bash",
          name: "bash",
        },
      ],
    });
    let blocks = store.messages[0]?.blocks ?? [];
    expect(
      blocks[0]?.type === "toolCall" && blocks[0].toolCall.input,
    ).toBeUndefined();

    // The utility process adds a parsed preview to bounded raw-delta batches.
    listener?.({
      type: "message-update",
      sessionId,
      messageId,
      updates: [
        {
          type: "tool-call-delta",
          contentIndex: 0,
          delta: '{"command":"bun run check"}',
          input: { command: "bun run check" },
        },
      ],
    });
    blocks = store.messages[0]?.blocks ?? [];
    expect(blocks[0]?.type === "toolCall" && blocks[0].toolCall.input).toEqual({
      command: "bun run check",
    });

    listener?.({
      type: "message-update",
      sessionId,
      messageId,
      updates: [
        {
          type: "tool-call-end",
          contentIndex: 0,
          id: "call-bash",
          name: "bash",
          input: { command: "bun run check" },
        },
      ],
    });
    blocks = store.messages[0]?.blocks ?? [];
    expect(blocks[0]?.type === "toolCall" && blocks[0].toolCall.input).toEqual({
      command: "bun run check",
    });

    // Execution start pins the complete payload without regressions.
    listener?.({
      type: "tool-start",
      sessionId,
      toolCallId: "call-bash",
      toolName: "bash",
      payload: { command: "bun run check", description: "Checks types" },
    });
    blocks = store.messages[0]?.blocks ?? [];
    expect(blocks[0]?.type === "toolCall" && blocks[0].toolCall.input).toEqual({
      command: "bun run check",
      description: "Checks types",
    });
  });

  it("streams a progress report as reply text instead of a tool call", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ accepted: true, session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("go", { projectId: PROJECT_ID });
    const sessionId = session.id;
    const messageId = "assistant-streaming-report";
    const update = (updates: PineAssistantMessageUpdate[]) =>
      listener?.({ type: "message-update", sessionId, messageId, updates });
    const blocks = () => store.messages[0]?.blocks ?? [];

    listener?.({ type: "run-state", sessionId, state: "running" });
    update([
      {
        type: "tool-call-start",
        contentIndex: 0,
        id: "call-report",
        name: "report_progress",
      },
    ]);
    expect(blocks()).toEqual([{ type: "text", text: "", report: true }]);

    update([
      {
        type: "tool-call-delta",
        contentIndex: 0,
        delta: '{"content":"Probably',
        input: { content: "Probably" },
      },
    ]);
    expect(blocks()).toEqual([
      { type: "text", text: "Probably", report: true },
    ]);

    update([
      {
        type: "tool-call-delta",
        contentIndex: 0,
        delta: " the cache.",
        input: { content: "Probably the cache." },
      },
    ]);
    expect(blocks()).toEqual([
      { type: "text", text: "Probably the cache.", report: true },
    ]);

    // Previews without usable content never shrink what is already shown.
    update([
      { type: "tool-call-delta", contentIndex: 0, delta: '"', input: {} },
      { type: "tool-call-delta", contentIndex: 0, delta: "}" },
      {
        type: "tool-call-start",
        contentIndex: 0,
        id: "call-report",
        name: "report_progress",
      },
    ]);
    expect(blocks()).toEqual([
      { type: "text", text: "Probably the cache.", report: true },
    ]);

    // A parallel call in the same message stays a tool call.
    update([
      {
        type: "tool-call-end",
        contentIndex: 0,
        id: "call-report",
        name: "report_progress",
        input: { content: "Probably the cache. Checking." },
      },
      {
        type: "tool-call-start",
        contentIndex: 1,
        id: "call-bash",
        name: "bash",
        input: { command: "ls" },
      },
    ]);
    const streamed = [
      { type: "text", text: "Probably the cache. Checking.", report: true },
      {
        type: "toolCall",
        toolCall: expect.objectContaining({ id: "call-bash", name: "bash" }),
      },
    ];
    expect(blocks()).toEqual(streamed);

    // Running the report shows nothing: no marker message, no block change.
    listener?.({
      type: "tool-start",
      sessionId,
      toolCallId: "call-report",
      toolName: "report_progress",
      payload: { content: "Probably the cache. Checking." },
    });
    listener?.({
      type: "tool-end",
      sessionId,
      toolCallId: "call-report",
      toolName: "report_progress",
      payload: {
        content: [
          { type: "text", text: "Shown to the user. Continue working." },
        ],
      },
      isError: false,
    });
    expect(store.messages).toHaveLength(1);
    expect(blocks()).toEqual(streamed);

    listener?.({
      type: "message-end",
      sessionId,
      messageId,
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [
          {
            type: "toolCall",
            id: "call-report",
            name: "report_progress",
            arguments: { content: "Probably the cache. Checking." },
          },
          {
            type: "toolCall",
            id: "call-bash",
            name: "bash",
            arguments: { command: "ls" },
          },
        ],
      },
    });
    expect(store.messages).toHaveLength(1);
    expect(blocks()).toEqual(streamed);
    expect(JSON.stringify(store.messages)).not.toContain("report_progress");
    expect(JSON.stringify(store.messages)).not.toContain("Shown to the user");
  });

  it("applies a large coalesced text stream without cumulative snapshots", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ accepted: true, session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("go", { projectId: PROJECT_ID });

    listener?.({
      type: "message-update",
      sessionId: session.id,
      messageId: "long-response",
      updates: [
        { type: "text-start", contentIndex: 0, text: "" },
        {
          type: "text-delta",
          contentIndex: 0,
          delta: "x".repeat(1_000),
        },
      ],
    });

    expect(store.messages).toHaveLength(1);
    expect(store.messages[0]?.blocks).toEqual([
      { type: "text", text: "x".repeat(1_000) },
    ]);
  });

  it("keeps the prompt title when a runtime summary omits display fields", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Describe the task", { projectId: PROJECT_ID });

    const summaryWithoutDisplayFields = { ...session };
    delete summaryWithoutDisplayFields.name;
    listener?.({
      type: "session-updated",
      sessionId: session.id,
      summary: summaryWithoutDisplayFields,
    });

    expect(store.activeSession?.preview).toBe("Describe the task");
    expect(store.recentSessionsFor(PROJECT_ID)[0]?.preview).toBe(
      "Describe the task",
    );
  });

  it("shows the agent's title suggestion until the user answers it", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    const renameSession = vi.fn(({ name }: { name: string }) =>
      Promise.resolve({ session: { ...session, name } }),
    );
    const replyTitleSuggestion = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
        renameSession,
        replyTitleSuggestion,
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Describe the task", { projectId: PROJECT_ID });
    const suggest = () =>
      listener?.({
        type: "session-updated",
        sessionId: session.id,
        summary: { ...session, titleSuggestion: "Agent title" },
      });

    suggest();
    expect(store.titleSuggestionFor(session.id)).toBe("Agent title");

    await store.replyTitleSuggestion(session.id, "dismiss");
    expect(replyTitleSuggestion).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      sessionId: session.id,
      reply: "dismiss",
    });
    expect(store.titleSuggestionFor(session.id)).toBeUndefined();

    suggest();
    await store.replyTitleSuggestion(session.id, "accept");
    expect(renameSession).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      sessionId: session.id,
      name: "Agent title",
    });
    expect(store.titleSuggestionFor(session.id)).toBeUndefined();
    expect(store.recentSessionsFor(PROJECT_ID)[0]?.name).toBe("Agent title");
  });

  it("keeps an existing session's preview when a later prompt is sent", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn(() => () => undefined),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Describe the task", { projectId: PROJECT_ID });
    await store.prompt("A later follow-up", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    expect(store.recentSessionsFor(PROJECT_ID)[0]?.preview).toBe(
      "Describe the task",
    );
  });

  it("ignores late events from a session after opening a new tab", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({
          hasMore: false,
          messages: [],
        }),
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        resumeSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.resume(PROJECT_ID, session.id);
    store.startDraft();

    listener?.({
      type: "run-state",
      sessionId: session.id,
      state: "running",
    });
    listener?.({
      type: "message-end",
      sessionId: session.id,
      messageId: "019cfe51-7166-79b9-a5b9-c652fcca9ead",
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [{ type: "text", text: "Late response" }],
      },
    });

    expect(store.activeSession).toBeNull();
    expect(store.messages).toEqual([]);
    expect(store.isRunning).toBe(false);
  });

  it("tracks context usage for the active session only", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Hello", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    listener?.({
      type: "context-usage",
      sessionId: "another-session",
      tokens: 1,
      contextWindow: 200_000,
      percent: 0.5,
      cost: 0.01,
      cacheHitRate: null,
      responseSpeed: null,
    });
    expect(store.contextUsage).toBeNull();

    listener?.({
      type: "context-usage",
      sessionId: session.id,
      tokens: 86_400,
      contextWindow: 200_000,
      percent: 43.2,
      cost: 0.1234,
      cacheHitRate: 75.5,
      responseSpeed: 82,
    });

    expect(store.contextUsage).toEqual({
      tokens: 86_400,
      contextWindow: 200_000,
      percent: 43.2,
      cost: 0.1234,
      cacheHitRate: 75.5,
      responseSpeed: 82,
    });
  });

  it("aborts a session once its cost limit is reached and blocks new prompts", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    const abortSession = vi.fn().mockResolvedValue({ aborted: true });
    const promptSession = vi.fn().mockResolvedValue({ session });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession,
        abortSession,
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Hello", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });
    store.setCostLimit(session.id, 1);

    const usage = {
      type: "context-usage" as const,
      sessionId: session.id,
      tokens: 10,
      contextWindow: 200_000,
      percent: 0.1,
      cacheHitRate: null,
      responseSpeed: null,
    };
    listener?.({ ...usage, cost: 0.9 });
    expect(abortSession).not.toHaveBeenCalled();

    listener?.({ ...usage, cost: 1.02 });
    listener?.({ ...usage, cost: 1.03 });
    expect(abortSession).toHaveBeenCalledOnce();
    expect(store.isCostLimitReached(session.id)).toBe(true);
    await expect(
      store.prompt("More", { projectId: PROJECT_ID, sessionId: session.id }),
    ).rejects.toThrow();

    store.setCostLimit(session.id, null);
    expect(store.isCostLimitReached(session.id)).toBe(false);
  });

  it("hands a cost limit set on the new-session page to the session it starts", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn(() => () => undefined),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.startDraft();
    expect(store.activeCostLimit).toBeNull();

    store.setActiveCostLimit(3);
    expect(store.activeCostLimit).toBe(3);
    expect(store.costLimitFor(session.id)).toBeNull();

    await store.prompt("Hello", { projectId: PROJECT_ID });
    expect(store.costLimitFor(session.id)).toBe(3);
    expect(store.draftCostLimit).toBeNull();
    store.setCostLimit(session.id, null);
  });

  it("keeps automatic approval decisions with their tool calls", async () => {
    const reviews = [
      {
        kind: "model" as const,
        modelId: "actual-reviewer",
        outcome: "deny" as const,
      },
    ];
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Run it", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    listener?.({
      type: "message-end",
      sessionId: session.id,
      messageId: "assistant-tool-review",
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [
          {
            type: "toolCall",
            id: "call-reviewed",
            name: "bash",
            arguments: { command: "dangerous-command" },
          },
        ],
      },
    });
    listener?.({
      type: "tool-review",
      sessionId: session.id,
      toolCallId: "call-reviewed",
      toolName: "bash",
      state: "reviewing",
      reviews,
    });

    let block = store.messages[0]?.blocks[0];
    expect(block?.type === "toolCall" && block.toolCall.approval).toEqual({
      state: "reviewing",
      reviews,
    });

    listener?.({
      type: "approval-decided",
      sessionId: session.id,
      requestId: "judge-1",
      toolCallId: "call-reviewed",
      verdict: "denied",
      decidedBy: "judge",
      reason: "Use a safer command.",
      reviews,
    });

    block = store.messages[0]?.blocks[0];
    expect(block?.type === "toolCall" && block.toolCall.approval).toEqual({
      state: "denied",
      decidedBy: "judge",
      reason: "Use a safer command.",
      reviews,
    });
  });

  it("shows nested MCP reviews on the active mcpScript call", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Run it", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    listener?.({
      type: "tool-start",
      sessionId: session.id,
      toolCallId: "script-call",
      toolName: "mcpScript",
      payload: { code: "await tools.call(...)" },
    });
    listener?.({
      type: "tool-review",
      sessionId: session.id,
      toolCallId: "nested-approval",
      toolName: "canvas-api_submit_assignment",
      state: "reviewing",
    });

    expect(store.reviewingToolCallIds.has("script-call")).toBe(true);
    let block = store.messages[0]?.blocks[0];
    expect(block?.type === "toolCall" && block.toolCall.approval).toEqual({
      state: "reviewing",
    });

    listener?.({
      type: "approval-decided",
      sessionId: session.id,
      requestId: "judge-1",
      toolCallId: "nested-approval",
      verdict: "denied",
      decidedBy: "judge",
      reason: "Review denied this call.",
    });

    expect(store.reviewingToolCallIds.has("script-call")).toBe(false);
    block = store.messages[0]?.blocks[0];
    expect(block?.type === "toolCall" && block.toolCall.approval).toEqual({
      state: "denied",
      decidedBy: "judge",
      reason: "Review denied this call.",
    });
  });

  it("does not attach a nested MCP review when multiple MCP calls are active", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Run it", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    for (const toolCallId of ["first", "second"]) {
      listener?.({
        type: "tool-start",
        sessionId: session.id,
        toolCallId,
        toolName: "mcpScript",
      });
    }
    listener?.({
      type: "tool-review",
      sessionId: session.id,
      toolCallId: "nested-approval",
      toolName: "canvas-api_submit_assignment",
      state: "reviewing",
    });

    expect(store.reviewingToolCallIds.has("first")).toBe(false);
    expect(store.reviewingToolCallIds.has("second")).toBe(false);
    expect(
      store.messages.every((message) =>
        message.blocks.every(
          (block) => block.type !== "toolCall" || !block.toolCall.approval,
        ),
      ),
    ).toBe(true);
  });

  it("reclassifies a sandbox-denied tool result as a denial", async () => {
    let listener: ((event: PineAgentEvent) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onSessionEvent: vi.fn((nextListener) => {
          listener = nextListener;
          return () => undefined;
        }),
        promptSession: vi.fn().mockResolvedValue({ session }),
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    await store.prompt("Run it", {
      projectId: PROJECT_ID,
      sessionId: session.id,
    });

    listener?.({
      type: "message-end",
      sessionId: session.id,
      messageId: "assistant-sandbox-denied",
      message: {
        role: "assistant",
        timestamp: 1_784_000_000_000,
        content: [
          {
            type: "toolCall",
            id: "call-bash",
            name: "bash",
            arguments: { command: "ps" },
          },
        ],
      },
    });
    listener?.({
      type: "tool-start",
      sessionId: session.id,
      toolCallId: "call-bash",
      toolName: "bash",
      payload: { command: "ps" },
    });
    listener?.({
      type: "tool-end",
      sessionId: session.id,
      toolCallId: "call-bash",
      toolName: "bash",
      payload: {
        content: [
          {
            type: "text",
            text: `${SANDBOX_DENIED_MESSAGE} Use privileged_bash for this operation.`,
          },
        ],
      },
      isError: true,
    });

    const block = store.messages[0]?.blocks[0];
    expect(block?.type === "toolCall" && block.toolCall).toEqual(
      expect.objectContaining({
        status: "error",
        approval: { state: "denied", decidedBy: "sandbox" },
      }),
    );
  });
});

describe("session structure signals", () => {
  type Listener = (event: PineSessionEvent) => void;

  const text = (id: string, role: "assistant" | "user") => ({
    createdAt: "2026-10-02T00:00:00.000Z",
    id,
    role,
    blocks: [{ type: "text" as const, text: id }],
  });

  function install(api: Record<string, unknown> = {}) {
    let listener: Listener | undefined;
    let snapshotListener:
      ((snapshots: WebSessionSnapshot[]) => void) | undefined;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        resumeSession: vi.fn().mockResolvedValue({ session }),
        onSessionEvent: vi.fn((callback: Listener) => {
          listener = callback;
          return () => undefined;
        }),
        onSessionSnapshot: vi.fn(
          (callback: (snapshots: WebSessionSnapshot[]) => void) => {
            snapshotListener = callback;
            return () => undefined;
          },
        ),
        ...api,
      },
    });
    const store = useSessionStore();
    store.connectAgentEvents();
    return {
      store,
      emit: (event: PineSessionEvent) => listener?.(event),
      snapshot: (snapshots: WebSessionSnapshot[]) =>
        snapshotListener?.(snapshots),
    };
  }

  const userStart = (messageId: string, content: string): PineSessionEvent => ({
    type: "message-start",
    sessionId: session.id,
    messageId,
    message: { role: "user", content },
  });
  const assistantUpdate = (
    messageId: string,
    delta: string,
  ): PineSessionEvent => ({
    type: "message-update",
    sessionId: session.id,
    messageId,
    updates: [{ type: "text-delta", contentIndex: 0, delta }],
  });

  beforeEach(() => {
    setActivePinia(createPinia());
    document.documentElement.lang = "en-US";
  });

  it("bumps the version on appends only, not on in-place updates", () => {
    const { store, emit } = install();
    const state = store.stateFor(session.id);
    const initial = state.structureVersion;

    emit(assistantUpdate("reply", "Hel"));
    const afterAppend = state.structureVersion;
    expect(afterAppend).toBeGreaterThan(initial);
    expect(state.indexOfMessage("reply")).toBe(0);

    emit(assistantUpdate("reply", "lo"));
    emit({
      type: "message-end",
      sessionId: session.id,
      messageId: "reply",
      message: {
        role: "assistant",
        content: [{ type: "text", text: "Hello" }],
      },
    });
    expect(state.structureVersion).toBe(afterAppend);
    expect(state.userMessages).toEqual([]);

    emit({
      type: "session-error",
      sessionId: session.id,
      errorId: "e1",
      message: "boom",
    });
    expect(state.structureVersion).toBeGreaterThan(afterAppend);
    expect(state.indexOfMessage("error-e1")).toBe(1);
    expect(state.indexOfMessage("missing")).toBe(-1);
  });

  it("bumps the version for tool and compaction placeholders, not for their progress", () => {
    const { store, emit } = install();
    const state = store.stateFor(session.id);

    emit({
      type: "tool-start",
      sessionId: session.id,
      toolCallId: "call-1",
      toolName: "bash",
      payload: { command: "ls" },
    });
    const afterTool = state.structureVersion;
    emit({
      type: "tool-update",
      sessionId: session.id,
      toolCallId: "call-1",
      toolName: "bash",
      payload: { content: [] },
    });
    expect(state.structureVersion).toBe(afterTool);

    emit({
      type: "compaction-start",
      sessionId: session.id,
      compactionId: "c1",
    });
    const afterCompaction = state.structureVersion;
    expect(afterCompaction).toBeGreaterThan(afterTool);
    emit({
      type: "compaction-end",
      sessionId: session.id,
      compactionId: "c1",
      status: "complete",
    });
    expect(state.structureVersion).toBe(afterCompaction);
    expect(state.messages.map((message) => message.id)).toEqual([
      "tool-call-1",
      "compaction-c1",
    ]);
  });

  it("lists user messages in order and replaces the list only when one changes", () => {
    const { store, emit } = install();
    const state = store.stateFor(session.id);

    emit(userStart("u1", "First"));
    const afterUser = state.userMessages;
    expect(afterUser.map((message) => message.id)).toEqual(["u1"]);

    emit(assistantUpdate("a1", "Reply"));
    emit(assistantUpdate("a1", " more"));
    expect(state.userMessages).toBe(afterUser);

    emit({
      type: "message-end",
      sessionId: session.id,
      messageId: "u1",
      message: { role: "user", content: "First, edited" },
    });
    expect(state.userMessages).not.toBe(afterUser);
    expect(state.userMessages).toEqual([state.messages[0]]);

    emit(userStart("u2", "Second"));
    expect(state.userMessages.map((message) => message.id)).toEqual([
      "u1",
      "u2",
    ]);
    expect(state.indexOfMessage("u2")).toBe(2);
  });

  it("keeps the array for a tool-call delta without input and for an unchanged record", () => {
    const { store, emit } = install();
    const state = store.stateFor(session.id);
    emit({
      type: "message-update",
      sessionId: session.id,
      messageId: "a1",
      updates: [
        {
          type: "tool-call-start",
          contentIndex: 0,
          id: "call-1",
          name: "write",
        },
      ],
    });
    const before = state.messages;
    const version = state.structureVersion;

    emit({
      type: "message-update",
      sessionId: session.id,
      messageId: "a1",
      updates: [{ type: "tool-call-delta", contentIndex: 0 }],
    });
    expect(state.messages).toBe(before);

    state.putMessage(before[0], 0);
    expect(state.messages).toBe(before);

    // A delta that carries parsed input still updates the call.
    emit({
      type: "message-update",
      sessionId: session.id,
      messageId: "a1",
      updates: [
        { type: "tool-call-delta", contentIndex: 0, input: { path: "/a" } },
      ],
    });
    expect(state.messages).not.toBe(before);
    const block = state.messages[0]?.blocks[0];
    expect(block?.type === "toolCall" && block.toolCall.input).toEqual({
      path: "/a",
    });
    expect(state.structureVersion).toBe(version);
  });

  it("bumps the version when a message is replaced under a new id", () => {
    const { store, emit } = install();
    const state = store.stateFor(session.id);
    emit(userStart("optimistic", "Hi"));
    const version = state.structureVersion;

    state.putMessage({ ...state.messages[0], id: "persisted" }, 0);

    expect(state.structureVersion).toBeGreaterThan(version);
    expect(state.indexOfMessage("persisted")).toBe(0);
    expect(state.indexOfMessage("optimistic")).toBe(-1);
    expect(state.userMessages.map((message) => message.id)).toEqual([
      "persisted",
    ]);
  });

  it("bumps the version when history loads, prepends and when the same ids come back", async () => {
    const loadSessionMessages = vi
      .fn()
      .mockResolvedValueOnce({
        hasMore: true,
        messages: [text("u2", "user"), text("a2", "assistant")],
        nextBefore: "u2",
      })
      .mockResolvedValueOnce({
        hasMore: false,
        messages: [text("u1", "user"), text("a1", "assistant")],
      });
    const { store } = install({ loadSessionMessages });
    const state = store.stateFor(session.id);
    const initial = state.structureVersion;

    await store.resume(PROJECT_ID, session.id);
    const afterHistory = state.structureVersion;
    expect(afterHistory).toBeGreaterThan(initial);
    expect(state.userMessages.map((message) => message.id)).toEqual(["u2"]);
    expect(state.indexOfMessage("a2")).toBe(1);

    await store.loadEarlierMessages();
    expect(state.structureVersion).toBeGreaterThan(afterHistory);
    expect(state.userMessages.map((message) => message.id)).toEqual([
      "u1",
      "u2",
    ]);
    expect(state.indexOfMessage("a2")).toBe(3);

    // A new array with the same ids in the same order is not a structure change.
    const settled = state.structureVersion;
    const users = state.userMessages;
    state.messages = [...state.messages];
    expect(state.structureVersion).toBe(settled);
    expect(state.userMessages).toBe(users);
  });

  it("bumps the version when a rewrite drops the tail and when it is rolled back", async () => {
    const promptSession = vi.fn().mockRejectedValue(new Error("busy"));
    const { store } = install({
      loadSessionMessages: vi.fn().mockResolvedValue({
        hasMore: false,
        messages: [
          text("u1", "user"),
          text("a1", "assistant"),
          text("u2", "user"),
        ],
      }),
      promptSession,
    });
    await store.resume(PROJECT_ID, session.id);
    const state = store.stateFor(session.id);
    const loaded = state.structureVersion;
    const versions: number[] = [];
    promptSession.mockImplementationOnce(() => {
      versions.push(state.structureVersion);
      expect(state.userMessages.map((message) => message.id)).toEqual(["u1"]);
      expect(state.indexOfMessage("u2")).toBe(-1);
      return Promise.reject(new Error("busy"));
    });

    await expect(store.rewrite(session.id, "u2", "Edited")).rejects.toThrow(
      "busy",
    );

    expect(versions[0]).toBeGreaterThan(loaded);
    expect(state.structureVersion).toBeGreaterThan(versions[0]);
    expect(state.userMessages.map((message) => message.id)).toEqual([
      "u1",
      "u2",
    ]);
    expect(state.indexOfMessage("u2")).toBe(2);
  });

  it("gives a restored or reset session a version it never had before", async () => {
    const loadSessionMessages = vi
      .fn()
      .mockResolvedValue({ hasMore: false, messages: [text("u1", "user")] });
    const { store, emit, snapshot } = install({ loadSessionMessages });
    await store.resume(PROJECT_ID, session.id);
    const before = store.stateFor(session.id).structureVersion;

    snapshot([
      {
        sessionId: session.id,
        projectId: PROJECT_ID,
        events: [assistantUpdate("live", "Hi")],
      },
    ]);
    await vi.waitFor(() =>
      expect(store.stateFor(session.id).messages).toHaveLength(2),
    );
    const restored = store.stateFor(session.id);
    expect(restored.structureVersion).toBeGreaterThan(before);
    expect(restored.indexOfMessage("live")).toBe(1);
    expect(restored.userMessages.map((message) => message.id)).toEqual(["u1"]);

    const restoredVersion = restored.structureVersion;
    emit({
      type: "session-reset",
      sessionId: session.id,
      projectId: PROJECT_ID,
    });
    await vi.waitFor(() =>
      expect(store.stateFor(session.id).historyLoaded).toBe(true),
    );
    expect(store.stateFor(session.id).structureVersion).toBeGreaterThan(
      restoredVersion,
    );
  });

  it("re-sorts the session lists when a summary changes, not when it repeats", async () => {
    const older: PineSessionSummary = {
      ...session,
      id: "older",
      updatedAt: "2026-07-13T00:00:00.000Z",
    };
    const { store, emit } = install();
    await seedRecent(store, [session, older]);
    const recent = store.recentSessionsFor(PROJECT_ID);

    emit({
      type: "session-updated",
      sessionId: "older",
      summary: { ...older },
    });
    expect(store.recentSessionsFor(PROJECT_ID)).toBe(recent);

    emit({
      type: "session-updated",
      sessionId: "older",
      summary: { ...older, updatedAt: "2026-07-15T00:00:00.000Z" },
    });
    expect(
      store.recentSessionsFor(PROJECT_ID).map((candidate) => candidate.id),
    ).toEqual(["older", session.id]);
  });
});
