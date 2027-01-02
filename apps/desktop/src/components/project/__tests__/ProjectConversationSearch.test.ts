import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineTranscriptMessage } from "@/stores/session";
import ProjectConversationSearch from "../ProjectConversationSearch.vue";

function message(id: string, text: string): PineTranscriptMessage {
  return {
    id,
    role: "user",
    status: "complete",
    blocks: [{ type: "text", text }],
  } as PineTranscriptMessage;
}

function mountSearch(hasEarlier = false) {
  const ensureMessageLoaded = vi.fn().mockResolvedValue(undefined);
  const loadAll = vi.fn().mockResolvedValue(undefined);
  const wrapper = mount(ProjectConversationSearch, {
    attachTo: document.body,
    props: {
      messages: [
        message("m1", "first port"),
        message("m2", "second port"),
        message("m3", "third port"),
      ],
      hasEarlier,
      loadAll,
      ensureMessageLoaded,
      container: null,
    },
    global: { plugins: [createAppI18n("en-US")] },
  });
  const rows = () => wrapper.findAll('[data-slot="conversation-search-match"]');
  const input = wrapper.get("input");
  async function type(text: string): Promise<void> {
    await input.setValue(text);
    await vi.advanceTimersByTimeAsync(150);
    await flushPromises();
  }
  return { ensureMessageLoaded, input, loadAll, rows, type, wrapper };
}

describe("ProjectConversationSearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("goes to the chosen match on Enter, then on to the next", async () => {
    const { ensureMessageLoaded, input, rows, type, wrapper } = mountSearch();
    await type("port");
    expect(rows().map((row) => row.text())).toEqual([
      "You…third port",
      "You…second port",
      "You…first port",
    ]);

    await input.trigger("keydown", { key: "ArrowDown" });
    expect(rows()[1].attributes("aria-selected")).toBe("true");
    await input.trigger("keydown", { key: "Enter" });
    expect(ensureMessageLoaded).toHaveBeenLastCalledWith("m2");
    // The list folds, so it does not cover the passage.
    expect(rows()).toHaveLength(0);
    expect(wrapper.text()).toContain("2 / 3");

    await input.trigger("keydown", { key: "Enter" });
    expect(ensureMessageLoaded).toHaveBeenLastCalledWith("m1");
    await input.trigger("keydown", { key: "Enter", shiftKey: true });
    expect(ensureMessageLoaded).toHaveBeenLastCalledWith("m2");
    wrapper.unmount();
  });

  it("searches at once when Enter follows the typing", async () => {
    const { ensureMessageLoaded, input, wrapper } = mountSearch();
    await input.setValue("first");
    await input.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(ensureMessageLoaded).toHaveBeenCalledWith("m1");
    wrapper.unmount();
  });

  it("leaves Enter to an input method that is composing", async () => {
    const { ensureMessageLoaded, input, type, wrapper } = mountSearch();
    await type("port");
    await input.trigger("keydown", { key: "Enter", isComposing: true });
    expect(ensureMessageLoaded).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("loads the older messages once there is something to search for", async () => {
    const { loadAll, type, wrapper } = mountSearch(true);
    await flushPromises();
    expect(loadAll).not.toHaveBeenCalled();
    await type("nothing like it");
    expect(loadAll).toHaveBeenCalledOnce();
    expect(wrapper.text()).toContain("No matches found");
    wrapper.unmount();
  });

  it("keeps the chosen match when messages arrive", async () => {
    const { input, rows, type, wrapper } = mountSearch();
    await type("port");
    await input.trigger("keydown", { key: "ArrowDown" });
    await wrapper.setProps({
      messages: [...wrapper.props("messages"), message("m4", "new port")],
    });
    expect(rows()[2].attributes("aria-selected")).toBe("true");
    expect(rows()[2].text()).toContain("second");
    wrapper.unmount();
  });

  it("closes on Esc", async () => {
    const { input, wrapper } = mountSearch();
    await input.trigger("keydown", { key: "Escape" });
    expect(wrapper.emitted("close")).toHaveLength(1);
    wrapper.unmount();
  });
});
