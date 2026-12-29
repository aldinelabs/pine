import type { AnnotationSurface } from "@/components/project/file-preview/previewRenderer";

interface Piece {
  text: string;
  rect: DOMRect;
}

function centerInside(rect: DOMRect, area: DOMRect): boolean {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  return x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
}

function intersects(rect: DOMRect, area: DOMRect): boolean {
  return (
    rect.left < area.right &&
    rect.right > area.left &&
    rect.top < area.bottom &&
    rect.bottom > area.top
  );
}

function contains(area: DOMRect, rect: DOMRect): boolean {
  return (
    rect.left >= area.left &&
    rect.right <= area.right &&
    rect.top >= area.top &&
    rect.bottom <= area.bottom
  );
}

/** What goes between two pieces, judged by where they are on the page. */
function separator(previous: Piece, next: Piece): string {
  const a = previous.rect;
  const b = next.rect;
  const height = Math.min(a.height, b.height);
  const shared = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (shared < height / 2) return "\n";
  return b.left - a.right > height / 4 ? " " : "";
}

/**
 * The surface's text inside an area, given in the coordinates of the
 * surface's window. A character counts when its middle is in the area.
 */
export function textInArea(surface: AnnotationSurface, area: DOMRect): string {
  const { root, excluded } = surface;
  const document = root.ownerDocument;
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const pieces: Piece[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (excluded && node.parentElement?.closest(excluded)) continue;
    range.selectNodeContents(node);
    const whole = range.getBoundingClientRect();
    if (!whole.width || !whole.height || !intersects(whole, area)) continue;
    if (contains(area, whole)) {
      pieces.push({ text: node.data, rect: whole });
      continue;
    }
    let offset = 0;
    for (const character of node.data) {
      range.setStart(node, offset);
      offset += character.length;
      range.setEnd(node, offset);
      const rect = range.getBoundingClientRect();
      if (rect.width && rect.height && centerInside(rect, area))
        pieces.push({ text: character, rect });
    }
  }
  return pieces
    .map((piece, index) =>
      index ? separator(pieces[index - 1], piece) + piece.text : piece.text,
    )
    .join("")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim();
}
