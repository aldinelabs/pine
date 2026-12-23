import { randomBytes, randomUUID } from "node:crypto";
import {
  createAssistantMessageEventStream,
  createProvider,
  hasApi,
  type Api,
  type ApiKeyAuth,
  type AssistantMessageEventStream,
  type Model,
  type OAuthAuth,
  type Provider,
  type ProviderStreams,
  type StreamOptions,
} from "@earendil-works/pi-ai";
import { anthropicMessagesApi } from "@earendil-works/pi-ai/api/anthropic-messages.lazy";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { openAIResponsesApi } from "@earendil-works/pi-ai/api/openai-responses.lazy";
import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
// Only these modules of the package: its entry point, `api-key.ts` and the
// quota command look for keys in the environment and in other tools' files.
import { startAuthServer } from "pi-commandcode-provider/src/auth-server.ts";
import { commandCodeNativeCostRatesAt } from "pi-commandcode-provider/src/cost.ts";
import {
  baseUrlForModel,
  DEFAULT_PROVIDER_API_BASE,
  fetchCommandCodeModels,
  inputModalitiesForModel,
  MODEL_EFFORTS,
  MODEL_INPUT_MODALITIES,
  MODEL_REASONING,
  thinkingMetadataForModel,
  type CommandCodeApi,
  type CommandCodeModel,
} from "pi-commandcode-provider/src/models.ts";
import {
  InvalidApiKeyError,
  sanitizeApiKey,
  validateApiKey,
} from "pi-commandcode-provider/src/oauth.ts";
import {
  normalizeCommandCodeErrorMessage,
  redactCommandCodeErrorText,
} from "pi-commandcode-provider/src/overflow.ts";
import {
  MODEL_COSTS,
  ZERO_MODEL_COST,
} from "pi-commandcode-provider/src/pricing.ts";
import {
  modelWireTraits,
  withResponsesWireRepairs,
} from "pi-commandcode-provider/src/responses-compat.ts";
import { normalizeCommandCodeResponsesResponse } from "pi-commandcode-provider/src/responses-stream.ts";
import { applyCommandCodeSessionHeader } from "pi-commandcode-provider/src/session-id.ts";
import {
  COMMAND_CODE_PROVIDER_ID,
  COMMAND_CODE_PROVIDER_NAME,
  commandCodeMessage,
} from "../shared/commandCode";
import { pineIdentityHeaders } from "./clientIdentity";

/** Where a key is checked, passed on so that no environment variable moves it. */
const ACCOUNT_API_BASE = "https://api.commandcode.ai";
const SIGN_IN_URL = "https://commandcode.ai/studio/auth/cli";
const SIGN_IN_TIMEOUT_MS = 5 * 60_000;
/** Long enough for the browser to read the answer to its last request. */
const CALLBACK_CLOSE_DELAY_MS = 1_000;

/**
 * Command Code as a Pi provider, built from the parts of the community package
 * `pi-commandcode-provider` that hold what is particular to the service. Its
 * key lives in Pine's credential store and comes from nowhere else.
 */
export function commandCodeProvider(
  /** The model as Pi lists it from its maker, for what the package lacks. */
  findKnown: (modelId: string) => Model<Api> | undefined,
): Provider<CommandCodeApi> {
  return createProvider<CommandCodeApi>({
    id: COMMAND_CODE_PROVIDER_ID,
    name: COMMAND_CODE_PROVIDER_NAME,
    baseUrl: DEFAULT_PROVIDER_API_BASE,
    auth: { apiKey: keyAuth, oauth: browserAuth },
    models: [],
    api: {
      "anthropic-messages": commandCodeStreams(anthropicMessagesApi()),
      "openai-completions": commandCodeStreams(openAICompletionsApi()),
      "openai-responses": commandCodeStreams(openAIResponsesApi()),
    },
    // The list is public: the key is not sent for it.
    fetchModels: async ({ baseUrl, signal }) => {
      const url = baseUrl ?? DEFAULT_PROVIDER_API_BASE;
      const models = await fetchCommandCodeModels({
        url: `${url.replace(/\/+$/, "")}/models`,
        fetchImpl: fetchAsPine,
        signal,
      });
      return models.map((model) =>
        describeModel(model, url, findKnown(model.id)),
      );
    },
  });
}

/**
 * Lists Command Code with the models it had last. A connected one is asked for
 * its current list in the background, or waited for while there is none.
 */
export async function addCommandCode(runtime: ModelRuntime): Promise<void> {
  runtime.registerNativeProvider(
    commandCodeProvider((modelId) =>
      // Command Code calls only these two makers' models by their own ids.
      ["anthropic", "openai"]
        .map((maker) => runtime.getModel(maker, modelId))
        .find(Boolean),
    ),
  );
  await runtime.refresh({
    allowNetwork: false,
    providers: [COMMAND_CODE_PROVIDER_ID],
  });
  if (!runtime.hasConfiguredAuth(COMMAND_CODE_PROVIDER_ID)) return;
  const refreshed = refreshCommandCodeModels(runtime);
  if (runtime.getModels(COMMAND_CODE_PROVIDER_ID).length === 0) await refreshed;
}

