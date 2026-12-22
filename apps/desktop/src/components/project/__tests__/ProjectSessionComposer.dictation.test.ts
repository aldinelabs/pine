import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { toast } from "vue-sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n, type AppLocale } from "@/app/i18n";
import type { DictationEvent, DictationStartRequest } from "@/shared/dictation";
import ProjectSessionComposer from "../ProjectSessionComposer.vue";

type EventBody = DictationEvent extends infer Event
  ? Event extends DictationEvent
    ? Omit<Event, "id">
    : never
  : never;

let unmount: (() => void) | undefined;
afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.restoreAllMocks();
});

async function mountComposer(
  props: Record<string, unknown> = {},
  {
    available = true,
    locale = "en-US",
  }: { available?: boolean; locale?: AppLocale } = {},
) {
  const listeners = new Set<(event: DictationEvent) => void>();
  const dictation = {
    available: vi.fn(() => Promise.resolve(available)),
    start: vi.fn<(request: DictationStartRequest) => Promise<void>>(() =>
      Promise.resolve(),
    ),
    stop: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
    cancel: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
    openSettings: vi.fn(() => Promise.resolve()),
    subscribe: vi.fn((listener: (event: DictationEvent) => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    }),
  };
  const pinia = createPinia();
  setActivePinia(pinia);
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getModelCatalog: () =>
        Promise.resolve({
          providers: [],
          models: [],
        }),
      dictation,
    },
  });
  const wrapper = mount(ProjectSessionComposer, {
    props: {
      projectId: "project-1",
      sessionId: "session-1",
      isActive: true,
      modelValue: "",
      // As a parent's v-model does, with its next render.
      "onUpdate:modelValue": (value: string) =>
        void wrapper.setProps({ modelValue: value }),
      ...props,
    },
    attachTo: document.body,
    global: {
      plugins: [pinia, createAppI18n(locale)],
      stubs: {
        Tooltip: { template: "<div><slot /></div>" },
        TooltipContent: { template: "<div><slot /></div>" },
        TooltipTrigger: { template: "<span><slot /></span>" },
        SessionSearchOverlay: true,
      },
    },
  });
  unmount = () => wrapper.unmount();
  await flushPromises();
  const textarea = wrapper.get("textarea");
  return {
    wrapper,
    dictation,
    textarea,
    text: () => textarea.element.value,
    button: () => wrapper.get('[data-slot="composer-primary-action"]'),
    async press(key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      textarea.element.dispatchEvent(event);
      await flushPromises();
      return event;
    },
    async send(body: EventBody) {
      const id = dictation.start.mock.calls.at(-1)?.[0].id ?? "";
      for (const listener of [...listeners]) listener({ id, ...body });
      await flushPromises();
    },
    hear(id: string, text: string, final = false) {
      return this.send({ kind: "segment", segment: { id, text, final } });
    },
  };
}

