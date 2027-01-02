import { randomUUID } from "node:crypto";
import {
  createAssistantMessageEventStream,
  createProvider,
  type Api,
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
  type OctavoNotice,
} from "@pine/tessera-client";
import { ALDINE_ACCOUNT_NAME } from "../shared/aldineAccount";
import {
  OCTAVO_ACCOUNT_PROVIDER_ID,
  OCTAVO_ACCOUNT_PROVIDER_NAME,
  type OctavoUsageFacts,
} from "../shared/octavo";
import {
  octavoFailureMessage,
  type OctavoFailure,
} from "../shared/octavoErrors";
import { isPineModelTier, type PineModelTier } from "../shared/models";
import { pineIdentityHeaders } from "./clientIdentity";
import {
  dataOf,
  describeOctavoModel,
  fetchListings,
  type KnownModels,
  type ModelListing,
} from "./octavoModels";
import type { OctavoConnection } from "./octavoConnection";
import { gzipFetch } from "./octavoGzip";
import type { OctavoPlan } from "./octavoPlan";
import { createParallelClient } from "./parallel";
import type { OctavoAccountConnection } from "./protocol";
import type { WebClient } from "./webClient";
import { WebServiceError } from "./webHttp";

/** Octavo with the signed-in account's tokens. */
export interface OctavoAccountAccess extends OctavoAccountConnection {
  accessToken: AccessTokenSource;
  /** Lets no more requests out at once than the plan runs. */
  plan?: OctavoPlan;
  /** Pine's version, which a notice can be for. */
  version?: string;
  /** Told with every reply what Octavo has to say about itself now. */
  onNotice?: (notice: OctavoNotice | null) => void;
  /** Keeps connections open between requests. */
  connection?: OctavoConnection;
}

const MODELS_TIMEOUT_MS = 10_000;
/** A longer wait is better seen than sat through. */
const MAX_RETRY_AFTER_MS = 20_000;
const MIN_RETRY_AFTER_MS = 50;
/**
 * How long a request goes on asking while the plan's other requests run, on
 * this computer or another. The OpenAI client gives up after ten minutes.
 */
const PATIENCE_MS = 9 * 60_000;
/**
 * Pi wants a key for every provider. The token is put in its place only as a
 * request leaves, so no session, log or error can contain it.
 */
export const KEY_PLACEHOLDER = "aldine-account";
/** How Octavo begins the message about a conversation that grew too long. */
const CONTEXT_TOO_LONG = "context_length_exceeded";

/**
 * Octavo as a Pi provider for a signed-in Aldine Account.
 */
export function octavoAccountProvider(
  access: OctavoAccountAccess,
  known: KnownModels,
  lookup: (modelId: string) => Promise<ModelListing>,
  /** Told before the request fails that Octavo no longer has its model. */
  onModelGone?: (modelId: string) => void,
): Provider<"openai-completions"> {
  const baseUrl = `${access.octavoUrl}/v1`;
  const provider = createProvider({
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
    api: accountStreams(openAICompletionsApi(), access, onModelGone),
    fetchModels: async ({ signal }) => {
      const entries = await fetchModelEntries(access, signal);
      const ids = entries.map(({ id }) => id);
      const listings = await fetchListings(ids, lookup);
      return entries.map(({ id, facts }) =>
        describeAccountModel(id, baseUrl, facts, known, listings.get(id)),
      );
    },
  });
  return {
    ...provider,
    // Pi saves each model with the address Octavo had then. The token goes to
    // the present one alone, so a saved model has to follow it.
    refreshModels: async ({ stored, ...context }) => {
      const models = stored?.models.map((model) => ({ ...model, baseUrl }));
      await provider.refreshModels?.({
        ...context,
        ...(stored && models ? { stored: { ...stored, models } } : {}),
      });
    },
  };
}

/** A model with what only Octavo says of it. Pi keeps and saves the extras. */
export type OctavoAccountModel = Model<"openai-completions"> & {
  tier?: PineModelTier;
  /** The work it suits when the user chose no model for it. */
  recommendedFor?: string[];
  /** Only for that work, never for a chat. */
  specialized?: boolean;
  /** Names of what to know before picking it. */
  notices?: string[];
  /** Tried out with this account: used only when picked by hand. */
  isTest?: boolean;
  /** Takes video in a chat, which Pi's `input` cannot say. */
  watchesVideo?: boolean;
  /** Takes a video only as frames, which are images to it. */
  watchesFrames?: boolean;
  /** Takes audio in a chat. */
  hears?: boolean;
};

/** Whether it can be Octavo's default for chats, which is the first such model. */
export function isForAnyChat(model: Model<Api>): boolean {
  const { specialized, isTest } = model as Partial<OctavoAccountModel>;
  return !specialized && !isTest;
}

