import type {
  WebClient,
  WebFetchOptions,
  WebPage,
  WebSearchOptions,
} from "./webClient";
import {
  optionalString,
  pageErrors,
  records,
  requestWebJson,
  strings,
} from "./webHttp";
import { checkedFetchOptions, checkedSearchOptions } from "./webOptions";

const PARALLEL_BASE_URL = "https://api.parallel.ai";
/** Search excerpts beyond what a tool result can show would only be cut. */
const MAX_SEARCH_CHARACTERS = 24_000;
/** Stands between passages that do not follow each other on the page. */
const PASSAGE_SEPARATOR = "\n\n[…]\n\n";

/**
 * Where Parallel's API is reached and what authorizes a request. A gateway
 * that forwards the same API needs only another connection.
 */
export interface ParallelConnection {
  /** Who answers, for error messages; Parallel itself when left out. */
  service?: string;
  baseUrl: string;
  headers: Readonly<Record<string, string>>;
}

/** Parallel itself, with the user's own key. */
export function directParallelConnection(apiKey: string): ParallelConnection {
  return { baseUrl: PARALLEL_BASE_URL, headers: { "x-api-key": apiKey } };
}

/** The request body of `/v1/search`; undefined fields are left out as JSON. */
function searchBody(input: WebSearchOptions) {
  const options = checkedSearchOptions(input);
  return {
    objective: options.objective,
    search_queries: options.search_queries,
    // Parallel's recommendation for agents; leaving it out means the slower
    // mode at five times the price.
    mode: "fast",
    max_chars_total: MAX_SEARCH_CHARACTERS,
    advanced_settings: {
      source_policy: {
        include_domains: options.include_domains,
        exclude_domains: options.exclude_domains,
        after_date: options.after_date,
      },
      location: options.location,
      max_results: options.max_results,
    },
  };
}

/** The request body of `/v1/extract`. */
function extractBody(input: WebFetchOptions) {
  const options = checkedFetchOptions(input);
  return {
    urls: options.urls,
    advanced_settings: {
      full_content: true,
      links: options.links,
      fetch_policy:
        options.max_age_seconds === undefined
          ? undefined
          : { max_age_seconds: options.max_age_seconds },
    },
  };
}

function page(result: Record<string, unknown>, text: string): WebPage {
  return {
    url: optionalString(result.url) ?? "",
    title: optionalString(result.title),
    publish_date: optionalString(result.publish_date),
    text,
    links: strings(result.links),
  };
}

function warnings(response: Record<string, unknown>): string[] | undefined {
  const messages = records(response.warnings).flatMap(
    (warning) => optionalString(warning.message) ?? [],
  );
  return messages.length ? messages : undefined;
}

export function createParallelClient(
  connection: ParallelConnection,
  fetcher: typeof fetch = fetch,
): WebClient {
  const post = (path: string, body: unknown, signal?: AbortSignal) =>
    requestWebJson({
      service: connection.service ?? "Parallel",
      url: `${connection.baseUrl}${path}`,
      headers: connection.headers,
      body,
      fetcher,
      signal,
    });
  return {
    provider: "parallel",
    search: async (options, signal) => {
      const response = await post("/v1/search", searchBody(options), signal);
      return {
        results: records(response.results).map((result) =>
          page(
            result,
            (strings(result.excerpts) ?? []).join(PASSAGE_SEPARATOR),
          ),
        ),
        warnings: warnings(response),
      };
    },
    fetch: async (options, signal) => {
      const response = await post("/v1/extract", extractBody(options), signal);
      // Extract always adds excerpts, and may warn that they repeat the full
      // content. Pine uses neither.
      return {
        results: records(response.results).map((result) =>
          page(result, optionalString(result.full_content) ?? ""),
        ),
        errors: pageErrors(response.errors, "error_type", "http_status_code"),
      };
    },
  };
}
