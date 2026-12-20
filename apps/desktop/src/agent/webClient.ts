/**
 * What the web tools need from a search service. The tools' text and the
 * results the agent reads stay the same whichever service is behind them.
 */
export interface WebClient {
  /** Recorded with each tool result. */
  readonly provider: string;
  search(options: WebSearchOptions, signal?: AbortSignal): Promise<WebResponse>;
  fetch(options: WebFetchOptions, signal?: AbortSignal): Promise<WebResponse>;
}

export interface WebSearchOptions {
  objective: string;
  search_queries: string[];
  include_domains?: string[];
  exclude_domains?: string[];
  after_date?: string;
  location?: string;
  max_results?: number;
}

export interface WebFetchOptions {
  urls: string[];
  /** Why the pages are needed, for the user and the service. */
  purpose?: string;
  links?: boolean;
  max_age_seconds?: number;
}

export interface WebPage {
  url: string;
  title?: string;
  publish_date?: string;
  /** Markdown: the relevant passages of a search, or the whole fetched page. */
  text: string;
  links?: string[];
}

export interface WebPageError {
  url: string;
  error_type: string;
  http_status_code?: number;
}

export interface WebResponse {
  results: WebPage[];
  errors?: WebPageError[];
  warnings?: string[];
}
