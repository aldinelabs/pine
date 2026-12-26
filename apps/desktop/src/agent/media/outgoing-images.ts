import { createHash } from "node:crypto";
import {
  lazyStream,
  type Api,
  type Context,
  type ImageContent,
  type Model,
} from "@earendil-works/pi-ai";
import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../../shared/octavo";
import { ImageCodec } from "./image-codec";
import type { SentImageFormat, ShrunkImage } from "./image-codec-worker.mts";

/**
 * Sends smaller copies of a conversation's images. Every request carries all
 * of them again, and screenshots are PNGs of up to several megabytes.
 *
 * Only the request changes; the conversation keeps the originals. A PNG goes
 * as lossless WebP, or at quality 90 when that is still over 300 KB, and never
 * changes its dimensions, so coordinates read from a screenshot stay right.
 * Any other format goes as it is: JPEG and most WebP already lost quality
 * once, and a GIF may move. The same image always gives the same bytes, which
 * is what keeps the provider's prompt cache valid.
 */

/** Pi routes a virtual model to a real one, whose request comes here again. */
const VIRTUAL_MODEL_API = "pi-virtual";

/** The shrunk copies kept in memory: more than one request can hold. */
const MAX_CACHED_CHARACTERS = 128 * 1024 * 1024;

/** Providers whose own documentation lists WebP, whichever model they run. */
const WEBP_PROVIDERS = new Set([
  "amazon-bedrock",
  "anthropic",
  "azure",
  "deepseek",
  "google",
  "google-ai-ultra",
  "google-vertex",
  "kimi-coding",
  "minimax",
  "minimax-cn",
  "mistral",
  "moonshotai",
  "moonshotai-cn",
  "openai",
  "openai-codex",
  "qwen-token-plan",
  "qwen-token-plan-cn",
  "qwen-token-plan-individual",
  "qwen-token-plan-individual-cn",
  "xai",
]);

/**
 * Models only their makers run, so whoever passes the request on, it is read
 * by a service that takes WebP. Open models can run anywhere, including on
 * servers without a WebP decoder.
 */
const WEBP_MODEL = /(?:^|[/.])(?:claude|gpt|chatgpt|gemini|grok)-(?!oss)/iu;

/** What an image can be sent as: JPEG wherever WebP is not known to work. */
export function sentImageFormat(
  model: Pick<Model<Api>, "id" | "provider">,
): SentImageFormat {
  return WEBP_PROVIDERS.has(model.provider) ||
    WEBP_MODEL.test(model.id) ||
    (model.provider === OCTAVO_ACCOUNT_PROVIDER_ID &&
      /(?:^|\/)deepseek-/iu.test(model.id))
    ? "webp"
    : "jpeg";
}

/** A PNG's signature in base64; the stated type can be wrong. */
const PNG_START = "iVBORw0KGgo";

function isPng(part: { type: string }): part is ImageContent {
  return (
    part.type === "image" && (part as ImageContent).data.startsWith(PNG_START)
  );
}

interface CachedCopy {
  copy: Promise<ShrunkImage | undefined>;
  /** What the copy takes; nothing while it is made or when there is none. */
  characters: number;
}

export class OutgoingImages {
  /** By format and the image's hash, least recently sent first. */
  private readonly copies = new Map<string, CachedCopy>();
  private cachedCharacters = 0;

  constructor(
    private readonly codec: Pick<ImageCodec, "shrink"> = new ImageCodec(),
    private readonly maxCachedCharacters = MAX_CACHED_CHARACTERS,
  ) {}

  /** The context with its images as they are sent; the given one is untouched. */
  async shrink<T extends Pick<Context, "messages">>(
    context: T,
    format: SentImageFormat,
  ): Promise<T> {
    const messages = await Promise.all(
      context.messages.map(async (message) => {
        const { content } = message;
        if (!Array.isArray(content) || !content.some(isPng)) return message;
        const sent = await Promise.all(
          content.map(async (part) =>
            isPng(part)
              ? { ...part, ...(await this.copyOf(part.data, format)) }
              : part,
          ),
        );
        return { ...message, content: sent } as typeof message;
      }),
    );
    return { ...context, messages };
  }

  private copyOf(
    data: string,
    format: SentImageFormat,
  ): Promise<ShrunkImage | undefined> {
    const hash = createHash("sha256").update(data).digest("base64");
    const key = `${format}:${hash}`;
    const known = this.copies.get(key);
    if (known) {
      this.copies.delete(key);
      this.copies.set(key, known);
      return known.copy;
    }
    // A failure is kept too: the next request has to send the same bytes.
    const made: CachedCopy = {
      characters: 0,
      copy: this.codec.shrink({ data, format }).then((result) => {
        made.characters = result?.data.length ?? 0;
        this.cachedCharacters += made.characters;
        this.dropOldest(made);
        return result;
      }),
    };
    this.copies.set(key, made);
    return made.copy;
  }

  private dropOldest(newest: CachedCopy): void {
    for (const [key, entry] of this.copies) {
      if (this.cachedCharacters <= this.maxCachedCharacters) return;
      if (entry.characters === 0 || entry === newest) continue;
      this.copies.delete(key);
      this.cachedCharacters -= entry.characters;
    }
  }
}

function hasPng(context: Pick<Context, "messages">): boolean {
  return context.messages.some(
    ({ content }) => Array.isArray(content) && content.some(isPng),
  );
}

/** Stops waiting, not the work: its result serves the next request. */
function unlessAborted<T>(work: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return work;
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason as Error);
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    void work
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}

/**
 * Makes every model request of the runtime carry the smaller copies. All of
 * them pass here, whichever tool, attachment or MCP server an image is from.
 */
export function shrinkOutgoingImages(
  runtime: ModelRuntime,
  images = new OutgoingImages(),
): ModelRuntime {
  const applies = (model: Model<Api>, context: Context) =>
    model.api !== VIRTUAL_MODEL_API &&
    model.input.includes("image") &&
    hasPng(context);
  const shrunk = (model: Model<Api>, context: Context, signal?: AbortSignal) =>
    unlessAborted(images.shrink(context, sentImageFormat(model)), signal);

  const stream = runtime.stream.bind(runtime);
  const streamSimple = runtime.streamSimple.bind(runtime);
  runtime.stream = (model, context, options) =>
    applies(model, context)
      ? lazyStream(
          model,
          async () =>
            stream(
              model,
              await shrunk(model, context, options?.signal),
              options,
            ),
          undefined,
          options?.signal,
        )
      : stream(model, context, options);
  runtime.streamSimple = (model, context, options) =>
    applies(model, context)
      ? lazyStream(
          model,
          async () =>
            streamSimple(
              model,
              await shrunk(model, context, options?.signal),
              options,
            ),
          undefined,
          options?.signal,
        )
      : streamSimple(model, context, options);
  return runtime;
}