describe("composer dictation", () => {
  it("puts the microphone where Send was and keeps Enter sending", async () => {
    const composer = await mountComposer();
    expect(composer.button().attributes("aria-label")).toBe("Dictate");
    expect(composer.wrapper.text()).toContain("Send message");
    await composer.textarea.setValue("Typed");
    expect(composer.button().attributes("data-action")).toBe("dictate");
    await composer.press("Enter");
    expect(composer.wrapper.emitted("submit")).toEqual([["Typed"]]);
  });

  it("keeps Send where this computer or language cannot be transcribed", async () => {
    const other = await mountComposer({}, { available: false });
    expect(other.button().attributes("data-action")).toBe("send");
    expect((await other.press("d", { metaKey: true })).defaultPrevented).toBe(
      false,
    );
    expect(other.dictation.start).not.toHaveBeenCalled();
    unmount?.();

    const russian = await mountComposer({}, { locale: "ru-RU" });
    expect(russian.button().attributes("data-action")).toBe("send");
  });

  it("keeps Stop while the agent works, and steers with Enter", async () => {
    const composer = await mountComposer({ isRunning: true });
    expect(composer.button().attributes("data-action")).toBe("stop");
    await composer.button().trigger("click");
    expect(composer.wrapper.emitted("abort")).toHaveLength(1);

    await composer.press("d", { metaKey: true });
    await composer.send({ kind: "state", state: "listening" });
    await composer.hear("mic-0", "Skip the tests", true);
    // Escape stops dictation, not the agent.
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    await composer.press("Escape");
    window.removeEventListener("keydown", seen);
    expect(seen).not.toHaveBeenCalled();
    expect(composer.dictation.stop).toHaveBeenCalledTimes(1);
    await composer.send({ kind: "ended" });
    expect(composer.button().attributes("data-action")).toBe("dictate");
    expect(composer.text()).toBe("Skip the tests");
  });

  it("dictates with Cmd+D into the message and stops the same way", async () => {
    const composer = await mountComposer();
    await composer.textarea.setValue("Please");
    const event = await composer.press("d", { metaKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(composer.dictation.start).toHaveBeenCalledWith({
      id: expect.any(String) as string,
      locale: "en-US",
    });
    expect(document.activeElement).toBe(composer.textarea.element);
    await composer.send({ kind: "state", state: "listening" });
    expect(composer.button().attributes("aria-label")).toBe("Stop dictation");
    await composer.hear("mic-0", "open the");
    await composer.hear("mic-0", "open the settings");
    expect(composer.text()).toBe("Please open the settings");

    await composer.press("d", { metaKey: true });
    expect(composer.dictation.stop).toHaveBeenCalledTimes(1);
    expect(composer.button().attributes("disabled")).toBeDefined();
    await composer.hear("mic-0", "open the settings.", true);
    await composer.send({ kind: "ended" });
    expect(composer.text()).toBe("Please open the settings.");
    expect(composer.button().attributes("data-action")).toBe("dictate");
    expect(composer.wrapper.emitted("submit")).toBeUndefined();
  });

  it("opens a pill while listening and hides what is beside it", async () => {
    const composer = await mountComposer();
    const pill = () =>
      composer.wrapper.get('[data-slot="composer-voice-pill"]').attributes();
    const beside = () =>
      composer.wrapper
        .get('[data-slot="composer-action-neighbours"]')
        .attributes();
    expect(pill()).not.toHaveProperty("data-open");
    expect(beside()).not.toHaveProperty("inert");

    await composer.button().trigger("click");
    await composer.send({ kind: "state", state: "listening" });
    expect(pill()).toHaveProperty("data-open");
    expect(beside()).toHaveProperty("inert");

    await composer.button().trigger("click");
    expect(composer.dictation.stop).toHaveBeenCalledTimes(1);
    expect(pill()).not.toHaveProperty("data-open");
    expect(beside()).not.toHaveProperty("inert");
  });

  it("lets the pill close before Stop takes its place again", async () => {
    const composer = await mountComposer({ isRunning: true });
    const pill = () =>
      composer.wrapper.find('[data-slot="composer-voice-pill"]');
    expect(pill().exists()).toBe(false);
    await composer.press("d", { metaKey: true });
    await composer.send({ kind: "state", state: "listening" });
    expect(pill().attributes()).toHaveProperty("data-open");
    expect(pill().attributes()).toHaveProperty("data-recording");

    await composer.send({ kind: "ended" });
    expect(pill().attributes()).not.toHaveProperty("data-recording");
    expect(composer.button().attributes("data-action")).toBe("stop");
    expect(pill().attributes()).not.toHaveProperty("data-open");
    await vi.waitFor(() => expect(pill().exists()).toBe(false));
  });

  describe("pressing the microphone", () => {
    const at = (clientX: number) => ({ button: 0, pointerId: 1, clientX });

    async function pressFor(ms: number) {
      const composer = await mountComposer();
      await composer.textarea.setValue("Before");
      const now = vi.spyOn(performance, "now").mockReturnValue(1000);
      await composer.button().trigger("pointerdown", at(200));
      await composer.send({ kind: "state", state: "listening" });
      await composer.hear("mic-0", "hello");
      now.mockReturnValue(1000 + ms);
      return composer;
    }

    it("goes on listening after a click", async () => {
      const composer = await pressFor(100);
      await composer.button().trigger("pointerup", at(200));
      await composer.button().trigger("click", { detail: 1 });
      expect(composer.dictation.start).toHaveBeenCalledTimes(1);
      expect(composer.dictation.stop).not.toHaveBeenCalled();

      await composer.button().trigger("pointerdown", at(200));
      await composer.button().trigger("pointerup", at(200));
      await composer.button().trigger("click", { detail: 1 });
      expect(composer.dictation.stop).toHaveBeenCalledTimes(1);
    });

    it("listens only while it is held", async () => {
      const composer = await pressFor(900);
      await composer.button().trigger("pointerup", at(190));
      await composer.button().trigger("click", { detail: 1 });
      expect(composer.dictation.stop).toHaveBeenCalledTimes(1);
      expect(composer.text()).toBe("Before hello");
    });

    it("drops what was said when a held press slides left", async () => {
      const composer = await pressFor(900);
      await composer.button().trigger("pointermove", at(170));
      expect(composer.dictation.cancel).not.toHaveBeenCalled();
      await composer.button().trigger("pointermove", at(130));
      expect(composer.dictation.cancel).toHaveBeenCalledTimes(1);
      await composer.button().trigger("pointerup", at(130));
      await composer.button().trigger("click", { detail: 1 });
      await flushPromises();
      expect(composer.text()).toBe("Before");
      expect(composer.dictation.start).toHaveBeenCalledTimes(1);
    });
  });

  it("greys words that may still change until they are final", async () => {
    const composer = await mountComposer();
    const draft = () => composer.wrapper.find('[data-slot="dictation-draft"]');
    await composer.textarea.setValue("Please");
    await composer.press("d", { metaKey: true });
    await composer.send({ kind: "state", state: "listening" });
    expect(draft().exists()).toBe(false);

    await composer.hear("mic-0", "open the");
    expect(draft().element.textContent).toBe(" open the");
    expect(draft().classes()).toContain("text-muted-foreground");
    const overlay = composer.wrapper.get('[data-slot="dictation-text"]');
    expect(overlay.element.textContent?.trim()).toBe("Please open the\u200b");
    expect(overlay.attributes("aria-hidden")).toBe("true");
    const dictating = "session-composer-input--dictating";
    expect(composer.textarea.classes()).toContain(dictating);

    // Only the text box has what an input method is composing.
    await composer.textarea.trigger("compositionstart");
    expect(draft().exists()).toBe(false);
    expect(composer.textarea.classes()).not.toContain(dictating);
    await composer.textarea.trigger("compositionend");
    await flushPromises();
    expect(draft().exists()).toBe(true);

    // Final with the same words: the text stays, the grey goes.
    await composer.hear("mic-0", "open the", true);
    expect(draft().exists()).toBe(false);
    expect(composer.textarea.classes()).not.toContain(dictating);

    await composer.hear("mic-1", "door");
    expect(draft().element.textContent).toBe(" door");
    await composer.wrapper.setProps({ isActive: false });
    expect(draft().exists()).toBe(false);
    expect(composer.text()).toBe("Please open the door");
  });

  it("sends once with Enter, after the last words arrive", async () => {
    const composer = await mountComposer();
    await composer.button().trigger("click");
    await composer.send({ kind: "state", state: "listening" });
    await composer.hear("mic-0", "ship");
    await composer.press("Enter");
    await composer.press("Enter");
    expect(composer.wrapper.emitted("submit")).toBeUndefined();
    await composer.hear("mic-0", "Ship it.", true);
    await composer.send({ kind: "ended" });
    expect(composer.wrapper.emitted("submit")).toEqual([["Ship it."]]);
  });

  it("stops listening when its tab or conversation changes, sending nothing", async () => {
    const composer = await mountComposer();
    await composer.press("d", { metaKey: true });
    await composer.send({ kind: "state", state: "listening" });
    await composer.hear("mic-0", "half");
    await composer.press("Enter");
    await composer.wrapper.setProps({ sessionId: "session-2", modelValue: "" });
    await composer.hear("mic-0", "half a thought", true);
    expect(composer.dictation.cancel).toHaveBeenCalledTimes(1);
    expect(composer.text()).toBe("");
    expect(composer.wrapper.emitted("submit")).toBeUndefined();

    await composer.press("d", { metaKey: true });
    await composer.wrapper.setProps({ isActive: false });
    expect(composer.dictation.cancel).toHaveBeenCalledTimes(2);
  });

  it("waits for an input method before writing", async () => {
    const composer = await mountComposer();
    await composer.press("d", { metaKey: true });
    await composer.send({ kind: "state", state: "listening" });
    await composer.textarea.trigger("compositionstart");
    await composer.hear("mic-0", "hello");
    expect(composer.text()).toBe("");
    await composer.textarea.trigger("compositionend");
    await flushPromises();
    expect(composer.text()).toBe("hello");
  });

  it("shows progress in the empty text box and explains a refused microphone", async () => {
    const error = vi.spyOn(toast, "error").mockReturnValue("");
    const composer = await mountComposer();
    await composer.press("d", { metaKey: true });
    expect(composer.textarea.attributes("placeholder")).toBe(
      "Getting ready to listen…",
    );
    await composer.send({
      kind: "state",
      state: "downloading",
      progress: 0.42,
    });
    expect(composer.textarea.attributes("placeholder")).toContain("42%");
    await composer.send({ kind: "ended", error: "permission_denied" });
    expect(composer.button().attributes("data-action")).toBe("dictate");
    expect(error.mock.calls[0]?.[0]).toBe("Microphone access is off");
    const action = error.mock.calls[0]?.[1]?.action as { onClick(): void };
    action.onClick();
    expect(composer.dictation.openSettings).toHaveBeenCalled();
  });
});
