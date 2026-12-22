/**
 * Frees the WebGL contexts of the canvases in an element that has left the
 * page. Otherwise they hold their graphics memory, and count toward the
 * browser's limit, until they happen to be garbage collected.
 */
export function releaseCanvases(element: Element): void {
  for (const canvas of element.querySelectorAll("canvas")) {
    canvas
      .getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  }
}
