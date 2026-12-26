import {
  type ClientIdentity,
  formatUserAgent,
  getAttributionHeaders,
} from "@earendil-works/pi-ai";
import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { version } from "../../package.json";

/** Pine's name where a service shows or records which app is calling. */
export const PINE_CLIENT_NAME = "Pine";

export const PINE_VERSION: string = version;

/** Codex expects every request to name the app it comes from. */
export const PINE_CODEX_ORIGINATOR = "pine";

/** How Pine names itself to model providers, in place of pi. */
export const PINE_IDENTITY: ClientIdentity = {
  userAgent: {
    custom: `Pine/${version} (${process.platform}; ${process.arch})`,
  },
  attribution: {
    name: PINE_CLIENT_NAME,
    // OpenRouter tells apps apart by the origin of this address.
    url: "https://aldine.cn/en/pine/",
    categories: ["programming-app", "personal-agent"],
  },
};

/** Headers naming Pine, for requests Pine sends without pi. */
export function pineIdentityHeaders(
  target: { provider?: string; baseUrl?: string } = {},
): Record<string, string> {
  return {
    "User-Agent": formatUserAgent(PINE_IDENTITY),
    ...getAttributionHeaders(
      { provider: target.provider ?? "", baseUrl: target.baseUrl ?? "" },
      PINE_IDENTITY,
    ),
  };
}

interface RequestOptions {
  identity?: ClientIdentity;
  headers?: Record<string, string | null>;
}

/**
 * Makes every model request of the runtime name Pine. Pi's SDK sets pi's own
 * identity on each conversation request, and no option replaces it, so it is
 * replaced where all requests pass. Headers the user configured still win.
 */
export function identifyAsPine(runtime: ModelRuntime): ModelRuntime {
  const named = <T>(model: { api: string }, options: T | undefined): T => {
    const given = (options ?? {}) as RequestOptions;
    return {
      ...given,
      identity: PINE_IDENTITY,
      ...(model.api === "openai-codex-responses"
        ? { headers: { originator: PINE_CODEX_ORIGINATOR, ...given.headers } }
        : {}),
    } as T;
  };
  // The other request methods go through these.
  const stream = runtime.stream.bind(runtime);
  const streamSimple = runtime.streamSimple.bind(runtime);
  const streamDeferred = runtime.streamDeferred.bind(runtime);
  const cancelDeferred = runtime.cancelDeferred.bind(runtime);
  const generateImages = runtime.generateImages.bind(runtime);
  const classify = runtime.classify.bind(runtime);
  runtime.stream = (model, context, options) =>
    stream(model, context, named(model, options));
  runtime.streamSimple = (model, context, options) =>
    streamSimple(model, context, named(model, options));
  runtime.streamDeferred = (model, handle, options) =>
    streamDeferred(model, handle, named(model, options));
  runtime.cancelDeferred = (model, handle, options) =>
    cancelDeferred(model, handle, named(model, options));
  runtime.generateImages = (model, context, options) =>
    generateImages(model, context, named(model, options));
  runtime.classify = (model, context, options) =>
    classify(model, context, named(model, options));
  return runtime;
}
