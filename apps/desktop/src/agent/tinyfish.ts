import type { WebClient, WebPage, WebSearchOptions } from "./webClient";
import {
  optionalString,
  pageErrors,
  records,
  requestWebJson,
  strings,
} from "./webHttp";
import { checkedFetchOptions, checkedSearchOptions } from "./webOptions";

const SEARCH_ENDPOINT = "https://api.search.tinyfish.ai";
const FETCH_ENDPOINT = "https://api.fetch.tinyfish.ai";
const MAX_PURPOSE_CHARACTERS = 2_000;
const DEFAULT_MAX_RESULTS = 10;

function searchUrl(query: string, options: WebSearchOptions): string {
  const params = new URLSearchParams({
    query,
    purpose: options.objective.slice(0, MAX_PURPOSE_CHARACTERS),
  });
  const filters = {
    location: options.location?.toUpperCase(),
    include_domains: options.include_domains?.join(","),
    exclude_domains: options.exclude_domains?.join(","),
    after_date: options.after_date,
  };
  for (const [name, value] of Object.entries(filters))
    if (value) params.set(name, value);
  return `${SEARCH_ENDPOINT}?${params.toString()}`;
}

/** The lists taken in turns, so each query's best pages come first. */
function mergePages(lists: WebPage[][], limit: number): WebPage[] {
  const pages = new Map<string, WebPage>();
  const longest = Math.max(...lists.map((list) => list.length));
  for (let rank = 0; rank < longest; rank += 1)
    for (const list of lists) {
      const page = list[rank];
      if (page && !pages.has(page.url)) pages.set(page.url, page);
    }
  return [...pages.values()].slice(0, limit);
}

export function createTinyFishClient(
  apiKey: string,
  fetcher: typeof fetch = fetch,
): WebClient {
  const request = {
    service: "TinyFish",
    headers: { "X-API-Key": apiKey },
    fetcher,
  };
  return {
    provider: "tinyfish",
    // TinyFish takes one query per request.
    search: async (input, signal) => {
      const options = checkedSearchOptions(input);
      const lists = await Promise.all(
        [...new Set(options.search_queries)].map(async (query) => {
          const response = await requestWebJson({
            ...request,
            url: searchUrl(query, options),
            signal,
          });
          return records(response.results).map((result) => ({
            url: optionalString(result.url) ?? "",
            title: optionalString(result.title),
            publish_date: optionalString(result.date),
            text: optionalString(result.snippet) ?? "",
          }));
        }),
      );
      return {
        results: mergePages(lists, options.max_results ?? DEFAULT_MAX_RESULTS),
      };
    },
    fetch: async (input, signal) => {
      const options = checkedFetchOptions(input);
      const response = await requestWebJson({
        ...request,
        url: FETCH_ENDPOINT,
        body: {
          urls: options.urls,
          purpose: options.purpose,
          format: "markdown",
          links: options.links,
          ttl: options.max_age_seconds,
        },
        signal,
      });
      return {
        results: records(response.results).map((result) => ({
          url: optionalString(result.url) ?? "",
          title: optionalString(result.title),
          publish_date: optionalString(result.published_date),
          text: optionalString(result.text) ?? "",
          links: strings(result.links),
        })),
        errors: pageErrors(response.errors, "error", "status"),
      };
    },
  };
}
