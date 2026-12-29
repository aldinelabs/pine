import { afterEach, describe, expect, it, vi } from "vitest";
import { textInArea } from "../areaText";

/** Lays text nodes out on a grid: 10 px a character, by their data-x/data-y. */
function layOut(html: string): HTMLElement {
  document.body.innerHTML = `<div id="page">${html}</div>`;
  vi.spyOn(Range.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Range) {
      const place = this.startContainer.parentElement!.dataset;
      const start =
        this.startContainer.nodeType === Node.TEXT_NODE ? this.startOffset : 0;
      const end =
        this.endContainer.nodeType === Node.TEXT_NODE ? this.endOffset : 0;
      return new DOMRect(
        Number(place.x) + start * 10,
        Number(place.y),
        (end - start) * 10,
        10,
      );
    },
  );
  return document.getElementById("page")!;
}
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

const PAGE =
  '<span data-x="0" data-y="0">Title</span>' +
  '<span data-x="0" data-y="20">left words</span>' +
  '<span data-x="120" data-y="20">right</span>' +
  '<span data-x="0" data-y="40">last line</span>' +
  '<i class="helper" data-x="0" data-y="40">skip</i>';

describe("textInArea", () => {
  it("reads whole lines, with spaces between columns and breaks between lines", () => {
    const root = layOut(PAGE);
    expect(
      textInArea({ root, excluded: ".helper" }, new DOMRect(0, 15, 200, 50)),
    ).toBe("left words right\nlast line");
  });

  it("cuts a line to the characters inside the area", () => {
    const root = layOut(PAGE);
    expect(textInArea({ root }, new DOMRect(48, 18, 90, 14))).toBe("words ri");
  });

  it("is empty where there is no text", () => {
    const root = layOut(PAGE);
    expect(textInArea({ root }, new DOMRect(300, 300, 50, 50))).toBe("");
  });
});
