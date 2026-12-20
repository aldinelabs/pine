import type { TableData } from "@/lib/tableExport";

/** How many body rows a table shows before the rest scroll inside it. */
export const VISIBLE_ROW_COUNT = 10;

export interface TableSort {
  column: number;
  direction: "asc" | "desc";
}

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
  align?: "left" | "right" | "center";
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
    align: table.header.cells.map((cell) => cell.align),
    rows: table.rows.map((row) => row.cells.map(markdownCellText)),
  };
}

/**
 * The rows that contain `query` (case-insensitive, in any cell), in the
 * order `sort` gives. Numbers compare by value; ties keep the table's order.
 */
export function sortedRowIndexes(
  table: TableData,
  query: string,
  sort: TableSort | undefined,
  locale: string,
): number[] {
  const needle = query.trim().toLocaleLowerCase(locale);
  const indexes = table.rows
    .map((_, index) => index)
    .filter(
      (index) =>
        !needle ||
        table.rows[index]?.some((cell) =>
          cell.toLocaleLowerCase(locale).includes(needle),
        ),
    );
  if (!sort) return indexes;
  const collator = new Intl.Collator(locale, {
    numeric: true,
    sensitivity: "base",
  });
  const direction = sort.direction === "asc" ? 1 : -1;
  return indexes.sort(
    (left, right) =>
      direction *
        collator.compare(
          table.rows[left]?.[sort.column] ?? "",
          table.rows[right]?.[sort.column] ?? "",
        ) || left - right,
  );
}
