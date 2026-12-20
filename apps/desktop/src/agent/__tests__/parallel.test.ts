// @vitest-environment node
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createParallelClient, directParallelConnection } from "../parallel";

interface ReceivedRequest {
  body: unknown;
  headers: IncomingHttpHeaders;
  method?: string;
  url?: string;
}

describe("Parallel client", () => {
  let server: Server;
  let requests: ReceivedRequest[];
  let answer: { status: number; body: string; headers?: object };

  beforeEach(async () => {
    requests = [];
    answer = { status: 200, body: JSON.stringify({ results: [] }) };
    server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        requests.push({
          body: JSON.parse(Buffer.concat(chunks).toString("utf8")),
          headers: request.headers,
          method: request.method,
          url: request.url,
        });
        response.writeHead(answer.status, { ...answer.headers });
        response.end(answer.body);
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  function client() {
    const { port } = server.address() as AddressInfo;
    return createParallelClient({
      ...directParallelConnection("parallel-secret"),
      baseUrl: `http://127.0.0.1:${port}`,
    });
  }

  const search = { objective: "Find Pine", search_queries: ["Pine agent"] };

  it("sends a search to Parallel's own address with the user's key", () => {
    expect(directParallelConnection("parallel-secret")).toEqual({
      baseUrl: "https://api.parallel.ai",
      headers: { "x-api-key": "parallel-secret" },
    });
  });

  it("maps search options and returns the passages of each page", async () => {
    answer.body = JSON.stringify({
      search_id: "search_1",
      session_id: "session_1",
      results: [
        {
          url: "https://example.com/",
          title: "Example",
          publish_date: "2026-11-02",
          excerpts: ["First passage", "Second passage"],
        },
        { url: "https://example.org/", title: null, excerpts: [] },
      ],
      warnings: [
        { type: "input_validation_warning", message: "Unknown location" },
      ],
      usage: [{ name: "sku_search", count: 1 }],
    });

    const result = await client().search({
      objective: "  Find the current Pine release  ",
      search_queries: ["Pine desktop agent", "Pine 版本"],
      include_domains: ["docs.example.com"],
      exclude_domains: ["example.net"],
      after_date: "2026-01-31",
      location: "CN",
      max_results: 5,
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: "POST", url: "/v1/search" });
    expect(requests[0].headers["x-api-key"]).toBe("parallel-secret");
    expect(requests[0].body).toEqual({
      objective: "Find the current Pine release",
      search_queries: ["Pine desktop agent", "Pine 版本"],
      mode: "fast",
      max_chars_total: 24_000,
      advanced_settings: {
        source_policy: {
          include_domains: ["docs.example.com"],
          exclude_domains: ["example.net"],
          after_date: "2026-01-31",
        },
        location: "cn",
        max_results: 5,
      },
    });
    expect(JSON.parse(JSON.stringify(result))).toEqual({
      results: [
        {
          url: "https://example.com/",
          title: "Example",
          publish_date: "2026-11-02",
          text: "First passage\n\n[…]\n\nSecond passage",
        },
        { url: "https://example.org/", text: "" },
      ],
      warnings: ["Unknown location"],
    });
  });

  it("fetches whole pages and reports the ones that failed", async () => {
    answer.body = JSON.stringify({
      results: [
        {
          url: "https://example.com/",
          excerpts: ["Part"],
          full_content: "Whole page",
          links: ["https://example.com/a"],
        },
      ],
      errors: [
        {
          url: "https://example.org/",
          error_type: "fetch_error",
          http_status_code: 404,
          content: "<html>Not found</html>",
        },
      ],
    });
    const result = await client().fetch({
      urls: ["https://example.com", "https://example.org"],
      purpose: "Find the price",
      links: true,
      max_age_seconds: 600,
    });

    expect(requests[0]).toMatchObject({ method: "POST", url: "/v1/extract" });
    expect(requests[0].body).toEqual({
      urls: ["https://example.com/", "https://example.org/"],
      advanced_settings: {
        full_content: true,
        links: true,
        fetch_policy: { max_age_seconds: 600 },
      },
    });
    expect(result.results[0]).toMatchObject({
      text: "Whole page",
      links: ["https://example.com/a"],
    });
    expect(result.errors).toEqual([
      {
        url: "https://example.org/",
        error_type: "fetch_error",
        http_status_code: 404,
      },
    ]);
  });

  it.each([
    [401, "API key was not accepted"],
    [402, "no credit left"],
    [429, "Too many requests"],
    [500, "HTTP 500"],
  ])("explains HTTP %i without exposing the key", async (status, message) => {
    answer = { status, body: "{}" };
    const error = await client()
      .search(search)
      .catch((reason: unknown) => reason as Error);
    expect(error).toMatchObject({ name: "WebServiceError", status });
    expect((error as Error).message).toContain(message);
    expect((error as Error).message).not.toContain("parallel-secret");
  });

  it("passes on what Parallel found wrong with a request", async () => {
    answer = {
      status: 422,
      body: JSON.stringify({ type: "error", error: { message: "Bad field" } }),
    };
    await expect(client().search(search)).rejects.toThrow("Bad field");
  });

  it("does not follow a redirect with the key", async () => {
    answer = { status: 307, body: "", headers: { location: "/elsewhere" } };
    await expect(client().search(search)).rejects.toThrow();
    expect(requests).toHaveLength(1);
  });

  it("reports an aborted request", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client().search(search, controller.signal)).rejects.toThrow(
      "aborted",
    );
  });

  it("rejects invalid options before sending anything", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const offline = createParallelClient(
      directParallelConnection("parallel-secret"),
      fetcher,
    );
    await expect(
      offline.search({ ...search, after_date: "2026-02-31" }),
    ).rejects.toThrow("real calendar date");
    await expect(
      offline.search({ ...search, search_queries: [] }),
    ).rejects.toThrow("between 1 and 5");
    await expect(
      offline.fetch({ urls: ["http://localhost/"] }),
    ).rejects.toThrow("private, local, or metadata hosts");
    await expect(
      offline.fetch({ urls: ["https://example.com"], max_age_seconds: 60 }),
    ).rejects.toThrow("max_age_seconds");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
