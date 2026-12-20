import type { TableData } from "./tableExport";

/** How wide a piece of text is, in CSS pixels, in the regular or bold font. */
export type MeasureText = (text: string, bold: boolean) => number;

const FONT_SIZE = 14;
const LINE_HEIGHT = 20;
const CELL_PADDING_X = 16;
const CELL_PADDING_Y = 10;
const MARGIN = 24;
const MIN_TEXT_WIDTH = 24;
const MAX_TEXT_WIDTH = 360;

// Chromium refuses canvases past these limits: a side of 32767 pixels and
// an area of 16384 × 16384.
const MAX_CANVAS_SIDE = 32_000;
const MAX_CANVAS_AREA = 16_384 * 16_384;
/** Below this scale the text would no longer be readable. */
const MIN_SCALE = 0.5;
const PREFERRED_SCALE = 2;

const COLORS = {
  background: "#ffffff",
  header: "#f4f4f5",
  stripe: "#fafafa",
  rule: "#e4e4e7",
  text: "#18181b",
};

/** The table has too many rows for one readable image. */
export class TableImageTooLargeError extends Error {
  constructor() {
    super("The table is too large to export as an image.");
    this.name = "TableImageTooLargeError";
  }
}

export interface TableImageRow {
  y: number;
  height: number;
  /** Each cell's wrapped lines. */
  cells: string[][];
}

export interface TableImageLayout {
  width: number;
  height: number;
  columns: { x: number; width: number }[];
  /** The header first, then the body rows. */
  rows: TableImageRow[];
}

/** Breaks one paragraph into lines no wider than `width`, at spaces if it can. */
function wrapParagraph(
  text: string,
  width: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    const next = line + char;
    if (!line || measure(next) <= width) {
      line = next;
      continue;
    }
    const space = line.lastIndexOf(" ");
    if (space > 0 && char !== " ") {
      lines.push(line.slice(0, space));
      line = line.slice(space + 1) + char;
    } else {
      lines.push(line.trimEnd());
      line = char === " " ? "" : char;
    }
  }
  lines.push(line);
  return lines;
}

function wrap(
  text: string,
  width: number,
  measure: (text: string) => number,
): string[] {
  return text
    .split("\n")
    .flatMap((paragraph) => wrapParagraph(paragraph, width, measure));
}

/**
 * Where everything goes: each column as wide as its longest line up to a
 * limit, longer text wrapped, each row as tall as its tallest cell.
 */
export function layoutTableImage(
  table: TableData,
  measure: MeasureText,
): TableImageLayout {
  const width = Math.max(
    table.header.length,
    ...table.rows.map((row) => row.length),
  );
  const grid = [table.header, ...table.rows].map((row) =>
    Array.from({ length: width }, (_, index) => row[index] ?? ""),
  );
  const textWidths = Array.from({ length: width }, (_, column) =>
    Math.min(
      MAX_TEXT_WIDTH,
      Math.max(
        MIN_TEXT_WIDTH,
        ...grid.flatMap((row, rowIndex) =>
          (row[column] ?? "")
            .split("\n")
            .map((line) => Math.ceil(measure(line, rowIndex === 0))),
        ),
      ),
    ),
  );
  let x = MARGIN;
  const columns = textWidths.map((textWidth) => {
    const column = { x, width: textWidth + CELL_PADDING_X * 2 };
    x += column.width;
    return column;
  });
  let y = MARGIN;
  const rows = grid.map((row, rowIndex) => {
    const cells = row.map((text, column) =>
      wrap(text, textWidths[column] ?? MAX_TEXT_WIDTH, (part) =>
        measure(part, rowIndex === 0),
      ),
    );
    const lineCount = Math.max(1, ...cells.map((lines) => lines.length));
    const height = lineCount * LINE_HEIGHT + CELL_PADDING_Y * 2;
    const laidOut = { y, height, cells };
    y += height;
    return laidOut;
  });
  return { width: x + MARGIN, height: y + MARGIN, columns, rows };
}

/** The largest scale up to 2× that the canvas limits allow. */
export function tableImageScale(width: number, height: number): number {
  const scale = Math.min(
    PREFERRED_SCALE,
    MAX_CANVAS_SIDE / width,
    MAX_CANVAS_SIDE / height,
    Math.sqrt(MAX_CANVAS_AREA / (width * height)),
  );
  if (scale < MIN_SCALE) throw new TableImageTooLargeError();
  return scale;
}

function fontFamily(): string {
  return (
    getComputedStyle(document.body).fontFamily ||
    "system-ui, -apple-system, sans-serif"
  );
}

function font(bold: boolean, family: string): string {
  return `${bold ? 600 : 400} ${FONT_SIZE}px ${family}`;
}

function canvasJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("The canvas could not be encoded as JPEG."));
          return;
        }
        blob
          .arrayBuffer()
          .then((buffer) => resolve(new Uint8Array(buffer)), reject);
      },
      "image/jpeg",
      0.92,
    );
  });
}

/** The table drawn as a JPEG image: a light header, striped rows, rules. */
export async function tableToJpeg(table: TableData): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("A 2D canvas is not available.");
  const family = fontFamily();
  const measure: MeasureText = (text, bold) => {
    context.font = font(bold, family);
    return context.measureText(text).width;
  };
  const layout = layoutTableImage(table, measure);
  const scale = tableImageScale(layout.width, layout.height);
  canvas.width = Math.ceil(layout.width * scale);
  canvas.height = Math.ceil(layout.height * scale);
  context.scale(scale, scale);

  context.fillStyle = COLORS.background;
  context.fillRect(0, 0, layout.width, layout.height);
  const left = MARGIN;
  const right = layout.width - MARGIN;
  context.textBaseline = "middle";
  layout.rows.forEach((row, rowIndex) => {
    const header = rowIndex === 0;
    if (header || rowIndex % 2 === 0) {
      context.fillStyle = header ? COLORS.header : COLORS.stripe;
      context.fillRect(left, row.y, right - left, row.height);
    }
    context.fillStyle = COLORS.rule;
    context.fillRect(left, row.y + row.height - 1, right - left, 1);
    context.font = font(header, family);
    context.fillStyle = COLORS.text;
    row.cells.forEach((lines, column) => {
      const box = layout.columns[column];
      if (!box) return;
      const align = table.align?.[column] ?? "left";
      context.textAlign = align;
      const textX =
        align === "right"
          ? box.x + box.width - CELL_PADDING_X
          : align === "center"
            ? box.x + box.width / 2
            : box.x + CELL_PADDING_X;
      lines.forEach((line, lineIndex) => {
        context.fillText(
          line,
          textX,
          row.y + CELL_PADDING_Y + lineIndex * LINE_HEIGHT + LINE_HEIGHT / 2,
        );
      });
    });
  });
  return canvasJpeg(canvas);
}
