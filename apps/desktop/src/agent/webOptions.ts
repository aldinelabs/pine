import type { WebFetchOptions, WebSearchOptions } from "./webClient";
import {
  invalidWebRequest,
  validatePublicDomain,
  validatePublicUrl,
} from "./webUrls";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

function text(value: string, name: string, maximum: number): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maximum)
    invalidWebRequest(`${name} must be between 1 and ${maximum} characters`);
  return trimmed;
}

function integer(
  value: number | undefined,
  name: string,
  minimum: number,
  maximum: number,
): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum)
    invalidWebRequest(
      `${name} must be an integer from ${minimum} to ${maximum}`,
    );
  return value;
}

function calendarDate(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (!DATE_PATTERN.test(value))
    invalidWebRequest("after_date must use YYYY-MM-DD");
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value))
    invalidWebRequest("after_date is not a real calendar date");
  return value;
}

function domains(
  values: string[] | undefined,
  name: string,
): string[] | undefined {
  if (values === undefined) return undefined;
  if (values.length < 1 || values.length > 50)
    invalidWebRequest(`${name} must contain between 1 and 50 domains`);
  return values.map(validatePublicDomain);
}

/** Search options with surrounding space removed and every limit checked. */
export function checkedSearchOptions(
  options: WebSearchOptions,
): WebSearchOptions {
  if (options.search_queries.length < 1 || options.search_queries.length > 5)
    invalidWebRequest("search_queries must contain between 1 and 5 queries");
  return {
    objective: text(options.objective, "objective", 5_000),
    search_queries: options.search_queries.map((query) =>
      text(query, "each search query", 200),
    ),
    include_domains: domains(options.include_domains, "include_domains"),
    exclude_domains: domains(options.exclude_domains, "exclude_domains"),
    after_date: calendarDate(options.after_date),
    location: options.location?.trim().toLowerCase() || undefined,
    max_results: integer(options.max_results, "max_results", 1, 20),
  };
}

/** Fetch options with surrounding space removed and every limit checked. */
export function checkedFetchOptions(options: WebFetchOptions): WebFetchOptions {
  if (options.urls.length < 1 || options.urls.length > 10)
    invalidWebRequest("urls must contain between 1 and 10 URLs");
  return {
    urls: options.urls.map(validatePublicUrl),
    purpose: options.purpose?.trim()
      ? text(options.purpose, "purpose", 2_000)
      : undefined,
    links: options.links,
    max_age_seconds: integer(
      options.max_age_seconds,
      "max_age_seconds",
      600,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}
