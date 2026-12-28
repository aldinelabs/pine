/** The frame Pine fills, on the Remote Control page and the cloud page. */
export function createPineFrame(src: string): HTMLIFrameElement {
  const frame = document.createElement("iframe");
  frame.id = "pine";
  frame.src = src;
  frame.title = "Pine";
  frame.allow = "clipboard-read; clipboard-write; fullscreen";
  return frame;
}

/**
 * Answers the embedded Pine: its "Switch computer" button leaves it, and
 * shows only when there is a list to go back to, so Pine asks how long the
 * list is. `frame` is the Pine shown now, since a page may replace it.
 */
export function answerPine(options: {
  frame: () => HTMLIFrameElement | undefined;
  count: () => number | Promise<number>;
  onSwitch: () => void;
  /** Anything else Pine's frame says. */
  onMessage?: (data: unknown) => void;
}): void {
  window.addEventListener("message", (event) => {
    const pine = options.frame()?.contentWindow;
    if (event.origin !== location.origin || !pine || event.source !== pine)
      return;
    if (event.data?.type === "pine-switch-computer") options.onSwitch();
    else if (event.data?.type === "pine-computers-request")
      void Promise.resolve(options.count()).then((count) =>
        pine.postMessage({ type: "pine-computers", count }, location.origin),
      );
    else options.onMessage?.(event.data);
  });
}
