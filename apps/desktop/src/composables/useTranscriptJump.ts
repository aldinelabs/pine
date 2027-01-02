import {
  inject,
  nextTick,
  onScopeDispose,
  watch,
  type InjectionKey,
  type Ref,
  type ShallowRef,
} from "vue";
import { useOptionalMessageScrollerContext } from "@/components/ui/message-scroller/useMessageScroller";
import { locateMatch, type ConversationMatch } from "@/lib/conversationSearch";

const HIGHLIGHT = "pine-search";
/** Folded steps unfold for 500ms, and offscreen text gets its real height. */
const SETTLE_MS = 700;
/** A slow render can outlast that, so the passage must also have stood still. */
const STILL_FRAMES = 5;
const MAX_SETTLE_MS = 4_000;
/** Where in the view the passage lands, from its top. */
const VIEW_POSITION = 0.4;

/** The text a jump goes to: whatever folds it away opens. */
export const REVEALED_TEXT_KEY: InjectionKey<
  Readonly<ShallowRef<{ key: string } | undefined>>
> = Symbol("revealed-text");

/** Calls `open` with the key of each text a jump goes to. */
export function onTextRevealed(open: (key: string) => void): void {
  const revealed = inject(REVEALED_TEXT_KEY, undefined);
  if (!revealed) return;
  watch(revealed, (text) => text && open(text.key), { immediate: true });
}

function quoted(value: string): string {
  return `"${value.replaceAll(/["\\]/gu, "\\$&")}"`;
}

function supportsHighlights(): boolean {
  return typeof Highlight !== "undefined" && "highlights" in CSS;
}

/** Brings a range into view in the elements that scroll inside `viewport`. */
function revealInside(range: Range, viewport: HTMLElement): void {
  for (
    let element = range.startContainer.parentElement;
    element && element !== viewport;
    element = element.parentElement
  ) {
    const tall = element.scrollHeight > element.clientHeight + 1;
    const wide = element.scrollWidth > element.clientWidth + 1;
    if (!tall && !wide) continue;
    const { overflowX, overflowY } = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const passage = range.getBoundingClientRect();
    if (
      tall &&
      /auto|scroll/u.test(overflowY) &&
      (passage.top < box.top || passage.bottom > box.bottom)
    )
      element.scrollTop +=
        passage.top - box.top - element.clientHeight * VIEW_POSITION;
    if (
      wide &&
      /auto|scroll/u.test(overflowX) &&
      (passage.left < box.left || passage.right > box.right)
    )
      element.scrollLeft +=
        passage.left - box.left - element.clientWidth * VIEW_POSITION;
  }
}

/**
 * Takes the transcript to a match and marks it until `clear`. The mark is a
 * CSS highlight over the rendered text, as those of follow-ups are.
 */
export function useTranscriptJump(options: {
  container: Ref<HTMLElement | null>;
  revealed: Ref<{ key: string } | undefined>;
  ensureMessageLoaded: (messageId: string) => Promise<void>;
  onNavigating: (active: boolean) => void;
}) {
  const scroller = useOptionalMessageScrollerContext();
  let request = 0;
  let target: { match: ConversationMatch; query: string } | undefined;
  let range: Range | undefined;
  let shown: Highlight | undefined;
  let observer: MutationObserver | undefined;

  function textElement(key: string): HTMLElement | null {
    const selector = `[data-text-key=${quoted(key)}]`;
    return (
      options.container.value?.querySelector<HTMLElement>(selector) ??
      // On a phone the steps of a work block open in a drawer over the page.
      document.querySelector<HTMLElement>(
        `[data-slot="drawer-content"] ${selector}`,
      )
    );
  }

  /** Finds the passage again once its text was rendered anew. */
  function mark(): void {
    if (!target) return;
    if (range?.startContainer.isConnected && !range.collapsed) return;
    const root = textElement(target.match.textKey);
    range = root ? locateMatch(root, target.query, target.match) : undefined;
    if (root) {
      observer?.disconnect();
      if (typeof MutationObserver !== "undefined") {
        observer = new MutationObserver(mark);
        observer.observe(root, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }
    }
    if (!supportsHighlights()) return;
    unmark();
    if (!range) return;
    shown = new Highlight(range);
    shown.priority = 1;
    CSS.highlights.set(HIGHLIGHT, shown);
  }

  function unmark(): void {
    if (shown && CSS.highlights.get(HIGHLIGHT) === shown)
      CSS.highlights.delete(HIGHLIGHT);
    shown = undefined;
  }

  /** Returns whether the view had to move. */
  function place(): boolean {
    mark();
    const container = options.container.value;
    const viewport = container?.querySelector<HTMLElement>(
      '[data-slot="message-scroller-viewport"]',
    );
    if (!viewport || !target) return false;
    if (range) revealInside(range, viewport);
    const text = textElement(target.match.textKey);
    // Text in a drawer: the conversation goes to the message it belongs to.
    const passage =
      (viewport.contains(text) ? (range ?? text) : undefined) ??
      viewport.querySelector(
        `[data-message-id=${quoted(target.match.messageId)}]`,
      );
    if (!passage) return false;
    const offset =
      passage.getBoundingClientRect().top -
      viewport.getBoundingClientRect().top -
      viewport.clientHeight * VIEW_POSITION;
    if (Math.abs(offset) <= 1) return false;
    const before = viewport.scrollTop;
    viewport.scrollTop += offset;
    // At either end of the conversation it cannot move any further.
    return viewport.scrollTop !== before;
  }

  async function jump(match: ConversationMatch, query: string): Promise<void> {
    const current = ++request;
    options.onNavigating(true);
    try {
      await options.ensureMessageLoaded(match.messageId);
      if (current !== request) return;
      options.revealed.value = { key: match.textKey };
      // The message renders, and then what its text was folded in.
      await nextTick();
      await nextTick();
      if (current !== request) return;
      target = { match, query };
      range = undefined;
      // As if the reader had scrolled there: nothing else moves the view.
      scroller?.userScrollIntent();
      const revision = scroller?.userScrollRevision.value;
      const start = performance.now();
      let still = 0;
      do {
        still = place() ? 0 : still + 1;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      } while (
        current === request &&
        revision === scroller?.userScrollRevision.value &&
        performance.now() - start <
          (still < STILL_FRAMES ? MAX_SETTLE_MS : SETTLE_MS)
      );
    } catch {
      // Loading the message failed, which says so itself.
    } finally {
      if (current === request) options.onNavigating(false);
    }
  }

  function clear(): void {
    request += 1;
    target = undefined;
    range = undefined;
    options.revealed.value = undefined;
    observer?.disconnect();
    observer = undefined;
    unmark();
    options.onNavigating(false);
  }
  onScopeDispose(clear);

  return { jump, clear };
}
