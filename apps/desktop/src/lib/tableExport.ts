import JSZip from "jszip";
import { tableToJpeg } from "./tableImage";

/** A table as plain text: one header row and its body rows. */
export interface TableData {
  header: string[];
  rows: string[][];
  /** Each column's alignment, where the source gives one. */
  align?: ("left" | "right" | "center" | undefined)[];
}

export type TableExportFormat = "csv" | "xlsx" | "jpg";

/** Pads every row to the header's width so the file stays rectangular. */
function rectangular(table: TableData): string[][] {
  const width = Math.max(
    table.header.length,
    ...table.rows.map((row) => row.length),
  );
  return [table.header, ...table.rows].map((row) =>
    Array.from({ length: width }, (_, index) => row[index] ?? ""),
  );
}

const NUMBER = /^-?(?:0|[1-9]\d{0,14})(?:\.\d+)?$/;

/**
 * Spreadsheet apps run a CSV field that starts like a formula. A leading
 * apostrophe keeps such a field text; plain numbers are left as they are.
 */
function csvSafe(value: string): string {
  if (/^[=+\-@\t\r]/.test(value) && !NUMBER.test(value)) return `'${value}`;
  return value;
}

function csvField(value: string): string {
  const safe = csvSafe(value);
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * RFC 4180 CSV with CRLF line ends. The byte order mark lets Excel read the
 * file as UTF-8 instead of the system code page.
 */
export function tableToCsv(table: TableData): string {
  const lines = rectangular(table).map((row) => row.map(csvField).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function columnName(index: number): string {
  let name = "";
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26))
    name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

function xmlText(value: string): string {
  return (
    value
      // XML 1.0 has no way to write these control characters.
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
  );
}

function xlsxCell(value: string, ref: string, header: boolean): string {
  const style = header ? ' s="1"' : "";
  if (!header && NUMBER.test(value))
    return `<c r="${ref}"${style}><v>${value}</v></c>`;
  if (!value) return header ? `<c r="${ref}"${style}/>` : "";
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
}

/** A width in characters that fits most of a column without growing huge. */
function columnWidth(cells: string[]): number {
  const longest = Math.max(
    0,
    ...cells.map((cell) =>
      Math.max(
        0,
        ...cell.split("\n").map((line) =>
          // Wide (CJK) characters take about two character widths.
          [...line].reduce(
            (width, char) => width + (char.charCodeAt(0) > 0x2e7f ? 2 : 1),
            0,
          ),
        ),
      ),
    ),
  );
  return Math.min(60, Math.max(8, longest + 2));
}

function worksheetXml(table: TableData): string {
  const grid = rectangular(table);
  const width = grid[0]?.length ?? 0;
  const columns = Array.from(
    { length: width },
    (_, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${columnWidth(
        grid.map((row) => row[index] ?? ""),
      )}" customWidth="1"/>`,
  ).join("");
  const rows = grid
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row
          .map((value, columnIndex) =>
            xlsxCell(
              value,
              `${columnName(columnIndex)}${rowIndex + 1}`,
              rowIndex === 0,
            ),
          )
          .join("")}</row>`,
    )
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    (columns ? `<cols>${columns}</cols>` : "") +
    `<sheetData>${rows}</sheetData>` +
    "</worksheet>"
  );
}

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
  '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
  '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
  "</Types>";

const ROOT_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
  "</Relationships>";

const WORKBOOK =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets>' +
  "</workbook>";

const WORKBOOK_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  "</Relationships>";

// Style 1 is the bold header row; every other cell keeps the default style.
const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  "</styleSheet>";

/** A one-sheet Excel workbook: bold, frozen header row; numbers as numbers. */
export async function tableToXlsx(table: TableData): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", CONTENT_TYPES);
  zip.file("_rels/.rels", ROOT_RELS);
  zip.file("xl/workbook.xml", WORKBOOK);
  zip.file("xl/_rels/workbook.xml.rels", WORKBOOK_RELS);
  zip.file("xl/styles.xml", STYLES);
  zip.file("xl/worksheets/sheet1.xml", worksheetXml(table));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export interface TableExportFile {
  fileName: string;
  data: Uint8Array;
}

/** The file for one export, named `<baseName>.<format>`. */
export async function exportTable(
  table: TableData,
  format: TableExportFormat,
  baseName: string,
): Promise<TableExportFile> {
  if (format === "csv")
    return {
      fileName: `${baseName}.csv`,
      data: new TextEncoder().encode(tableToCsv(table)),
    };
  if (format === "xlsx")
    return {
      fileName: `${baseName}.xlsx`,
      data: await tableToXlsx(table),
    };
  return { fileName: `${baseName}.jpg`, data: await tableToJpeg(table) };
}
