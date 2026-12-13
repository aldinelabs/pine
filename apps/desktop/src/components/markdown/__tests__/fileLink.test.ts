import { describe, expect, it } from "vitest";
import { markdownFileLinkPath, mayBeWebHost } from "../fileLink";

describe("markdownFileLinkPath", () => {
  it("reads a relative path with encoded spaces as a file", () => {
    expect(
      markdownFileLinkPath(
        "cct208/Final%20Exam/CCT208%20Weeks%206%20and%208.zip",
      ),
    ).toBe("cct208/Final Exam/CCT208 Weeks 6 and 8.zip");
  });

  it("reads absolute, dotted and Windows paths as files", () => {
    expect(markdownFileLinkPath("/Users/me/a%20b.md")).toBe("/Users/me/a b.md");
    expect(markdownFileLinkPath("./src/app.ts")).toBe("./src/app.ts");
    expect(markdownFileLinkPath("../notes.md")).toBe("../notes.md");
    expect(markdownFileLinkPath("C:\\work\\a.txt")).toBe("C:\\work\\a.txt");
    expect(markdownFileLinkPath("README.md")).toBe("README.md");
  });

  it("drops line suffixes and anchors", () => {
    expect(markdownFileLinkPath("src/app.ts:42")).toBe("src/app.ts");
    expect(markdownFileLinkPath("src/app.ts:42:7")).toBe("src/app.ts");
    expect(markdownFileLinkPath("src/app.ts#L42")).toBe("src/app.ts");
  });

  it("reads file URLs", () => {
    expect(markdownFileLinkPath("file:///Users/me/a%20b.md")).toBe(
      "/Users/me/a b.md",
    );
    expect(markdownFileLinkPath("file:///C:/work/a.txt")).toBe("C:/work/a.txt");
    expect(markdownFileLinkPath("file://server/share/a.txt")).toBeUndefined();
  });

  it("leaves web links, anchors and other schemes alone", () => {
    expect(markdownFileLinkPath("https://example.com/a")).toBeUndefined();
    expect(markdownFileLinkPath("//example.com/a")).toBeUndefined();
    expect(markdownFileLinkPath("example.com/docs")).toBeUndefined();
    expect(markdownFileLinkPath("www.example.com")).toBeUndefined();
    expect(markdownFileLinkPath("mailto:a@example.com")).toBeUndefined();
    expect(markdownFileLinkPath("#section")).toBeUndefined();
    expect(markdownFileLinkPath("")).toBeUndefined();
  });
});

describe("mayBeWebHost", () => {
  it("accepts only a bare host name", () => {
    expect(mayBeWebHost("example.com")).toBe(true);
    expect(mayBeWebHost("cct208/a.zip")).toBe(false);
    expect(mayBeWebHost("notes")).toBe(false);
  });
});
