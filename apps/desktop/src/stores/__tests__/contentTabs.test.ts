import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONTENT_TABS_STORAGE_KEY } from "@/lib/contentTabStorage";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import type { PineSessionSummary } from "@/shared/sessions";
import { isNewSessionDraft, useContentTabsStore } from "../contentTabs";
import { useSessionStore } from "../session";

const firstSession: PineSessionSummary = {
  createdAt: "2026-08-25T00:00:00.000Z",
  id: "019cfe51-7166-79b9-a5b9-c652fcca9eab",
  messageCount: 2,
  preview: "First prompt",
  updatedAt: "2026-08-25T00:01:00.000Z",
};

describe("content tabs store", () => {
  it("keeps a tab's name when the conversation comes back without one", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", { ...firstSession, name: "Report" });
    store.bindSession("session-1", {
      ...firstSession,
      name: undefined,
      preview: "",
    });
    expect(store.tabs[0]).toMatchObject({ label: "Report" });
  });

  it("counts a draft as untouched until something is typed or staged", () => {
    const store = useContentTabsStore();
    const draft = store.createSessionTab({ reuseDraft: false });
    expect(store.isDraftUntouched(draft.id)).toBe(true);

    store.noteComposerText(draft.id, true);
    expect(store.isDraftUntouched(draft.id)).toBe(false);
    store.noteComposerText(draft.id, false);
    store.addAttachments(draft.id, [
      {
        name: "notes.md",
        path: "/notes.md",
        extension: "md",
        size: 12,
        modifiedAt: "",
      },
    ]);
    expect(store.isDraftUntouched(draft.id)).toBe(false);
    store.setAttachments(draft.id, []);
    store.setDraftMutators(draft.id, [
      { kind: "activate-authoring", target: "skill" },
    ]);
    expect(store.isDraftUntouched(draft.id)).toBe(false);
  });

  it("keeps a draft's approval mode per tab until it becomes a session", () => {
    const store = useContentTabsStore();
    const draft = store.createSessionTab({ reuseDraft: false });
    const other = store.createSessionTab({ reuseDraft: false });

    store.setDraftApprovalMode(draft.id, "let-me-review");

    expect(store.draftApprovalModeFor(draft.id)).toBe("let-me-review");
    expect(store.draftApprovalModeFor(other.id)).toBe("auto-approve");
    store.bindSession(draft.id, firstSession);
    expect(store.draftApprovalModeFor(draft.id)).toBe("auto-approve");
  });

  it("keeps pending composer attachments separate, deduplicates them, and releases closed tabs", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    const draft = store.createSessionTab();
    const attachment = {
      name: "notes.md",
      path: "/notes.md",
      extension: "md",
      size: 12,
      modifiedAt: "",
    };
    store.addAttachments("session-1", [attachment]);
    store.addAttachments("session-1", [attachment]);
    store.addAttachments(draft.id, [{ ...attachment, path: "/other.md" }]);
    expect(store.attachmentsFor("session-1")).toEqual([attachment]);
    expect(store.attachmentsFor(draft.id)).toHaveLength(1);
    store.setAttachments("session-1", []);
    expect(store.attachmentsFor("session-1")).toEqual([]);
    store.close(draft.id, draft.id);
    expect(store.attachmentsFor(draft.id)).toEqual([]);
    expect(store.addAttachments(draft.id, [attachment])).toBe(false);
  });

  it("stages composer quotes per session tab, skipping repeats, and releases closed tabs", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    const draft = store.createSessionTab();
    const comment = {
      text: "passage",
      file: "/repo/a.md",
      lines: "3",
      comment: "Why?",
    };
    expect(store.addQuotes("session-1", [comment, { text: "passage" }])).toBe(
      true,
    );
    store.addQuotes("session-1", [{ ...comment, lines: "4" }]);
    store.addQuotes(draft.id, [{ text: "other" }]);
    expect(store.quotesFor("session-1")).toEqual([
      comment,
      { text: "passage" },
    ]);
    expect(store.quotesFor(draft.id)).toEqual([{ text: "other" }]);
    expect(store.setQuotes("session-1", [])).toBe(true);
    expect(store.quotesFor("session-1")).toEqual([]);
    store.close(draft.id, draft.id);
    expect(store.composerQuotes[draft.id]).toBeUndefined();
    expect(store.addQuotes(draft.id, [comment])).toBe(false);
    const file = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "a.md",
    });
    expect(store.addQuotes(file.id, [comment])).toBe(false);
    expect(store.quotesFor(file.id)).toEqual([]);
  });

  it("keeps a tab that quotes are staged into", () => {
    const store = useContentTabsStore();
    const tab = store.openSession(firstSession, "p1", "session-1", {
      preview: true,
    });
    expect(store.isPreviewTab(tab.id)).toBe(true);
    store.addQuotes(tab.id, []);
    expect(store.isPreviewTab(tab.id)).toBe(true);
    store.addQuotes(tab.id, [{ text: "a" }]);
    expect(store.isPreviewTab(tab.id)).toBe(false);
  });

  it("carries staged quotes through a failed first message and a rebind", () => {
    const store = useContentTabsStore();
    const quote = { text: "q", file: "/a.md", comment: "c" };
    const draft = store.createSessionTab({
      projectId: "p1",
      reuseDraft: false,
    });
    store.addQuotes(draft.id, [quote]);
    store.beginPrompt(draft.id, "hi");
    const restored = store.failPrompt(draft.id)!;
    expect(store.quotesFor(restored)).toEqual([quote]);

    const bound = store.bindSession(restored, firstSession)!;
    const other = store.createSessionTab({ reuseDraft: false });
    store.addQuotes(other.id, [{ text: "more" }]);
    expect(store.bindSession(other.id, firstSession)?.id).toBe(bound.id);
    expect(store.quotesFor(bound.id)).toEqual([quote, { text: "more" }]);
    expect(store.composerQuotes[other.id]).toBeUndefined();

    store.reset();
    expect(store.composerQuotes).toEqual({});
  });

  it("keeps a draft's mutators through a failed first message", () => {
    const store = useContentTabsStore();
    const mutator = {
      kind: "activate-authoring",
      target: "automation",
    } as const;
    const draft = store.createSessionTab({
      projectId: "p1",
      reuseDraft: false,
      mutators: [mutator, mutator],
    });
    expect(draft.mutators).toEqual([mutator]);
    expect(store.beginPrompt(draft.id, "Every morning")).toBe(true);
    expect(store.mutatorsFor(draft.id)).toEqual([mutator]);
    // Back in its own tab, beside the window's other empty draft.
    const restored = store.failPrompt(draft.id)!;
    expect(restored).toBe(draft.id);
    expect(store.mutatorsFor(restored)).toEqual([mutator]);
    store.bindSession(restored, firstSession);
    expect(store.mutatorsFor(restored)).toEqual([]);
  });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setActivePinia(createPinia());
  });

  /** A new Pinia reads the window's saved tabs, as a reload does. */
  function reloadStore() {
    setActivePinia(createPinia());
    return useContentTabsStore();
  }

  it("relabels a session's tab and leaves the tabs alone when nothing changes", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    const before = store.tabs;
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    store.updateSession({ ...firstSession, messageCount: 3 });
    expect(store.tabs).toBe(before);
    expect(setItem).not.toHaveBeenCalledWith(
      CONTENT_TABS_STORAGE_KEY,
      expect.anything(),
    );
    store.updateSession({ ...firstSession, name: "Renamed" });
    expect(store.tabs[0]).toMatchObject({ id: "session-1", label: "Renamed" });
    setItem.mockRestore();
  });

  it("starts new drafts in the temporary workspace", () => {
    const store = useContentTabsStore();
    expect(store.tabs).toEqual([
      {
        id: "session-1",
        kind: "session",
        projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
        state: "draft",
      },
    ]);
    store.bindSession("session-1", firstSession);
    expect(store.createSessionTab()).toMatchObject({
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
    });
  });

  it("starts new drafts in the project last chosen for a draft", () => {
    const store = useContentTabsStore();
    store.rememberDraftProject("one");
    expect(store.createSessionTab({ reuseDraft: false })).toMatchObject({
      projectId: "one",
    });
    // The choice survives a reload.
    expect(reloadStore().tabs).toContainEqual(
      expect.objectContaining({ state: "draft", projectId: "one" }),
    );

    const store2 = useContentTabsStore();
    store2.removeProject("one");
    expect(store2.lastDraftProjectId).toBe(TEMPORARY_WORKSPACE_PROJECT_ID);
    expect(store2.createSessionTab({ reuseDraft: false })).toMatchObject({
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
    });
  });

  it("uses live session activity for new drafts independently of sidebar project order", () => {
    const store = useContentTabsStore();
    store.rememberDraftProject("old-choice");
    const sessions = useSessionStore();
    sessions.allRecentSessions = [
      { ...firstSession, projectId: "active-project" },
    ];
    expect(store.createSessionTab({ reuseDraft: false }).projectId).toBe(
      "active-project",
    );
    sessions.allRecentSessions = [
      { ...firstSession, projectId: "newer-project" },
    ];
    expect(store.createSessionTab({ reuseDraft: false }).projectId).toBe(
      "newer-project",
    );
    expect(
      store.createSessionTab({ reuseDraft: false, projectId: "explicit" })
        .projectId,
    ).toBe("explicit");
    expect(store.lastDraftProjectId).toBe("old-choice");
  });

  it("retargets only drafts, and a reused draft only when asked", () => {
    const store = useContentTabsStore();
    expect(store.setDraftProject("session-1", "one")).toBe(true);
    expect(store.tabs[0]).toMatchObject({ projectId: "one" });
    expect(store.createSessionTab()).toMatchObject({
      id: "session-1",
      projectId: "one",
    });
    expect(store.createSessionTab({ projectId: "two" })).toMatchObject({
      id: "session-1",
      projectId: "two",
    });

    store.bindSession("session-1", firstSession);
    expect(store.setDraftProject("session-1", "one")).toBe(false);
    expect(store.tabs[0]).toMatchObject({ projectId: "two", state: "bound" });
  });

  it("asks a newly opened draft's composer for focus once", () => {
    const store = useContentTabsStore();
    expect(store.composerFocusTabId).toBeNull();

    const draft = store.createSessionTab({ reuseDraft: false });
    expect(store.composerFocusTabId).toBe(draft.id);
    store.clearComposerFocus("other");
    expect(store.composerFocusTabId).toBe(draft.id);
    store.clearComposerFocus(draft.id);
    expect(store.composerFocusTabId).toBeNull();

    const reused = store.createSessionTab();
    expect(store.composerFocusTabId).toBe(reused.id);
  });

  it("keeps each tab's project through creation and binding", () => {
    const store = useContentTabsStore();
    store.setDraftProject("session-1", "one");
    store.beginPrompt("session-1", "pending");
    expect(store.tabs[0]).toMatchObject({
      projectId: "one",
      state: "creating",
    });
    store.bindSession("session-1", firstSession);
    expect(store.tabs[0]).toMatchObject({ projectId: "one", state: "bound" });

    const opened = store.openSession({ ...firstSession, id: "second" }, "two");
    expect(opened).toMatchObject({ projectId: "two", sessionId: "second" });
  });

  it("persists reordered tabs without changing selection", () => {
    const store = useContentTabsStore();
    const file = store.openFile({
      projectId: "one",
      folderId: "root",
      relativePath: "notes.txt",
    });
    const other = store.openFile({
      projectId: "two",
      folderId: "root",
      relativePath: "image.png",
    });
    store.setActiveTab(file.id);
    store.moveTab(other.id, "session-1", "before");
    store.moveTab("session-1", file.id, "after");
    expect(store.tabs.map((tab) => tab.id)).toEqual([
      other.id,
      file.id,
      "session-1",
    ]);

    const restored = reloadStore();
    expect(restored.tabs.map((tab) => tab.id)).toEqual([
      other.id,
      file.id,
      "session-1",
    ]);
    expect(restored.tabs.map((tab) => tab.projectId)).toEqual([
      "two",
      "one",
      TEMPORARY_WORKSPACE_PROJECT_ID,
    ]);
    expect(restored.fallbackActiveTabId).toBe(file.id);
  });

  it("restores the artifact a file tab was opened from", () => {
    const store = useContentTabsStore();
    const tab = store.presentFile(
      {
        source: "project",
        projectId: "one",
        folderId: "folder",
        relativePath: "report.md",
      },
      "one",
      "submit-1",
      undefined,
      { sessionId: "s1", path: "/project/report.md" },
    );

    const restored = reloadStore().tabs.find(
      (candidate) => candidate.id === tab.id,
    );
    expect(restored).toMatchObject({
      artifact: { sessionId: "s1", path: "/project/report.md" },
    });
  });

  it("prefers this window's reload state over the last launch", () => {
    const store = useContentTabsStore();
    store.openFile({ projectId: "one", folderId: "root", relativePath: "a" });
    localStorage.setItem(
      CONTENT_TABS_STORAGE_KEY,
      JSON.stringify({ activeTabId: null, tabs: [] }),
    );
    expect(reloadStore().tabs).toHaveLength(2);
    sessionStorage.clear();
    expect(reloadStore().tabs).toEqual([]);
  });

  it("does not resurrect closed or deleted tabs", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    const file = store.openFile({
      projectId: "one",
      folderId: "root",
      relativePath: "image.png",
    });
    store.setActiveTab("session-1");
    store.removeSession(firstSession.id, "session-1");
    const restored = reloadStore();
    expect(restored.tabs.map((tab) => tab.id)).toEqual([file.id]);
    expect(restored.fallbackActiveTabId).toBe(file.id);
    restored.close(file.id, file.id);
    expect(reloadStore().tabs).toEqual([]);
  });

  it("moves a teleported session's tab to its new project", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    store.moveSessionToProject(firstSession.id, "one");
    expect(store.tabs[0]).toMatchObject({
      projectId: "one",
      sessionId: firstSession.id,
      state: "bound",
    });
  });

  it("closes every tab of a deleted project", () => {
    const store = useContentTabsStore();
    store.setDraftProject("session-1", "one");
    const kept = store.openFile({
      projectId: "two",
      folderId: "root",
      relativePath: "a",
    });
    store.openFile({ projectId: "one", folderId: "root", relativePath: "b" });
    store.setActiveTab("session-1");
    store.removeProject("one");
    expect(store.tabs.map((tab) => tab.id)).toEqual([kept.id]);
    expect(store.fallbackActiveTabId).toBe(kept.id);
    store.removeProject("two");
    expect(store.tabs).toEqual([
      expect.objectContaining({
        kind: "session",
        projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
        state: "draft",
      }),
    ]);
  });

  it("drops presented file tabs on restore because their grant is per-run", () => {
    localStorage.setItem(
      CONTENT_TABS_STORAGE_KEY,
      JSON.stringify({
        activeTabId: "file-2",
        tabs: [
          {
            id: "file-1",
            kind: "file",
            source: "project",
            label: "main.ts",
            projectId: "one",
            folderId: "root",
            relativePath: "src/main.ts",
          },
          {
            id: "file-2",
            kind: "file",
            source: "presented",
            label: "report.pdf",
            path: "/Users/me/Downloads/report.pdf",
            projectId: "one",
          },
          {
            id: "session-1",
            kind: "session",
            state: "bound",
            sessionId: "s1",
            projectId: "one",
          },
        ],
      }),
    );
    const store = useContentTabsStore();

    // The project file and session survive; the presented file cannot be read
    // without the grant the run that presented it owned.
    expect(store.tabs.map((tab) => tab.id)).toEqual(["file-1", "session-1"]);
    expect(store.fallbackActiveTabId).toBe("file-1");
  });

  it("restores interrupted creation and keeps independent drafts", () => {
    const store = useContentTabsStore();
    store.setDraftProject("session-1", "one");
    store.beginPrompt("session-1", "pending");
    store.createSessionTab();
    const restored = reloadStore();
    expect(restored.tabs).toEqual([
      { id: "session-1", kind: "session", projectId: "one", state: "draft" },
      {
        id: "session-2",
        kind: "session",
        projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
        state: "draft",
      },
    ]);
    expect(restored.beginPrompt("session-1", "retry")).toBe(true);
  });

  it.each([
    "broken",
    '{"tabs":{}}',
    '{"tabs":[{"kind":"file"}],"activeTabId":null}',
    // Per-project lists from before tabs carried their project.
    '{"tabs":[{"id":"session-1","kind":"session","state":"draft"}],"activeTabId":null}',
  ])("falls back to a draft for invalid storage: %s", (value) => {
    localStorage.setItem(CONTENT_TABS_STORAGE_KEY, value);
    const store = useContentTabsStore();
    expect(store.tabs).toEqual([
      {
        id: "session-1",
        kind: "session",
        projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
        state: "draft",
      },
    ]);
  });

  it("keeps navigation usable when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("unavailable");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const store = useContentTabsStore();
    expect(() => store.close("session-1", "session-1")).not.toThrow();
    expect(store.tabs).toEqual([]);
  });

  it("binds a prompt result to the tab that sent it", () => {
    const store = useContentTabsStore();
    const firstTabId = "session-1";
    store.beginPrompt(firstTabId, "Pending prompt");
    const secondTab = store.createSessionTab();

    store.bindSession(firstTabId, firstSession);

    expect(secondTab.state).toBe("draft");
    expect(store.tabs).toContainEqual(
      expect.objectContaining({
        id: firstTabId,
        sessionId: firstSession.id,
        state: "bound",
      }),
    );
  });

  it("moves a draft through creating to bound", () => {
    const store = useContentTabsStore();

    expect(store.beginPrompt("session-1", "First prompt")).toBe(true);
    expect(store.tabs).toContainEqual(
      expect.objectContaining({
        id: "session-1",
        label: "First prompt",
        state: "creating",
      }),
    );

    store.bindSession("session-1", firstSession);

    expect(store.tabs).toContainEqual(
      expect.objectContaining({
        id: "session-1",
        sessionId: firstSession.id,
        state: "bound",
      }),
    );
  });

  it("leaves no tabs after closing the last one", () => {
    const store = useContentTabsStore();
    expect(store.close("session-1", "session-1")).toBe("");
    expect(store.tabs).toEqual([]);
    expect(store.createSessionTab().state).toBe("draft");
  });

  it("opens distinct files without replacing existing tabs and reuses the same file", () => {
    const store = useContentTabsStore();
    const file = {
      projectId: "p1",
      folderId: "f1",
      relativePath: "src/main.ts",
    };
    const first = store.openFile(file);
    const second = store.openFile({ ...file, relativePath: "image.png" });
    const otherRoot = store.openFile({ ...file, folderId: "f2" });
    expect(store.openFile(file).id).toBe(first.id);
    expect(new Set([first.id, second.id, otherRoot.id]).size).toBe(3);
    expect(store.tabs).toHaveLength(4);
    expect(store.close("session-1", first.id)).toBe(first.id);
    expect(store.tabs.every((tab) => tab.kind === "file")).toBe(true);
    expect(store.close(first.id, first.id)).toBe(second.id);
    store.reset();
    expect(store.tabs).toEqual([
      {
        id: "session-1",
        kind: "session",
        projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
        state: "draft",
      },
    ]);
  });

  it("opens presented files as their own tabs and reuses them by path", () => {
    const store = useContentTabsStore();
    const project = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "src/main.ts",
    });
    const presented = store.presentFile(
      { source: "presented", path: "/Users/me/Downloads/report.pdf" },
      "p1",
    );
    expect(presented).toMatchObject({
      kind: "file",
      label: "report.pdf",
      projectId: "p1",
      source: "presented",
      path: "/Users/me/Downloads/report.pdf",
    });
    // Presenting the same file twice highlights one tab instead of two.
    expect(
      store.presentFile(
        { source: "presented", path: "/Users/me/Downloads/report.pdf" },
        "p1",
      ).id,
    ).toBe(presented.id);
    expect(store.tabs).toHaveLength(3);
    // A presented path never collides with a project-relative file.
    expect(presented.id).not.toBe(project.id);
    expect(store.tabs.some((tab) => tab.id === presented.id)).toBe(true);
  });

  it("remembers the resolved target for a presentation after its tab closes", () => {
    const store = useContentTabsStore();
    const target = {
      source: "presented" as const,
      path: "/canonical/report.pdf",
    };
    const tab = store.presentFile(target, "p1", "present-call");
    store.close(tab.id, "session-1");

    expect(store.presentedTargetFor("present-call")).toEqual(target);
    expect(
      store.presentFile(store.presentedTargetFor("present-call")!, "p1").id,
    ).not.toBe(tab.id);
    store.reset();
    expect(store.presentedTargetFor("present-call")).toBeUndefined();
  });

  it("updates a reused presentation's location and clears it when omitted", () => {
    const store = useContentTabsStore();
    const target = {
      source: "presented" as const,
      path: "/canonical/report.md",
    };
    const reveal = { line: 2, highlights: [{ start: 2, end: 3 }] };
    const first = store.presentFile(target, "p1", "call-1", reveal);
    expect(first.reveal).toEqual(reveal);
    const next = store.presentFile(target, "p1", "call-2", {
      line: 4,
      highlights: [],
    });
    expect(next.id).toBe(first.id);
    expect(next.reveal).toEqual({ line: 4, highlights: [] });
    expect(store.presentFile(target, "p1").reveal).toBeUndefined();
    expect(store.tabs.filter((tab) => tab.kind === "file")).toHaveLength(1);
  });

  it("opens an existing session tab instead of duplicating it", () => {
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    store.createSessionTab();

    const opened = store.openSession(
      firstSession,
      TEMPORARY_WORKSPACE_PROJECT_ID,
      store.createSessionTab().id,
    );

    expect(opened.id).toBe("session-1");
    expect(
      store.tabs.filter(
        (tab) => tab.kind === "session" && tab.state === "bound",
      ),
    ).toHaveLength(1);
  });
});

