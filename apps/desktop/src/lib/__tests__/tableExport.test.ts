import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { tableToCsv, tableToXlsx } from "../tableExport";

describe("tableToCsv", () => {
  it("writes UTF-8 CSV that Excel opens with the right encoding", () => {
    const csv = tableToCsv({
      header: ["名称", "Note"],
      rows: [
        ["a, b", 'say "hi"'],
        ["line\nbreak", ""],
      ],
    });
    expect(csv).toBe(
      '\uFEFF名称,Note\r\n"a, b","say ""hi"""\r\n"line\nbreak",\r\n',
    );
  });

  it("keeps formula-like text from running as a formula", () => {
    const csv = tableToCsv({
      header: ["Value"],
      rows: [["=SUM(A1)"], ["+1 more"], ["@user"], ["-12.5"], ["-x"]],
    });
    expect(csv.split("\r\n").slice(1, 6)).toEqual([
      "'=SUM(A1)",
      "'+1 more",
      "'@user",
      "-12.5",
      "'-x",
    ]);
  });

  it("pads short rows to the header's width", () => {
    expect(tableToCsv({ header: ["A", "B"], rows: [["1"]] })).toBe(
      "\uFEFFA,B\r\n1,\r\n",
    );
  });
});

describe("tableToXlsx", () => {
  it("writes a workbook with a frozen header and typed cells", async () => {
    const header = Array.from({ length: 28 }, (_, index) => `C${index + 1}`);
    const data = await tableToXlsx({
      header,
      rows: [["42", "007", "<a & b>", "", "1.5"]],
    });
    const zip = await JSZip.loadAsync(data);
    expect(Object.keys(zip.files)).toEqual(
      expect.arrayContaining([
        "[Content_Types].xml",
        "_rels/.rels",
        "xl/workbook.xml",
        "xl/_rels/workbook.xml.rels",
        "xl/styles.xml",
        "xl/worksheets/sheet1.xml",
      ]),
    );
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<c r="AB1" s="1" t="inlineStr">');
    expect(sheet).toContain('<c r="A2"><v>42</v></c>');
    // A leading zero is an identifier, not a number.
    expect(sheet).toContain(
      '<c r="B2" t="inlineStr"><is><t xml:space="preserve">007</t></is></c>',
    );
    expect(sheet).toContain("&lt;a &amp; b&gt;");
    expect(sheet).not.toContain('r="D2"');
    expect(sheet).toContain('<c r="E2"><v>1.5</v></c>');
  });
});
