import { computed, nextTick, onScopeDispose, shallowRef } from "vue";

/** Space left above a heading that is scrolled to. */
const LEAD = 24;

/**
 * How far to scroll for each heading to become the current one. Headings too
 * near the end to reach the top share out what scrolling is left, so each
 * still gets its turn.
 */
export function outlineStops(tops: number[], scrollable: number): number[] {
  const reachable = tops.filter((top) => top - LEAD <= scrollable).length;
  const last = reachable > 0 ? Math.max(0, tops[reachable - 1] - LEAD) : 0;
  return tops.map((top, index) =>
    index < reachable
      ? Math.max(0, top - LEAD)
      : last +
        ((scrollable - last) * (index - reachable + 1)) /
          (tops.length - reachable),
  );
}

/**
 * Follows which heading of an outline is being read as its page scrolls, and
 * scrolls to one that is picked.
 */
export function useOutlineSpy(options: {
  headings: () => readonly string[];
  viewport: () => HTMLElement | undefined;
  find: (heading: string) => HTMLElement | undefined;
}) {
  const read = shallowRef<string>();
  /** Stays current until the user scrolls, wherever the page could go. */
  const picked = shallowRef<string>();
  const current = computed(() => {
    const headings = options.headings();
    return [picked.value, read.value, headings[0]].find(
      (heading) => heading !== undefined && headings.includes(heading),
    );
  });

  function measure() {
    const viewport = options.viewport();
    if (!viewport) return undefined;
    const origin = viewport.getBoundingClientRect().top - viewport.scrollTop;
    return {
      viewport,
      scrollable: viewport.scrollHeight - viewport.clientHeight,
      found: options.headings().flatMap((heading) => {
        const element = options.find(heading);
        return element
          ? [{ heading, top: element.getBoundingClientRect().top - origin }]
          : [];
      }),
    };
  }

  function update(): void {
    if (picked.value !== undefined) {
      if (options.headings().includes(picked.value)) return;
      release();
    }
    const page = measure();
    if (!page || page.found.length === 0) return;
    // A page that does not scroll is read from its top.
    const passed =
      page.scrollable > 0
        ? outlineStops(
            page.found.map(({ top }) => top),
            page.scrollable,
          ).filter((stop) => stop <= page.viewport.scrollTop + 1).length
        : 1;
    read.value = page.found[Math.max(0, passed - 1)].heading;
  }

  /** Watches a page that is still loading push the picked heading away. */
  let growth: ResizeObserver | undefined;

  /** The user takes over scrolling, from the heading that was picked. */
  function release(): void {
    if (picked.value !== undefined) read.value = picked.value;
    picked.value = undefined;
    growth?.disconnect();
    growth = undefined;
  }
  onScopeDispose(release);

  function reset(): void {
    release();
    read.value = undefined;
  }

  /** Where a heading is on the page, whatever is scrolled. */
  function topOf(heading: string): number | undefined {
    const viewport = options.viewport();
    const element = options.find(heading);
    if (!viewport || !element) return undefined;
    return (
      element.getBoundingClientRect().top -
      viewport.getBoundingClientRect().top +
      viewport.scrollTop
    );
  }

  function scrollToHeading(heading: string, glides: boolean): boolean {
    const top = topOf(heading);
    if (top === undefined) return false;
    options.viewport()?.scrollTo?.({
      top: Math.max(0, top - LEAD),
      behavior: glides ? "smooth" : "instant",
    });
    return true;
  }

  function holdInPlace(heading: string): void {
    const content = options.viewport()?.firstElementChild;
    if (!content || typeof ResizeObserver === "undefined") return;
    let top = topOf(heading);
    growth = new ResizeObserver(() => {
      // What grows below the heading, or a glide on its way, needs nothing.
      const next = topOf(heading);
      if (next === undefined || next === top) return;
      top = next;
      scrollToHeading(heading, false);
    });
    growth.observe(content);
  }

  async function pick(heading: string, glides: boolean): Promise<void> {
    release();
    picked.value = heading;
    // A page that has just opened may still be loading.
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await nextTick();
      if (picked.value !== heading) return;
      if (scrollToHeading(heading, glides)) {
        holdInPlace(heading);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  /** Keeps a heading current without scrolling to it. */
  function mark(heading: string): void {
    release();
    picked.value = heading;
  }

  return {
    current,
    mark,
    pick,
    reset,
    update,
    release,
  };
}