describe("preview tabs", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setActivePinia(createPinia());
  });

  const secondSession: PineSessionSummary = {
    ...firstSession,
    id: "019cfe51-7166-79b9-a5b9-c652fcca9eac",
    preview: "Second prompt",
  };
  const thirdSession: PineSessionSummary = {
    ...firstSession,
    id: "019cfe51-7166-79b9-a5b9-c652fcca9ead",
    preview: "Third prompt",
  };

  it("lets a casual open replace the untouched preview tab in place", () => {
    const store = useContentTabsStore();
    const first = store.openSession(firstSession, "p1", "session-1", {
      preview: true,
    });
    expect(store.isPreviewTab(first.id)).toBe(true);
    const second = store.openSession(secondSession, "p1", first.id, {
      preview: true,
    });
    expect(store.tabs.map((tab) => tab.id)).toEqual([second.id]);
    expect(store.isPreviewTab(second.id)).toBe(true);
  });

  it("adds a tab once the preview was kept", () => {
    const store = useContentTabsStore();
    const first = store.openSession(firstSession, "p1", "session-1", {
      preview: true,
    });
    store.keepTab(first.id);
    const second = store.openSession(secondSession, "p1", first.id, {
      preview: true,
    });
    expect(store.tabs.map((tab) => tab.id)).toEqual([first.id, second.id]);
    expect(store.isPreviewTab(first.id)).toBe(false);
  });

  it("keeps a tab that is opened on purpose or reopened as an explicit open", () => {
    const store = useContentTabsStore();
    const first = store.openSession(firstSession, "p1", "session-1", {
      preview: true,
    });
    store.openSession(firstSession, "p1", first.id);
    expect(store.isPreviewTab(first.id)).toBe(false);
  });

  it("replaces an untouched preview when a new session starts, otherwise adds a tab", () => {
    const store = useContentTabsStore();
    const first = store.openSession(firstSession, "p1", "session-1", {
      preview: true,
    });
    const draft = store.createSessionTab({
      reuseDraft: false,
      replaceActivePreview: first.id,
    });
    expect(store.tabs.map((tab) => tab.id)).toEqual([draft.id]);

    const second = store.openSession(secondSession, "p1", draft.id, {
      preview: true,
    });
    store.keepTab(second.id);
    const another = store.createSessionTab({
      reuseDraft: false,
      replaceActivePreview: second.id,
    });
    expect(store.tabs.map((tab) => tab.id)).toEqual([second.id, another.id]);
  });

  it("keeps a tab once a message starts, files attach, or a tab is dragged", () => {
    const store = useContentTabsStore();
    const first = store.openSession(firstSession, "p1", "session-1", {
      preview: true,
    });
    store.addAttachments(first.id, [
      {
        name: "a.md",
        path: "/a.md",
        extension: "md",
        size: 1,
        modifiedAt: "",
      },
    ]);
    expect(store.isPreviewTab(first.id)).toBe(false);

    const draft = store.createSessionTab({ reuseDraft: false });
    const file = store.openFile(
      { projectId: "p1", folderId: "f1", relativePath: "a.txt" },
      { preview: true },
    );
    expect(store.isPreviewTab(file.id)).toBe(true);
    store.moveTab(file.id, first.id, "before");
    expect(store.isPreviewTab(file.id)).toBe(false);
    store.beginPrompt(draft.id, "hi");
    expect(store.isPreviewTab(draft.id)).toBe(false);
  });

  it("previews files too, and keeps a file the agent presents", () => {
    const store = useContentTabsStore();
    const a = store.openFile(
      { projectId: "p1", folderId: "f1", relativePath: "a.txt" },
      { preview: true },
    );
    const b = store.openFile(
      { projectId: "p1", folderId: "f1", relativePath: "b.txt" },
      { preview: true },
    );
    expect(store.tabs.map((tab) => tab.id)).toEqual(["session-1", b.id]);
    expect(store.tabs.some((tab) => tab.id === a.id)).toBe(false);
    store.presentFile(
      {
        source: "project",
        projectId: "p1",
        folderId: "f1",
        relativePath: "b.txt",
      },
      "p1",
    );
    expect(store.isPreviewTab(b.id)).toBe(false);
  });

  it("reopens closed tabs newest first in their old slot, skipping open ones", () => {
    const store = useContentTabsStore();
    const first = store.openSession(firstSession, "p1", "session-1");
    const second = store.openSession(secondSession, "p1");
    const third = store.openSession(thirdSession, "p1");
    store.close(first.id, third.id);
    store.close(second.id, third.id);
    expect(store.tabs.map((tab) => tab.id)).toEqual([third.id]);

    expect(store.reopenClosedTab()?.id).toBe(second.id);
    expect(store.tabs.map((tab) => tab.id)).toEqual(
      [second.id, third.id].slice(0, 1).concat(third.id),
    );
    // The first session is opened again by other means, so it is skipped.
    store.openSession(firstSession, "p1");
    expect(store.reopenClosedTab()).toBeNull();
  });

  it("does not remember drafts or deleted sessions as reopenable", () => {
    const store = useContentTabsStore();
    const bound = store.openSession(firstSession, "p1", "session-1");
    const draft = store.createSessionTab({ reuseDraft: false });
    store.close(draft.id, bound.id);
    store.close(bound.id, bound.id);
    store.removeSession(firstSession.id, "");
    expect(store.reopenClosedTab()).toBeNull();
  });
});

