/**
 * Marks the page of the window Pine starts with, from its preload script, so
 * the splash in index.html keeps its logo still until the window is in. It
 * runs before the page is parsed, and the mark is there for the first paint.
 */
export function markStartupSplash(
  page: Document,
  windowIn: Promise<unknown>,
): void {
  let state = "waiting";
  const mark = () => {
    const root = page.documentElement as HTMLElement | null;
    if (root) root.dataset.startup = state;
    return root !== null;
  };
  if (!mark()) {
    const observer = new MutationObserver(() => {
      if (mark()) observer.disconnect();
    });
    observer.observe(page, { childList: true });
  }
  // In case the page's own root replaced the one that was there first.
  page.addEventListener("DOMContentLoaded", mark, { once: true });
  const arrive = () => {
    state = "in";
    mark();
  };
  void windowIn.then(arrive, arrive);
}
