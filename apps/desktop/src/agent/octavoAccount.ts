import { randomUUID } from "node:crypto";
import {
  createAssistantMessageEventStream,
  createProvider,
  type AssistantMessageEventStream,
  type Model,
  type Provider,
  type ProviderStreams,
  type StreamOptions,
} from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import {
  AccountError,
  createOctavoFetch,
  OCTAVO_SESSION_HEADER,
  readOctavoError,
  type AccessTokenSource,
  type Fetch,
  type OctavoError,
} from "@pine/tessera-client";
import { ALDINE_ACCOUNT_NAME } from "../shared/aldineAccount";
import {
  OCTAVO_ACCOUNT_PROVIDER_ID,
  OCTAVO_ACCOUNT_PROVIDER_NAME,
} from "../shared/octavo";
import {
  octavoFailureMessage,
  type OctavoFailure,
} from "../shared/octavoErrors";
import { pineIdentityHeaders } from "./clientIdentity";
import { dataOf, fetchListings } from "./octavo";
import {
  describeOctavoModel,
  type KnownModels,
  type ModelListing,
} from "./octavoModels";
import { createParallelClient } from "./parallel";
import type { OctavoAccountConnection } from "./protocol";
import type { WebClient } from "./webClient";
import { WebServiceError } from "./webHttp";

/** Octavo with the signed-in account's tokens. */
export interface OctavoAccountAccess extends OctavoAccountConnection {
  accessToken: AccessTokenSource;
}

const MODELS_TIMEOUT_MS = 10_000;
/** A longer wait is better seen than sat through. */
const MAX_RETRY_AFTER_MS = 20_000;
/**
 * Pi wants a key for every provider. The token is put in its place only as a
 * request leaves, so no session, log or error can contain it.
 */
const KEY_PLACEHOLDER = "aldine-account";
/** How Octavo begins the message about a conversation that grew too long. */
const CONTEXT_TOO_LONG = "context_length_exceeded";
const FREE = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

/**
 * Octavo as a Pi provider for a signed-in Aldine Account. Its models carry no
 * price: the plan covers them, and Octavo tells shares of it, not amounts.
 */
export function octavoAccountProvider(
  access: OctavoAccountAccess,
  known: KnownModels,
  lookup: (modelId: string) => Promise<ModelListing>,
): Provider<"openai-completions"> {
  const baseUrl = `${access.octavoUrl}/v1`;
  return createProvider({
    id: OCTAVO_ACCOUNT_PROVIDER_ID,
    name: OCTAVO_ACCOUNT_PROVIDER_NAME,
    baseUrl,
    auth: {
      apiKey: {
        name: ALDINE_ACCOUNT_NAME,
        // The provider exists only while someone is signed in.
        check: () =>
          Promise.resolve({ type: "api_key", source: ALDINE_ACCOUNT_NAME }),
        resolve: () =>
          Promise.resolve({
            auth: { apiKey: KEY_PLACEHOLDER },
            source: ALDINE_ACCOUNT_NAME,
          }),
      },
    },
    models: [],
    api: accountStreams(openAICompletionsApi(), access),
    fetchModels: async ({ signal }) => {
      const entries = await fetchModelEntries(access, signal);
      const ids = entries.map(({ id }) => id);
      const listings = await fetchListings(ids, lookup);
      return entries.map(({ id, facts }) =>
        describeAccountModel(id, baseUrl, facts, known, listings.get(id)),
      );
    },
  });
}

/** Octavo's fields for accounts, in the terms the key's model list uses. */
function describeAccountModel(
  id: string,
  baseUrl: string,
  entry: Record<string, unknown>,
  known: KnownModels,
  listing: ModelListing | undefined,
): Model<"openai-completions"> {
  const inputs = entry.input_modalities;
  const model = describeOctavoModel(
    id,
    baseUrl,
    {
      listed: {
        max_input_tokens: entry.context_window,
        max_output_tokens: entry.max_output_tokens,
      },
      info: {
        supports_reasoning: entry.supports_reasoning,
        ...(Array.isArray(inputs)
          ? { supports_vision: inputs.includes("image") }
          : {}),
      },
    },
    known,
    listing,
  );
  return { ...model, provider: OCTAVO_ACCOUNT_PROVIDER_ID, cost: FREE };
}

async function fetchModelEntries(
  access: OctavoAccountAccess,
  signal: AbortSignal,
): Promise<{ id: string; facts: Record<string, unknown> }[]> {
  const response = await createOctavoFetch({ ...access, fetch })(
    `${access.octavoUrl}/v1/models`,
    {
      headers: { ...pineIdentityHeaders(), Accept: "application/json" },
      signal: AbortSignal.any([signal, AbortSignal.timeout(MODELS_TIMEOUT_MS)]),
    },
  );
  if (!response.ok) throw await readOctavoError(response);
  const entries = dataOf(await response.json());
  if (!entries) throw new Error("Octavo returned an invalid model list.");
  return entries.flatMap((facts) =>
    // Pine's agent cannot work with a model that takes no tools.
    typeof facts.id === "string" && facts.id && facts.supports_tools !== false
      ? [{ id: facts.id, facts }]
      : [],
  );
}