describe("the Assistant's tab among drafts", () => {
  it("is a draft but never the new session", () => {
    const store = useContentTabsStore();
    const assistant = store.openAssistant();
    expect(assistant.kind === "session" && assistant.state).toBe("draft");
    expect(isNewSessionDraft(assistant)).toBe(false);

    const draft = store.createSessionTab();
    expect(draft.id).not.toBe(assistant.id);
    expect(isNewSessionDraft(draft)).toBe(true);
  });

  it("stays open on the empty Assistant when its conversation is cleared", () => {
    const store = useContentTabsStore();
    const other = store.openSession(firstSession, "p1");
    const assistant = store.openAssistant({ ...firstSession, id: "assist-1" });
    store.openFile({
      projectId: "p1",
      folderId: "root",
      relativePath: "a.md",
    });
    expect(assistant.kind === "session" && assistant.state).toBe("bound");
    const order = store.tabs.map((tab) => tab.id);

    const next = store.removeSession("assist-1", assistant.id);
    const cleared = store.tabs.find((tab) => tab.id === next);
    expect(cleared).toMatchObject({
      kind: "session",
      state: "draft",
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
      orchestrator: true,
    });
    expect(cleared && isNewSessionDraft(cleared)).toBe(false);
    // In its place, and the next message starts a new conversation there.
    expect(store.tabs.map((tab) => tab.id)).toEqual(
      order.map((id) => (id === assistant.id ? next : id)),
    );
    expect(store.fallbackActiveTabId).toBe(next);
    expect(store.openAssistant().id).toBe(next);

    // Cleared from elsewhere, it stays put without taking focus.
    store.bindSession(next, { ...firstSession, id: "assist-2" });
    expect(store.removeSession("assist-2", other.id)).toBe(other.id);
    expect(
      store.tabs.filter(
        (tab) =>
          tab.kind === "session" && tab.state === "draft" && tab.orchestrator,
      ),
    ).toHaveLength(1);
    expect(store.tabs.some((tab) => tab.id === other.id)).toBe(true);
  });

  it("keeps a failed new session out of the Assistant's tab, and the reverse", () => {
    const store = useContentTabsStore();
    const assistant = store.openAssistant();
    const draft = store.createSessionTab({ projectId: "p1" });
    store.addAttachments(draft.id, [
      {
        name: "a.md",
        path: "/a.md",
        extension: "md",
        kind: "file",
        size: 1,
        modifiedAt: "2026-11-24T00:00:00.000Z",
      },
    ]);
    store.beginPrompt(draft.id, "hi");

    // No other new-session draft: it turns back into one itself.
    expect(store.failPrompt(draft.id)).toBe(draft.id);
    expect(store.attachmentsFor(assistant.id)).toEqual([]);

    store.beginPrompt(assistant.id, "hi");
    expect(store.failPrompt(assistant.id)).toBe(assistant.id);
    expect(store.tabs.some((tab) => tab.id === draft.id)).toBe(true);
  });
});

