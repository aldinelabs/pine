import { describe, expect, it, vi } from "vitest";
import { createTinyFishClient } from "../tinyfish";

function answering(answer: (url: URL) => unknown) {
  return vi.fn<typeof fetch>((input) =>
    Promise.resolve(
      new Response(JSON.stringify(answer(new URL(input as string)))),
    ),
  );
}

describe("TinyFish client", () => {
  it("runs one search per query and merges the pages", async () => {
    const pages: Record<string, unknown[]> = {
      "Pine agent": [
        { url: "https://a.example/", title: "A", snippet: "a" },
        { url: "https://b.example/", title: "B", snippet: "b" },
      ],
      "Pine 版本": [
        { url: "https://c.example/", snippet: "c", date: "2026-11-02" },
        { url: "https://a.example/", title: "A", snippet: "again" },
      ],
    };
    const fetcher = answering((url) => ({
      results: pages[url.searchParams.get("query")!],
    }));
    const response = await createTinyFishClient("fish-key", fetcher).search({
      objective: "Find Pine's current release",
      search_queries: ["Pine agent", "Pine 版本"],
      include_domains: ["a.example", "b.example"],
      after_date: "2026-01-31",
      location: "cn",
      max_results: 2,
    });

    expect(response.results.map((page) => page.url)).toEqual([
      "https://a.example/",
      "https://c.example/",
    ]);
    expect(response.results[1]).toMatchObject({
      publish_date: "2026-11-02",
      text: "c",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    const [input, init] = fetcher.mock.calls[0];
    const url = new URL(input as string);
    expect(url.origin).toBe("https://api.search.tinyfish.ai");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      query: "Pine agent",
      purpose: "Find Pine's current release",
      include_domains: "a.example,b.example",
      after_date: "2026-01-31",
      location: "CN",
    });
    expect(new Headers(init?.headers).get("X-API-Key")).toBe("fish-key");
  });

  it("fetches whole pages and reports the ones that failed", async () => {
    const fetcher = answering(() => ({
      results: [
        {
          url: "https://example.com/",
          title: null,
          published_date: "2026-11-02",
          text: "Page",
          links: ["https://example.com/a"],
        },
      ],
      errors: [
        { url: "https://example.org/", error: "page_not_found", status: 404 },
      ],
    }));
    const response = await createTinyFishClient("fish-key", fetcher).fetch({
      urls: ["https://example.com", "https://example.org"],
      purpose: "Find the price",
      links: true,
      max_age_seconds: 600,
    });

    const [input, init] = fetcher.mock.calls[0];
    expect(input).toBe("https://api.fetch.tinyfish.ai");
    expect(JSON.parse(init?.body as string)).toEqual({
      urls: ["https://example.com/", "https://example.org/"],
      purpose: "Find the price",
      format: "markdown",
      links: true,
      ttl: 600,
    });
    expect(response).toEqual({
      results: [
        {
          url: "https://example.com/",
          title: undefined,
          publish_date: "2026-11-02",
          text: "Page",
          links: ["https://example.com/a"],
        },
      ],
      errors: [
        {
          url: "https://example.org/",
          error_type: "page_not_found",
          http_status_code: 404,
        },
      ],
    });
  });
});