/** The names of the notices that Octavo gives a model of any kind. */
export function noticesOf(entry: Record<string, unknown>): {
  notices?: string[];
} {
  if (!Array.isArray(entry.notices)) return {};
  const notices = entry.notices.filter((name) => typeof name === "string");
  return notices.length > 0 ? { notices } : {};
}

function describeAccountModel(
  id: string,
  baseUrl: string,
  entry: Record<string, unknown>,
  known: KnownModels,
  listing: ModelListing | undefined,
): OctavoAccountModel {
  const inputs = entry.input_modalities;
  const efforts = Array.isArray(entry.reasoning_efforts)
    ? entry.reasoning_efforts.filter((effort) => typeof effort === "string")
    : [];
  const model = describeOctavoModel(
    id,
    baseUrl,
    {
      contextWindow: entry.context_window,
      maxTokens: entry.max_output_tokens,
      reasoning: entry.supports_reasoning,
      ...(Array.isArray(inputs) ? { vision: inputs.includes("image") } : {}),
      ...(efforts.some((effort) => effort !== "none")
        ? { efforts: new Set(efforts) }
        : {}),
    },
    known,
    listing,
  );
  return {
    ...model,
    ...(typeof entry.name === "string" && entry.name
      ? { name: entry.name }
      : {}),
    ...(entry.test === true ? { isTest: true } : {}),
    ...(Array.isArray(inputs) && inputs.includes("video")
      ? { watchesVideo: true }
      : {}),
    ...(entry.video_frames === true &&
    Array.isArray(inputs) &&
    inputs.includes("image")
      ? { watchesFrames: true }
      : {}),
    ...(entry.audio_input === true ? { hears: true } : {}),
    ...(isPineModelTier(entry.badge) ? { tier: entry.badge } : {}),
    ...(entry.specialized === true ? { specialized: true } : {}),
    ...noticesOf(entry),
    ...(Array.isArray(entry.recommended_for)
      ? {
          recommendedFor: entry.recommended_for.filter(
            (task) => typeof task === "string",
          ),
        }
      : {}),
  };
}