/** Keeps the known models when Command Code cannot be reached. */
export async function refreshCommandCodeModels(
  runtime: ModelRuntime,
): Promise<void> {
  const result = await runtime
    .refresh({ providers: [COMMAND_CODE_PROVIDER_ID], force: true })
    .catch((error: unknown) => ({
      errors: new Map([[COMMAND_CODE_PROVIDER_ID, error]]),
    }));
  const error = result.errors.get(COMMAND_CODE_PROVIDER_ID);
  if (error)
    console.warn("[pine] Command Code models were not refreshed", error);
}

const fetchAsPine: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(pineIdentityHeaders()))
    headers.set(name, value);
  return fetch(input, { ...init, headers });
};

function describeModel(
  model: CommandCodeModel,
  baseUrl: string,
  known: Model<Api> | undefined,
): Model<CommandCodeApi> {
  const cost = MODEL_COSTS[model.id] ?? ZERO_MODEL_COST;
  // The package is a step behind for a model that has just come out.
  const isListed =
    model.id in MODEL_INPUT_MODALITIES || model.id in MODEL_REASONING;
  const { reasoning, thinkingLevelMap, input, maxTokens } =
    isListed || !known
      ? {
          reasoning: model.reasoning,
          thinkingLevelMap: thinkingMetadataForModel(model.id)
            ?.thinkingLevelMap,
          input: [...inputModalitiesForModel(model.id)],
          maxTokens: model.maxTokens,
        }
      : known;
  return {
    id: model.id,
    // The package marks each name, which Pine's provider groups already do.
    name: model.name.replace(/ \(CC\)$/, ""),
    provider: COMMAND_CODE_PROVIDER_ID,
    api: model.api,
    baseUrl: baseUrlForModel(baseUrl, model.api),
    reasoning,
    ...(thinkingLevelMap ? { thinkingLevelMap } : {}),
    input,
    cost: { ...cost, tiers: cost.tiers?.map((tier) => ({ ...tier })) },
    contextWindow: model.contextWindow,
    maxTokens,
    compat: compatOf(model, reasoning, known),
  };
}

/** What each of the three APIs leaves out, as the package's entry point has it. */
function compatOf(
  model: CommandCodeModel,
  reasoning: boolean,
  known: Model<Api> | undefined,
): Model<CommandCodeApi>["compat"] {
  switch (model.api) {
    case "openai-responses":
      return {
        supportsDeveloperRole: false,
        supportsLongCacheRetention: false,
      };
    case "anthropic-messages":
      return {
        sendSessionAffinityHeaders: true,
        supportsEagerToolInputStreaming: false,
        supportsLongCacheRetention: false,
        supportsCacheControlOnTools: false,
        ...(reasoning ? { forceAdaptiveThinking: true } : {}),
        // Newer Claude models refuse a temperature.
        ...(known && hasApi(known, "anthropic-messages")
          ? { supportsTemperature: known.compat?.supportsTemperature }
          : {}),
      };
    case "openai-completions":
      return {
        sendSessionAffinityHeaders: true,
        supportsStore: false,
        supportsDeveloperRole: false,
        supportsReasoningEffort: MODEL_EFFORTS[model.id] !== undefined,
        maxTokensField: "max_tokens",
      };
  }
}

async function checkedKey(input: string, signal: AbortSignal): Promise<string> {
  const key = sanitizeApiKey(input);
  try {
    await validateApiKey(key, {
      apiBase: ACCOUNT_API_BASE,
      fetchImpl: fetchAsPine,
      signal,
    });
  } catch (error) {
    signal.throwIfAborted();
    // Any other failure says nothing about the key, so it is still saved.
    if (error instanceof InvalidApiKeyError)
      throw new Error(commandCodeMessage("invalid_key"), { cause: error });
  }
  return key;
}

const keyAuth: ApiKeyAuth = {
  name: commandCodeMessage("api_key"),
  login: async (interaction) => ({
    type: "api_key",
    key: await checkedKey(
      await interaction.prompt({
        type: "secret",
        message: commandCodeMessage("enter_key"),
      }),
      interaction.signal,
    ),
  }),
  resolve: ({ credential }) =>
    Promise.resolve(
      credential?.key
        ? { auth: { apiKey: credential.key }, source: "stored credential" }
        : undefined,
    ),
};