describe("tabs saved by several browser pages", () => {
  const secondSession = { ...firstSession, id: "second", preview: "Second" };
  let originalPine: PropertyDescriptor | undefined;
  /** Each page of a browser has its own session storage. */
  let pages: Map<string, string | null>;
  let current: string;

  function enterPage(name: string): void {
    pages.set(current, sessionStorage.getItem(CONTENT_TABS_STORAGE_KEY));
    sessionStorage.clear();
    const own = pages.get(name);
    if (own) sessionStorage.setItem(CONTENT_TABS_STORAGE_KEY, own);
    current = name;
  }

  function openPage(name: string) {
    enterPage(name);
    setActivePinia(createPinia());
    return useContentTabsStore();
  }

  function openTabs(store: ReturnType<typeof useContentTabsStore>): string[] {
    return store.tabs.flatMap((tab) =>
      tab.kind === "session" && tab.state === "bound" ? [tab.sessionId] : [],
    );
  }

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    pages = new Map();
    current = "old";
    originalPine = Object.getOwnPropertyDescriptor(window, "pine");
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { runtime: "web" },
    });
  });

  afterEach(() => {
    if (originalPine) Object.defineProperty(window, "pine", originalPine);
    else Reflect.deleteProperty(window, "pine");
  });

  it("keeps a tab closed when an older page hears about its sessions", () => {
    const old = openPage("old");
    old.openSession(firstSession, "p1", "session-1");
    old.openSession(secondSession, "p1");

    const recent = openPage("recent");
    const closed = recent.tabs.find(
      (tab) =>
        tab.kind === "session" &&
        "sessionId" in tab &&
        tab.sessionId === "second",
    );
    recent.close(closed!.id, recent.tabs[0].id);

    enterPage("old");
    old.updateSession({ ...firstSession, name: "A new title" });
    expect(openTabs(old)).toEqual([firstSession.id, "second"]);

    expect(openTabs(openPage("next"))).toEqual([firstSession.id]);
  });

  it("starts from the older page again once the user rearranges it", () => {
    const old = openPage("old");
    old.openSession(firstSession, "p1", "session-1");
    const recent = openPage("recent");
    recent.close(recent.tabs[0].id, recent.tabs[0].id);

    enterPage("old");
    old.openSession(secondSession, "p1");
    expect(openTabs(openPage("next"))).toEqual([firstSession.id, "second"]);
  });
});
