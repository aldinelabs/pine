import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref, shallowRef } from "vue";
import { useTranscriptJump } from "../useTranscriptJump";

function boxAt(element: Element, top: number): void {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    top,
    bottom: top + 20,
  } as DOMRect);
}

describe("useTranscriptJump", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("goes to the message whose text opens in a drawer over the page", async () => {
    document.body.innerHTML = `
      <div id="container">
        <div data-slot="message-scroller-viewport">
          <div data-message-id="a1"></div>
        </div>
      </div>
      <div data-slot="drawer-content">
        <p data-text-key="a1:0">Looking around.</p>
      </div>`;
    const viewport = document.querySelector(
      '[data-slot="message-scroller-viewport"]',
    )!;
    const message = document.querySelector("[data-message-id]")!;
    const text = document.querySelector("[data-text-key]")!;
    boxAt(viewport, 0);
    // Measuring the text in the drawer would scroll the conversation by 900.
    boxAt(text, 900);
    vi.spyOn(message, "getBoundingClientRect").mockImplementation(
      () => ({ top: 300 - viewport.scrollTop }) as DOMRect,
    );
    const scope = effectScope();
    const revealed = shallowRef<{ key: string }>();
    const { jump } = scope.run(() =>
      useTranscriptJump({
        container: ref(document.querySelector<HTMLElement>("#container")),
        revealed,
        ensureMessageLoaded: async () => {},
        onNavigating: () => {},
      }),
    )!;
    await jump(
      {
        key: "a1:0:0",
        textKey: "a1:0",
        messageId: "a1",
        role: "assistant",
        ordinal: 0,
        before: "",
        match: "Looking",
        after: " around.",
      },
      "Looking",
    );
    expect(revealed.value).toEqual({ key: "a1:0" });
    expect(viewport.scrollTop).toBe(300);
    scope.stop();
  });
});