async function fetchModelEntries(
  access: OctavoAccountAccess,
  signal: AbortSignal,
): Promise<{ id: string; facts: Record<string, unknown> }[]> {
  const response = await createOctavoFetch({ ...access, fetch })(
    `${access.octavoUrl}/v1/models?test=true`,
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

/** Adds the conversation and the token to each request, and to its reply what it cost, how long the cache lasts and readable errors. */
function accountStreams(
  streams: ProviderStreams,
  access: OctavoAccountAccess,
  onModelGone?: (modelId: string) => void,
): ProviderStreams {
  const connect = (modelId: string, options: StreamOptions | undefined) => {
    let failure: string | undefined;
    let stated: StatedUsage = {};
    let leaveLine: (() => void) | undefined;
    const { plan } = access;
    const sessionId = options?.sessionId;
    const request = createOctavoFetch({
      ...access,
      fetch: gzipFetch(options?.fetch ?? access.connection?.fetch ?? fetch),
    });
    const send: Fetch = async (url, init) => {
      failure = undefined;
      stated = {};
      try {
        leaveLine ??= await plan?.enter(
          "requests",
          sessionId,
          init?.signal ?? undefined,
        );
        const answer = await sendPatiently(request, url, init, (wait) =>
          plan ? plan.whileWaiting("requests", sessionId, wait) : wait(),
        );
        if (answer instanceof Response)
          return watchUsage(answer, (usage) => {
            stated = { ...stated, ...usage };
          });
        failure = octavoFailureMessage(failureOf(answer));
        if (answer.code === "model_not_found") onModelGone?.(modelId);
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
      outcome: {
        failure: () => failure,
        usage: () => stated,
        settled: () => leaveLine?.(),
      },
    };
  };
  return {
    ...streams,
    stream: (model, context, options) => {
      const connected = connect(model.id, options);
      return withOutcome(
        streams.stream(model, context, { ...options, ...connected.changes }),
        connected.outcome,
      );
    },
    streamSimple: (model, context, options) => {
      const connected = connect(model.id, options);
      return withOutcome(
        streams.streamSimple(model, context, {
          ...options,
          ...connected.changes,
        }),
        connected.outcome,
      );
    },
  };
}

/** Sends again after each short wait Octavo asks for, as long as it is busy. */
async function sendPatiently(
  request: Fetch,
  url: string,
  init: RequestInit | undefined,
  waiting: (
    wait: () => Promise<Response | OctavoError>,
  ) => Promise<Response | OctavoError>,
): Promise<Response | OctavoError> {
  const send = async () => {
    const response = await request(url, init);
    return response.ok ? response : readOctavoError(response);
  };
  /** Undefined when waiting would not help. */
  const waitFor = (answer: Response | OctavoError) =>
    !(answer instanceof Response) &&
    answer.code === "rate_limited" &&
    answer.retryAfterMs !== undefined &&
    answer.retryAfterMs <= MAX_RETRY_AFTER_MS
      ? answer.retryAfterMs
      : undefined;
  const first = await send();
  if (waitFor(first) === undefined) return first;
  return waiting(async () => {
    const until = Date.now() + PATIENCE_MS;
    let answer = first;
    for (
      let wait = waitFor(answer);
      wait !== undefined && Date.now() + wait < until;
      wait = waitFor(answer)
    ) {
      // Not a busy loop, even when Octavo asks for no wait at all.
      await sleep(
        Math.max(wait, MIN_RETRY_AFTER_MS),
        init?.signal ?? undefined,
      );
      answer = await send();
    }
    return answer;
  });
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

export function failureOf(error: OctavoError): OctavoFailure {
  if (error.message.startsWith(CONTEXT_TOO_LONG))
    return { problem: CONTEXT_TOO_LONG };
  switch (error.code) {
    // An unknown address is Pine's mistake too, not a missing model.
    case "not_found":
    case "invalid_request":
    // Only a change of plan, a trial or an invitation is answered with these.
    case "payment_failed":
    case "plan_change_unavailable":
    case "referrals_closed":
    case "trial_unavailable":
    case "trial_in_review":
      return { problem: "invalid_request", detail: error.message };
    case "model_not_found":
      return error.plan
        ? { problem: "model_needs_plan", plan: error.plan }
        : { problem: error.code };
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

export function accountFailureOf(error: AccountError): OctavoFailure {
  return {
    problem: error.code === "signed-out" ? "signed_out" : "account_unreachable",
  };
}

interface StatedUsage extends OctavoUsageFacts {
  /** In USD. */
  cost?: number;
}

const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * Passes a streamed reply on and tells what Octavo states with its token
 * counts and Pi does not read: the cost, which Pi takes from OpenRouter alone,
 * and how long the prompt cache is kept. The last of each counts.
 */
function watchUsage(
  response: Response,
  onUsage: (usage: StatedUsage) => void,
): Response {
  if (!response.body) return response;
  const decoder = new TextDecoder();
  let rest = "";
  const read = (line: string) => {
    if (!line.startsWith("data:") || !line.includes('"usage"')) return;
    try {
      const { usage } = JSON.parse(line.slice("data:".length)) as {
        usage?: { cost?: unknown; cache_ttl_seconds?: unknown } | null;
      };
      const cost = usage?.cost;
      const cacheTtlSeconds = usage?.cache_ttl_seconds;
      onUsage({
        ...(isAmount(cost) ? { cost } : {}),
        ...(isAmount(cacheTtlSeconds) ? { cacheTtlSeconds } : {}),
      });
    } catch {
      // Pi reads the same line and reports what is wrong with it.
    }
  };
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        const lines = (rest + decoder.decode(chunk, { stream: true })).split(
          "\n",
        );
        rest = lines.pop() ?? "";
        lines.forEach(read);
        controller.enqueue(chunk);
      },
      flush: () => read(rest),
    }),
  );
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/**
 * Pi words a failed request for developers; this puts Octavo's meaning in, and
 * the cost that Octavo stated in place of Pi's, which knows no price, and
 * keeps how long the cache lasts with the reply, for after a restart too.
 */
function withOutcome(
  source: AssistantMessageEventStream,
  outcome: {
    failure: () => string | undefined;
    usage: () => StatedUsage;
    /** The reply has ended, whichever way. */
    settled: () => void;
  },
): AssistantMessageEventStream {
  const result = createAssistantMessageEventStream();
  void (async () => {
    for await (const event of source) {
      if (event.type === "done" || event.type === "error") {
        outcome.settled();
        const { cost, cacheTtlSeconds } = outcome.usage();
        const { usage } = event.type === "done" ? event.message : event.error;
        if (cost !== undefined) {
          usage.cost.total = cost;
          usage.cost.totalFromProvider = true;
        }
        if (cacheTtlSeconds !== undefined)
          Object.assign(usage, { cacheTtlSeconds } satisfies OctavoUsageFacts);
      }
      if (event.type === "error" && event.reason === "error") {
        const message =
          outcome.failure() ?? brokenOff(event.error.errorMessage);
        if (message) event.error.errorMessage = message;
      }
      result.push(event);
    }
    outcome.settled();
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
