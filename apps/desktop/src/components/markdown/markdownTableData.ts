import type { TableData } from "@/lib/tableExport";

/** A table with more body rows than this shows only its first rows. */
export const COLLAPSE_ROW_THRESHOLD = 15;
/** How many body rows a collapsed table shows. */
export const COLLAPSED_ROW_COUNT = 10;

/** The parts of a parsed inline Markdown node that carry visible text. */
interface InlineNode {
  type?: unknown;
  content?: unknown;
  code?: unknown;
  alt?: unknown;
  raw?: unknown;
  children?: unknown;
}

interface CellLike {
  children?: unknown;
}

interface TableLike {
  header: { cells: CellLike[] };
  rows: { cells: CellLike[] }[];
}

function inlineText(node: InlineNode): string {
  switch (node.type) {
    case "text":
    case "math_inline":
    case "emoji":
      return typeof node.content === "string" ? node.content : "";
    case "inline_code":
      return typeof node.code === "string" ? node.code : "";
    case "image":
      return typeof node.alt === "string" ? node.alt : "";
    case "hardbreak":
      return "\n";
  }
  if (Array.isArray(node.children)) return nodesText(node.children);
  return typeof node.raw === "string" ? node.raw : "";
}

function nodesText(nodes: unknown[]): string {
  return nodes
    .map((node) =>
      node && typeof node === "object" ? inlineText(node as InlineNode) : "",
    )
    .join("");
}

/** What a cell reads as without its Markdown formatting. */
export function markdownCellText(cell: CellLike): string {
  return Array.isArray(cell.children) ? nodesText(cell.children).trim() : "";
}

/** A parsed Markdown table as plain text, for search and export. */
export function markdownTableData(table: TableLike): TableData {
  return {
    header: table.header.cells.map(markdownCellText),
    rows: table.rows.map((row) => row.cells.map(markdownCellText)),
  };
}
