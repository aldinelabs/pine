import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import LiveContextSetup from "@/components/workbench/LiveContextSetup.vue";

/**
 * jsdom has no layout, so the widths the row measures are set by hand: the
 * row is `rowWidth` wide, each control 40px, and Start's label 8px per
 * character.
 */
function stubLayout(rowWidth: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.testid === "live-context-setup" ? rowWidth : 0;
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const width =
        this.getAttribute("aria-hidden") === "true" && this.matches("span")
          ? (this.textContent?.length ?? 0) * 8
          : 40;
      return { width } as DOMRect;
    },
  );
}

function mountSetup(
  continues: boolean,
  translateTo = "en-US",
  engine: "octavo" | "device" = "device",
) {
  return mount(LiveContextSetup, {
    attachTo: document.body,
    props: {
      sources: ["mic", "system"],
      locale: "zh-CN",
      engine,
      signedIn: engine === "octavo",
      canSignIn: true,
      continues,
      translateTo,
    },
    global: { plugins: [createAppI18n("en-US")] },
  });
}

describe("LiveContextSetup", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("never truncates the language code", () => {
    const wrapper = mountSetup(false);
    const language = wrapper.get("[data-testid=live-context-language]");
    expect(language.text()).toBe("ZH (CN)");
    expect(language.classes()).not.toContain("truncate");
    expect(
      wrapper.get("[data-testid=live-context-options]").classes(),
    ).toContain("shrink-0");
  });

  it("drops Start to its icon when its label does not fit, keeping its name", async () => {
    // Sources, translation and options: 3 × 40 (jsdom has no gap), leaving
    // 80 for "Start", 5 × 8 + 40 for its icon and padding.
    stubLayout(200);
    const wrapper = mountSetup(false);
    await wrapper.setProps({ locale: "en-US" });
    await flushPromises();
    const start = wrapper.get("[data-testid=live-context-start]");
    expect(start.attributes("data-compact")).toBeUndefined();
    expect(start.text()).toBe("Start");

    // "Continue" needs 8 × 8 + 40.
    await wrapper.setProps({ continues: true });
    await flushPromises();
    expect(start.attributes("data-compact")).toBe("true");
    expect(start.attributes("title")).toBe("Continue");
    // Still its accessible name, read from the visually hidden label.
    expect(start.get(".sr-only").text()).toBe("Continue");
  });

  it("turns translation on and names the language it translates into", async () => {
    const wrapper = mountSetup(false, "fr-FR");
    const toggle = wrapper.get("[data-testid=live-context-translate]");
    expect(toggle.attributes("aria-label")).toBe(
      "Translate into French (France)",
    );
    expect(toggle.attributes("data-same-language")).toBeUndefined();
    await toggle.trigger("click");
    expect(wrapper.emitted("update:translate")).toEqual([[true]]);
  });

  it("says nothing is translated when the speech is already in that language", async () => {
    const wrapper = mountSetup(false, "zh-CN");
    const toggle = wrapper.get("[data-testid=live-context-translate]");
    expect(toggle.attributes("data-same-language")).toBe("true");
    expect(toggle.attributes("title")).toContain(
      "The speech is already in Chinese (China), so nothing will be translated.",
    );
    // Traditional Chinese is a different written language.
    await wrapper.setProps({ translateTo: "zh-TW" });
    expect(toggle.attributes("data-same-language")).toBeUndefined();
    // Octavo recognizes whatever is spoken.
    await wrapper.setProps({ translateTo: "zh-CN", engine: "octavo" });
    expect(toggle.attributes("data-same-language")).toBeUndefined();
  });

  it("chooses who transcribes in the menu, which names it", async () => {
    const wrapper = mountSetup(false, "en-US", "octavo");
    expect(wrapper.get("[data-testid=live-context-language]").text()).toBe(
      "Octavo",
    );
    await wrapper.get("[data-testid=live-context-options]").trigger("click");
    await flushPromises();
    expect(document.querySelector("[data-testid=live-context-sign-in]")).toBe(
      null,
    );
    document.querySelector<HTMLElement>("[data-engine=device]")?.click();
    await flushPromises();
    expect(wrapper.emitted("update:engine")).toEqual([["device"]]);
  });

  it("offers to sign in for Octavo while nobody is signed in", async () => {
    const wrapper = mountSetup(false);
    await wrapper.get("[data-testid=live-context-options]").trigger("click");
    await flushPromises();
    expect(
      document
        .querySelector("[data-engine=octavo]")
        ?.hasAttribute("data-disabled"),
    ).toBe(true);
    document
      .querySelector<HTMLElement>("[data-testid=live-context-sign-in]")
      ?.click();
    await flushPromises();
    expect(wrapper.emitted("signIn")).toHaveLength(1);
  });
});