/** The browser hands over an API key, which does not expire. */
const browserAuth: OAuthAuth = {
  name: COMMAND_CODE_PROVIDER_NAME,
  loginLabel: commandCodeMessage("sign_in"),
  isSubscription: true,
  login: async (interaction) => {
    const { signal } = interaction;
    signal.throwIfAborted();
    const state = randomBytes(32).toString("base64url");
    const { server, port, waitForCallback } = await startAuthServer({
      expectedState: state,
    });
    const done = new AbortController();
    const timeout = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);
    try {
      const url = new URL(SIGN_IN_URL);
      url.searchParams.set("callback", `http://localhost:${port}/callback`);
      url.searchParams.set("state", state);
      interaction.notify({
        type: "auth_url",
        url: url.toString(),
        instructions: commandCodeMessage("finish_in_browser"),
      });
      const key = await Promise.race([
        waitForCallback.then(({ apiKey }) => apiKey),
        // For a browser on another computer, which cannot reach this one.
        interaction
          .prompt({
            type: "secret",
            message: commandCodeMessage("paste_instead"),
            signal: done.signal,
          })
          .then((input) => checkedKey(input, signal)),
        rejectOnAbort(signal, () => new Error("Login cancelled")),
        rejectOnAbort(
          timeout,
          () => new Error(commandCodeMessage("sign_in_timed_out")),
        ),
      ]);
      return {
        type: "oauth",
        access: key,
        refresh: "",
        expires: Number.MAX_SAFE_INTEGER,
      };
    } finally {
      done.abort();
      server.close();
      setTimeout(
        () => server.closeAllConnections(),
        CALLBACK_CLOSE_DELAY_MS,
      ).unref();
    }
  },
  refresh: (credential) => Promise.resolve(credential),
  toAuth: ({ access }) => Promise.resolve({ apiKey: access }),
};

function rejectOnAbort(
  signal: AbortSignal,
  error: () => Error,
): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal.aborted) reject(error());
    else
      signal.addEventListener("abort", () => reject(error()), { once: true });
  });
}

/** Adds the conversation to each request and repairs what Command Code words its own way. */
function commandCodeStreams(streams: ProviderStreams): ProviderStreams {
  const connect = (
    model: Model<string>,
    options: StreamOptions | undefined,
  ) => {
    let failure: string | undefined;
    const headers = { ...options?.headers };
    // A one-off call such as a title belongs to no conversation.
    applyCommandCodeSessionHeader(headers, options?.sessionId ?? randomUUID());
    const send: typeof fetch = async (input, init) => {
      const usesResponses = model.api === "openai-responses";
      const request: Parameters<typeof fetch> = usesResponses
        ? withResponsesWireRepairs([input, init])
        : [input, init];
      const response = await (options?.fetch ?? fetch)(...request);
      failure = await refusalOf(response);
      return usesResponses
        ? normalizeCommandCodeResponsesResponse(
            response,
            undefined,
            modelWireTraits(model.id),
          )
        : response;
    };
    return { changes: { headers, fetch: send }, failure: () => failure };
  };
  // Some models cost more at certain hours.
  const priced = <T extends Model<string>>(model: T): T => ({
    ...model,
    cost: commandCodeNativeCostRatesAt(model.id, model.cost),
  });
  return {
    ...streams,
    stream: (model, context, options) => {
      const { changes, failure } = connect(model, options);
      return withReadableErrors(
        streams.stream(priced(model), context, { ...options, ...changes }),
        failure,
      );
    },
    streamSimple: (model, context, options) => {
      const { changes, failure } = connect(model, options);
      return withReadableErrors(
        streams.streamSimple(priced(model), context, {
          ...options,
          ...changes,
        }),
        failure,
      );
    },
  };
}

/** Why Command Code turned a request away; undefined for any other answer. */
async function refusalOf(response: Response): Promise<string | undefined> {
  if (response.status === 401) return commandCodeMessage("invalid_key");
  if (response.status !== 403) return undefined;
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => undefined);
  const error = isRecord(body) && isRecord(body.error) ? body.error : body;
  const { code, message } = isRecord(error) ? error : {};
  if (code === "upgrade_required")
    return commandCodeMessage("plan_without_api");
  if (typeof message !== "string") return commandCodeMessage("access_denied");
  return message.startsWith("MODEL_NOT_IN_PLAN")
    ? commandCodeMessage("model_not_in_plan")
    : commandCodeMessage("access_denied", redactCommandCodeErrorText(message));
}

function withReadableErrors(
  source: AssistantMessageEventStream,
  failure: () => string | undefined,
): AssistantMessageEventStream {
  const result = createAssistantMessageEventStream();
  void (async () => {
    for await (const event of source) {
      if (event.type === "error" && event.reason === "error") {
        const given = event.error.errorMessage;
        event.error.errorMessage =
          failure() ??
          // Pi compacts a conversation that is too long once it reads so.
          normalizeCommandCodeErrorMessage(given) ??
          (given && redactCommandCodeErrorText(given));
      }
      result.push(event);
    }
    result.end();
  })();
  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
