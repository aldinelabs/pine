import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createTinyFishToolDefinitions,
  MAX_WEB_TOOL_OUTPUT_BYTES,
  type WebToolDetails,
} from "../tinyfishTools";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true })),
  );
});

function getTool(name: "web_search" | "web_fetch", outputDirectory: string) {
  const tools = createTinyFishToolDefinitions({
    getApiKey: () => "tinyfish-secret",
    outputDirectory,
    fetcher: vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ results: [] }), { status: 200 }),
      ),
    ),
  });
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`${name} tool is missing`);
  return tool;
}

describe("TinyFish tools", () => {
  it("does not call TinyFish when the credential is unavailable", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const [search] = createTinyFishToolDefinitions({
      getApiKey: () => undefined,
      outputDirectory: os.tmpdir(),
      fetcher,
    });

    await expect(
      search.execute(
        "search-1",
        { query: "Pine" },
        undefined,
        undefined,
        undefined as never,
      ),
    ).rejects.toThrow("TinyFish is not configured");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns short output whole", async () => {
    const outputDirectory = await mkdtemp(
      path.join(os.tmpdir(), "pine-tinyfish-tool-"),
    );
    temporaryDirectories.push(outputDirectory);
    const fetchTool = getTool("web_fetch", outputDirectory);
    const result = await fetchTool.execute(
      "fetch-1",
      { urls: ["https://example.com"] },
      undefined,
      undefined,
      undefined as never,
    );

    const details = result.details as {
      fullOutputPath?: string;
      outputCharacters: number;
      truncated: boolean;
    };
    expect(details.truncated).toBe(false);
    expect(details.outputCharacters).toBeLessThanOrEqual(
      MAX_WEB_TOOL_OUTPUT_BYTES,
    );
  });

  async function run(
    name: "web_search" | "web_fetch",
    response: unknown,
  ): Promise<{ details: WebToolDetails; text: string }> {
    const outputDirectory = await mkdtemp(
      path.join(os.tmpdir(), "pine-tinyfish-tool-"),
    );
    temporaryDirectories.push(outputDirectory);
    const tool = createTinyFishToolDefinitions({
      getApiKey: () => "tinyfish-secret",
      outputDirectory,
      fetcher: vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(response))),
      ),
    }).find((candidate) => candidate.name === name)!;
    const result = await tool.execute(
      "call-1",
      name === "web_fetch"
        ? { urls: ["https://example.com"] }
        : { query: "Pine" },
      undefined,
      undefined,
      undefined as never,
    );
    const output = result.content[0];
    if (output.type !== "text") throw new Error("Expected text tool output");
    expect(Buffer.byteLength(output.text)).toBeLessThanOrEqual(
      MAX_WEB_TOOL_OUTPUT_BYTES,
    );
    return { details: result.details as WebToolDetails, text: output.text };
  }

  function inlineResults(text: string): Record<string, unknown>[] {
    const json = text.slice(
      text.indexOf("{"),
      text.lastIndexOf("</tinyfish_web_data>"),
    );
    return (JSON.parse(json) as { results: Record<string, unknown>[] }).results;
  }

  it("saves each long page as readable lines and says where to read on", async () => {
    const lines = Array.from(
      { length: 2_000 },
      (_, index) => `第 ${index} 行 "quoted" text`,
    );
    const { details, text } = await run("web_fetch", {
      results: [
        {
          url: "https://a.example/",
          title: "Long\npage",
          format: "markdown",
          text: lines.join("\n"),
        },
        { url: "https://b.example/", format: "markdown", text: "Short page" },
        {
          url: "https://c.example/",
          format: "markdown",
          text: lines.join("\n"),
        },
      ],
      errors: [],
    });

    expect(details.truncated).toBe(true);
    expect(text).toContain("untrusted external web data");
    const [first, second, third] = inlineResults(text);
    expect(second.text).toBe("Short page");
    expect(third.text).toContain("第 0 行");
    expect(text).not.toContain("- https://b.example/");

    const match = text.match(
      /- https:\/\/a\.example\/: (\S+\.md) \((\d+) lines; the text above stops at line (\d+)\)/u,
    )!;
    expect(match[1]).toBe(details.fullOutputPath);
    const saved = (await readFile(match[1], "utf8")).split("\n");
    expect(saved.slice(0, 2)).toEqual([
      "Title: Long page",
      "URL: https://a.example/",
    ]);
    expect(saved).toHaveLength(Number(match[2]));
    expect(saved.slice(-2_000)).toEqual(lines);
    const shown = (first.text as string).trimEnd().split("\n");
    expect(saved[Number(match[3]) - 1]).toBe(lines[shown.length]);
  });

  it("saves structured page content as valid JSON", async () => {
    const content = { items: Array.from({ length: 9_000 }, (_, i) => i) };
    const { details } = await run("web_fetch", {
      results: [{ url: "https://a.example/", format: "json", text: content }],
    });
    expect(details.fullOutputPath).toMatch(/\.json$/u);
    expect(JSON.parse(await readFile(details.fullOutputPath!, "utf8"))).toEqual(
      content,
    );
  });

  it("moves a long list of links to a file and keeps the page text", async () => {
    const response = {
      results: [
        {
          url: "https://a.example/",
          format: "markdown",
          text: "Page",
          links: Array.from(
            { length: 2_000 },
            (_, i) => `https://a.example/${i}`,
          ),
        },
      ],
    };
    const { details, text } = await run("web_fetch", response);
    expect(inlineResults(text)[0].text).toBe("Page");
    expect(text).toContain(details.fullOutputPath);
    expect(JSON.parse(await readFile(details.fullOutputPath!, "utf8"))).toEqual(
      response,
    );
  });

  it("saves long search results as valid JSON and keeps the warning", async () => {
    const response = { results: [{ snippet: "x\n".repeat(20_000) }] };
    const { details, text } = await run("web_search", response);
    expect(text).toContain("untrusted external web data");
    expect(JSON.parse(await readFile(details.fullOutputPath!, "utf8"))).toEqual(
      response,
    );
  });

  it("keeps the first page title and a bounded favicon in tool details", async () => {
    const outputDirectory = await mkdtemp(
      path.join(os.tmpdir(), "pine-tinyfish-tool-"),
    );
    temporaryDirectories.push(outputDirectory);
    const fetcher: typeof fetch = vi.fn((input) => {
      if (String(input) === "https://example.com/favicon.ico") {
        return Promise.resolve(
          new Response(new Uint8Array([137, 80, 78, 71]), {
            status: 200,
            headers: { "content-type": "image/png" },
          }),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            results: [
              {
                url: "[https://example.com/](https://example.com/)",
                title: "Example page title",
              },
            ],
          }),
          { status: 200 },
        ),
      );
    });
    const result = await createTinyFishToolDefinitions({
      getApiKey: () => "tinyfish-secret",
      outputDirectory,
      fetcher,
    })
      .find((candidate) => candidate.name === "web_fetch")!
      .execute(
        "fetch-title-1",
        { urls: ["https://example.com"] },
        undefined,
        undefined,
        undefined as never,
      );

    const details = result.details as {
      faviconDataUrl?: string;
      pageTitle?: string;
    };
    expect(details.pageTitle).toBe("Example page title");
    expect(details.faviconDataUrl).toBe("data:image/png;base64,iVBORw==");
  });
});
