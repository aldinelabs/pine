import { describe, expect, it } from "vitest";
import { validatePublicDomain, validatePublicUrl } from "../webUrls";

describe("web URL checks", () => {
  it("rejects local and credential-bearing URLs", () => {
    expect(() => validatePublicUrl("http://127.0.0.1:8080/health")).toThrow(
      "private, local, or metadata hosts",
    );
    expect(() => validatePublicUrl("http://[::ffff:c0a8:0101]/health")).toThrow(
      "private, local, or metadata hosts",
    );
    expect(() => validatePublicUrl("https://user:pass@example.com")).toThrow(
      "URL credentials are not allowed",
    );
    expect(validatePublicUrl("https://example.com/docs")).toBe(
      "https://example.com/docs",
    );
  });

  it("accepts plain public hostnames as domain filters", () => {
    expect(validatePublicDomain(" Docs.Example.com ")).toBe("docs.example.com");
    expect(() => validatePublicDomain("example.com/docs")).toThrow("path");
    expect(() => validatePublicDomain("printer.local")).toThrow("private");
  });
});
