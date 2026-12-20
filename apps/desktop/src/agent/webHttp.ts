import type { WebPageError } from "./webClient";

const MAX_RESPONSE_BYTES = 64 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 150_000;

/** A web service answered with an error. */
export class WebServiceError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "WebServiceError";
  }
}

export interface WebServiceRequest {
  /** The service's name, for error messages. */
  service: string;
  url: string;
  headers: Readonly<Record<string, string>>;
  /** Sent as JSON with POST; without it the request is a GET. */
  body?: unknown;
  fetcher: typeof fetch;
  signal?: AbortSignal;
}

export async function requestWebJson({
  service,
  url,
  headers,
  body,
  fetcher,
  signal,
}: WebServiceRequest): Promise<Record<string, unknown>> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  try {
    const response = await fetcher(url, {
      ...(body === undefined
        ? { method: "GET", headers }
        : {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
      // A redirect would carry the key to another address.
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const text = await readResponseText(response, service);
    if (!response.ok) throw failure(service, response.status, text);
    try {
      return record(JSON.parse(text));
    } catch {
      throw new WebServiceError(`${service} returned invalid JSON.`);
    }
  } catch (error) {
    if (signal?.aborted)
      throw new Error("The web request was aborted.", { cause: error });
    if (timeout.aborted)
      throw new Error("The web request timed out after 150 seconds.", {
        cause: error,
      });
    throw error;
  }
}

/** What a failed request means for the agent and the user. */
function failure(
  service: string,
  status: number,
  body: string,
): WebServiceError {
  const reason = (() => {
    switch (status) {
      case 401:
        return "The API key was not accepted. Tell the user to check the key under Web search in Pine's settings.";
      case 402:
        return `The user's ${service} account has no credit left. Tell the user, or work without web results.`;
      case 400:
      case 422:
        return `The request was not valid${errorMessage(body)}. Correct the parameters and try again.`;
      case 429:
        return "Too many requests were sent. Wait before trying again.";
      default:
        return "Try again later, or work without web results.";
    }
  })();
  return new WebServiceError(
    `${service} request failed with HTTP ${status}. ${reason}`,
    status,
  );
}

function errorMessage(body: string): string {
  try {
    const { error } = JSON.parse(body) as { error?: { message?: unknown } };
    return typeof error?.message === "string"
      ? `: ${error.message.slice(0, 500)}`
      : "";
  } catch {
    return "";
  }
}

async function readResponseText(
  response: Response,
  service: string,
): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
      throw new WebServiceError(`${service} sent more data than Pine accepts.`);
    }
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new WebServiceError(
          `${service} sent more data than Pine accepts.`,
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(record) : [];
}

export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

/** The pages a service could not read, without the error pages themselves. */
export function pageErrors(
  value: unknown,
  typeKey: string,
  statusKey: string,
): WebPageError[] | undefined {
  const errors = records(value).map((error) => {
    const status = error[statusKey];
    return {
      url: optionalString(error.url) ?? "",
      error_type: optionalString(error[typeKey]) ?? "unknown",
      http_status_code: typeof status === "number" ? status : undefined,
    };
  });
  return errors.length ? errors : undefined;
}

/** The text items of a list, or undefined if there is no list. */
export function strings(value: unknown): string[] | undefined {
  return Array.isArray(value)
    ? value.filter((item) => typeof item === "string")
    : undefined;
}
