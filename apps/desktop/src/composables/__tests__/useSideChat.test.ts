import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineSessionSummary } from "@/shared/sessions";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useSessionStore } from "@/stores/session";
import { useSideChatStore } from "@/stores/sideChat";
import { useSideChat } from "../useSideChat";

vi.mock("vue-sonner", () => ({ toast: { error: vi.fn() } }));

const session = { id: "parent", name: "Kyoto" } as PineSessionSummary;

function setup(promptSideChat = vi.fn().mockResolvedValue({ accepted: true })) {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      onSideChatEvent: vi.fn(() => () => undefined),
      openSideChat: vi.fn().mockResolvedValue({
        sideChatId: "side",
        parentSessionId: session.id,
        persistent: false,
        messages: [],
      }),
      promptSideChat,
    },
  });
  useContentTabsStore().openSession(session, "project");
  useSessionStore().activeSession = session;
  vi.spyOn(useSessionStore(), "projectOf").mockReturnValue("project");
  let sideChat!: ReturnType<typeof useSideChat>;
  mount(
    defineComponent(() => {
      sideChat = useSideChat();
      return () => h("div");
    }),
    { global: { plugins: [createAppI18n("en-US")] } },
  );
  return { promptSideChat, sideChat, sideChats: useSideChatStore() };
}

describe("useSideChat", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("opens a side chat and asks at once", async () => {
    const { promptSideChat, sideChat, sideChats } = setup();
    await sideChat.ask("What is a ryokan?");
    expect(promptSideChat).toHaveBeenCalledWith(
      expect.objectContaining({
        sideChatId: "side",
        message: "What is a ryokan?",
      }),
    );
    expect(sideChats.active(session.id)?.unsent).toBeUndefined();
  });

  it("keeps a question it cannot send yet", async () => {
    const { promptSideChat, sideChat, sideChats } = setup();
    await sideChat.ask("First");
    await sideChat.ask("Second");
    expect(promptSideChat).toHaveBeenCalledOnce();
    expect(sideChats.active(session.id)?.unsent).toBe("Second");
  });

  it("keeps a question that failed to send", async () => {
    const { sideChat, sideChats } = setup(
      vi.fn().mockRejectedValue(new Error("offline")),
    );
    await sideChat.ask("First");
    expect(sideChats.active(session.id)?.unsent).toBe("First");
  });
});