/** Adds the conversation, the token and readable errors to each request. */
function accountStreams(
  streams: ProviderStreams,
  access: OctavoAccountAccess,
): ProviderStreams {
  const connect = (options: StreamOptions | undefined) => {
    let failure: string | undefined;
    const request = createOctavoFetch({
      ...access,
      fetch: options?.fetch ?? fetch,
    });
    const send: Fetch = async (url, init) => {
      failure = undefined;
      try {
        const answer = await sendPatiently(request, url, init);
        if (answer instanceof Response) return answer;
        failure = octavoFailureMessage(failureOf(answer));
        return new Response(failure, {
          status: answer.status,
          headers: { "x-should-retry": "false" },
        });
      } catch (error) {
        if (error instanceof AccountError)
          failure = octavoFailureMessage(accountFailureOf(error));
        throw error;
      }
    };
    return {
      changes: {
        headers: {
          // A one-off call such as a title belongs to no conversation.
          [OCTAVO_SESSION_HEADER]: options?.sessionId ?? randomUUID(),
          ...options?.headers,
        },
        fetch: send as typeof fetch,
      },
      failure: () => failure,
    };
  };
  return {
    ...streams,
    stream: (model, context, options) => {
      const connected = connect(options);
      return withReadableErrors(
        streams.stream(model, context, { ...options, ...connected.changes }),
        connected.failure,
      );
    },
    streamSimple: (model, context, options) => {
      const connected = connect(options);
      return withReadableErrors(
        streams.streamSimple(model, context, {
          ...options,
          ...connected.changes,
        }),
        connected.failure,
      );
    },
  };
}

/** Sends once more after the short wait Octavo asks for. */
async function sendPatiently(
  request: Fetch,
  url: string,
  init: RequestInit | undefined,
): Promise<Response | OctavoError> {
  const response = await request(url, init);
  if (response.ok) return response;
  const error = await readOctavoError(response);
  const wait = error.retryAfterMs;
  if (
    error.code !== "rate_limited" ||
    wait === undefined ||
    wait > MAX_RETRY_AFTER_MS
  )
    return error;
  await sleep(wait, init?.signal ?? undefined);
  const second = await request(url, init);
  return second.ok ? second : readOctavoError(second);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(new DOMException("The request was aborted.", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener("abort", stop, { once: true });
  });
}

function failureOf(error: OctavoError): OctavoFailure {
  if (error.message.startsWith(CONTEXT_TOO_LONG))
    return { problem: CONTEXT_TOO_LONG };
  switch (error.code) {
    // An unknown address is Pine's mistake too, not a missing model.
    case "not_found":
    case "invalid_request":
    // Only a change of plan is answered with these.
    case "payment_failed":
    case "plan_change_unavailable":
      return { problem: "invalid_request", detail: error.message };
    default:
      return {
        problem: error.code,
        ...(error.resetsAt ? { resetsAt: error.resetsAt } : {}),
      };
  }
}

/** What broke off a reply that had begun, from the event Octavo ends it with. */
function brokenOff(message: string | undefined): string | undefined {
  return message?.includes('"upstream_error"') ||
    message?.includes("The model provider failed.")
    ? octavoFailureMessage({ problem: "upstream_error" })
    : undefined;
}

function accountFailureOf(error: AccountError): OctavoFailure {
  return {
    problem: error.code === "signed-out" ? "signed_out" : "account_unreachable",
  };
}

/** Pi words a failed request for developers; this puts Octavo's meaning in. */
function withReadableErrors(
  source: AssistantMessageEventStream,
  failure: () => string | undefined,
): AssistantMessageEventStream {
  const result = createAssistantMessageEventStream();
  void (async () => {
    for await (const event of source) {
      if (event.type === "error" && event.reason === "error") {
        const message = failure() ?? brokenOff(event.error.errorMessage);
        if (message) event.error.errorMessage = message;
      }
      result.push(event);
    }
    result.end();
  })();
  return result;
}

/** Web search through Octavo, which forwards Parallel's API. */
export function createOctavoWebClient(access: OctavoAccountAccess): WebClient {
  const request = createOctavoFetch({ ...access, fetch });
  const send: Fetch = async (url, init) => {
    let response: Response;
    try {
      response = await request(url, init);
    } catch (error) {
      if (error instanceof AccountError)
        throw new WebServiceError(webFailureMessage(accountFailureOf(error)));
      throw error;
    }
    if (response.ok) return response;
    const error = await readOctavoError(response);
    throw new WebServiceError(
      webFailureMessage(failureOf(error)),
      error.status,
    );
  };
  return createParallelClient(
    { service: "Octavo", baseUrl: access.octavoUrl, headers: {} },
    send as typeof fetch,
  );
}

/** For the agent, which decides what to do about it. */
function webFailureMessage(failure: OctavoFailure): string {
  const meaning = octavoFailureMessage(failure);
  switch (failure.problem) {
    case "account_unreachable":
      return `${meaning} Work without web results if it goes on.`;
    case "invalid_request":
      return `${meaning} Correct the parameters and try again.`;
    case "rate_limited":
    case "upstream_error":
    case "unavailable":
      return meaning;
    default:
      return `${meaning} Tell the user, or work without web results.`;
  }
}
