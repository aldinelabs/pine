import { describe, expect, it } from "vitest";
import {
  layoutTableImage,
  tableImageScale,
  TableImageTooLargeError,
} from "../tableImage";

// Every character is 8px wide, bold or not.
const measure = (text: string) => text.length * 8;

describe("layoutTableImage", () => {
  it("sizes columns to their longest line and stacks the rows", () => {
    const layout = layoutTableImage(
      { header: ["Name", "Note"], rows: [["Pine", "a\nb"]] },
      measure,
    );
    // 24px minimum text width, 16px padding on each side, 24px margin.
    expect(layout.columns).toEqual([
      { x: 24, width: 64 },
      { x: 88, width: 64 },
    ]);
    expect(layout.rows.map((row) => [row.y, row.height])).toEqual([
      [24, 40],
      [64, 60],
    ]);
    expect(layout.rows[1]?.cells).toEqual([["Pine"], ["a", "b"]]);
    expect(layout).toMatchObject({ width: 176, height: 148 });
  });

  it("wraps long text at spaces within the widest column", () => {
    const long = "word ".repeat(30).trim();
    const layout = layoutTableImage(
      { header: ["Text"], rows: [[long]] },
      measure,
    );
    expect(layout.columns[0]?.width).toBe(360 + 32);
    const lines = layout.rows[1]?.cells[0] ?? [];
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((line) => measure(line) <= 360)).toBe(true);
    expect(lines.join(" ")).toBe(long);
  });
});

describe("tableImageScale", () => {
  it("draws at 2× when the canvas allows it", () => {
    expect(tableImageScale(800, 4000)).toBe(2);
  });

  it("shrinks a tall image to fit the canvas limits", () => {
    expect(tableImageScale(800, 32_000)).toBe(1);
  });

  it("refuses a table too tall to read", () => {
    expect(() => tableImageScale(800, 200_000)).toThrow(
      TableImageTooLargeError,
    );
  });
});
