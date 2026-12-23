import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h, reactive } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { ComposerHostCommandName } from "@/lib/composerCommands";
import type { PineSessionSummary } from "@/shared/sessions";
import { useHelpStore } from "@/stores/help";
import { useSessionStore } from "@/stores/session";
import { useSessionCommands, WINDOW_COMMANDS_KEY } from "../useSessionCommands";

const navigation = vi.hoisted(() => ({
  activate: vi.fn(),
  openNewDraft: vi.fn(() => Promise.resolve()),
}));
const sideChat = vi.hoisted(() => ({ ask: vi.fn(), open: vi.fn() }));
const exportSession = vi.hoisted(() => vi.fn());
const handleError = vi.hoisted(() => vi.fn());
vi.mock("@/composables/useContentTabNavigation", () => ({
  useContentTabNavigation: () => navigation,
}));
vi.mock("@/composables/useSideChat", () => ({ useSideChat: () => sideChat }));
vi.mock("@/composables/useSessionExport", () => ({
  useSessionExport: () => ({ exportSession }),
}));
vi.mock("@/app/errors/errorHandler", () => ({ handleError }));

const summary = { id: "s1", name: "Old" } as PineSessionSummary;

function setup(
  state: { sessionId?: string; isAssistant?: boolean; isRunning?: boolean },
  hasWindow = true,
) {
  const current = reactive({
    sessionId: undefined as string | undefined,
    isAssistant: false,
    isRunning: false,
    ...state,
  });
  const abort = vi.fn();
  const windowCommands = {
    automations: vi.fn(),
    mcp: vi.fn(),
    memory: vi.fn(),
    search: vi.fn(),
    settings: vi.fn(),
    skills: vi.fn(),
    usage: vi.fn(),
  };
  let result!: ReturnType<typeof useSessionCommands>;
  mount(
    defineComponent(() => {
      result = useSessionCommands({
        projectId: () => "p1",
        session: () => (current.sessionId ? summary : null),
        sessionId: () => current.sessionId,
        isAssistant: () => current.isAssistant,
        isRunning: () => current.isRunning,
        abort,
      });
      return () => h("div");
    }),
    {
      global: {
        plugins: [createAppI18n("en-US")],
        provide: hasWindow
          ? { [WINDOW_COMMANDS_KEY as symbol]: windowCommands }
          : {},
      },
    },
  );
  const reason = (name: ComposerHostCommandName) =>
    result.commands.value.find((command) => command.name === name)?.unavailable;
  const names = () => result.commands.value.map((command) => command.name);
  return { ...result, abort, current, names, reason, windowCommands };
}

describe("useSessionCommands", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("says what a draft and a running session cannot do yet", () => {
    const { current, reason } = setup({});
    for (const name of ["compact", "rename", "export", "side"] as const)
      expect(reason(name)).toBe("available after the first message");
    expect(reason("stop")).toBe("no response is running");
    expect(reason("new")).toBeUndefined();

    current.sessionId = "s1";
    expect(reason("compact")).toBeUndefined();
    current.isRunning = true;
    expect(reason("compact")).toBe("available once the response ends");
    expect(reason("stop")).toBeUndefined();
    expect(reason("rename")).toBeUndefined();
  });

  it("leaves out what the Orchestrator and a window without dialogs lack", () => {
    const assistant = setup({ sessionId: "s1", isAssistant: true }).names();
    for (const name of ["compact", "rename", "side", "orchestrator"])
      expect(assistant).not.toContain(name);
    expect(assistant).toContain("skills");
    expect(setup({ sessionId: "s1" }, false).names()).not.toContain("skills");
  });

  it("compacts this session and reports a failure", async () => {
    const compact = vi
      .spyOn(useSessionStore(), "compactContext")
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(new Error("Nothing to compact"));
    const { run } = setup({ sessionId: "s1" });
    run("compact");
    await flushPromises();
    expect(compact).toHaveBeenCalledWith("s1");
    expect(handleError).not.toHaveBeenCalled();
    run("compact");
    await flushPromises();
    expect(handleError).toHaveBeenCalledOnce();
  });

  it("renames at once with a name and asks for one without", async () => {
    const rename = vi
      .spyOn(useSessionStore(), "renameSession")
      .mockResolvedValue({ ...summary, name: "New" });
    const { isRenameOpen, run } = setup({ sessionId: "s1" });
    run("rename", "New");
    await flushPromises();
    expect(rename).toHaveBeenCalledWith("s1", "New");
    expect(isRenameOpen.value).toBe(false);
    run("rename");
    expect(isRenameOpen.value).toBe(true);
    expect(rename).toHaveBeenCalledOnce();
  });

  it("runs the rest", () => {
    const { abort, current, run, windowCommands } = setup({ sessionId: "s1" });
    run("stop");
    expect(abort).not.toHaveBeenCalled();
    current.isRunning = true;
    run("stop");
    expect(abort).toHaveBeenCalledOnce();
    run("export");
    expect(exportSession).toHaveBeenCalledWith("s1");
    run("side");
    expect(sideChat.open).toHaveBeenCalledOnce();
    expect(sideChat.ask).not.toHaveBeenCalled();
    run("side", "What is a ryokan?");
    expect(sideChat.ask).toHaveBeenCalledWith("What is a ryokan?");
    expect(sideChat.open).toHaveBeenCalledOnce();
    run("new");
    expect(navigation.openNewDraft).toHaveBeenCalledWith("p1");
    run("help");
    expect(useHelpStore().isOverviewOpen).toBe(true);
    for (const [name, open] of Object.entries(windowCommands)) {
      run(name as ComposerHostCommandName);
      expect(open).toHaveBeenCalledOnce();
    }
  });
});
