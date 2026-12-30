import type { AnyModel, Api, Model } from "@earendil-works/pi-ai";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../../shared/octavo";
import type { OctavoAccountModel } from "../octavoAccount";

/**
 * Media a model reads natively beyond pi-ai's `text` and `image` inputs.
 * pi-ai's `Model.input` has no way to say this yet, so Pine keeps it here.
 */
export interface NativeMediaSupport {
  audio: boolean;
  /**
   * Video as Pine sends it: sampled frames as images plus the soundtrack as
   * audio, so it also needs image input, unless `videoFile`. Without `audio`
   * the frames go alone.
   */
  video: boolean;
  /** Takes the video file itself, as a `video_url` part of a chat. */
  videoFile?: boolean;
  /** How long one recording may be, and all audio of a request once decoded. */
  audioLimit?: { seconds: number; decodedBytes: number };
}

/** https://developers.openai.com/api/docs/guides/audio-understanding (2026-12-30) */
const OPENAI_AUDIO_LIMIT = {
  seconds: 20 * 60,
  decodedBytes: 64 * 1024 * 1024,
};

/**
 * A model Pine lists before the pinned pi-ai release (or the pi.dev catalog)
 * ships it. Each entry is derived from a predecessor that pi-ai already lists,
 * so it inherits that model's compat flags, input limits and pricing shape,
 * and only the fields that differ are written here.
 */
export interface ModelBackport {
  provider: string;
  id: string;
  /** Model of the same provider whose catalog entry is the starting point. */
  basedOn: string;
  /** Fields that differ from {@link basedOn}. `id` and `provider` are set for you. */
  overrides: Partial<Omit<Model<Api>, "id" | "provider">>;
  /** Native media beyond pi-ai's inputs; only honored on the Responses APIs. */
  media?: NativeMediaSupport;
  /** Where the facts in `overrides` come from, for the next person who checks them. */
  source: string;
}

/**
 * Pine's backports. The catalog part retires itself at runtime once pi-ai or
 * the pi.dev catalog lists the same provider and id. Remove an entry only
 * when pi-ai also sends its media natively; see docs/model-backports.md.
 */
export const MODEL_BACKPORTS: readonly ModelBackport[] = [
  // The same model takes a different context window on each platform: 400k
  // through the OpenAI API, 258k with the ChatGPT sign-in, and the full
  // 1,050,000 on OpenRouter.
  {
    provider: "openai",
    id: "gpt-6.3-astra",
    basedOn: "gpt-6.2-astra",
    overrides: { name: "GPT-6.3 Astra", contextWindow: 400_000 },
    media: { audio: true, video: true, audioLimit: OPENAI_AUDIO_LIMIT },
    source:
      "https://developers.openai.com/api/docs/models/gpt-6.3-astra (2026-12-11)",
  },
  {
    // ChatGPT sign-in. Its upload flow is not the OpenAI Files API, so audio
    // goes inline.
    provider: "openai-codex",
    id: "gpt-6.3-astra",
    basedOn: "gpt-6.2-astra",
    overrides: { name: "GPT-6.3 Astra", contextWindow: 258_000 },
    media: { audio: true, video: true, audioLimit: OPENAI_AUDIO_LIMIT },
    source:
      "https://learn.chatgpt.com/docs/models, https://learn.chatgpt.com/codex/pricing (2026-12-11)",
  },
  {
    provider: "openrouter",
    id: "openai/gpt-6.3-astra",
    basedOn: "openai/gpt-6.2-astra",
    overrides: { name: "OpenAI: GPT-6.3 Astra", contextWindow: 1_050_000 },
    source: "https://openrouter.ai/openai/gpt-6.3-astra (2026-12-11)",
  },
];

/** Builds the catalog entry of a backport from its predecessor. */
export function deriveBackportModel(
  backport: ModelBackport,
  predecessor: AnyModel,
): AnyModel {
  return {
    ...predecessor,
    ...backport.overrides,
    id: backport.id,
    provider: backport.provider,
  } as AnyModel;
}

/** APIs that take Responses-style media parts in their request payload. */
const NATIVE_MEDIA_APIS = new Set<string>([
  "openai-responses",
  "openai-codex-responses",
]);

/**
 * Native audio and video support of a model, or undefined when it only reads
 * what pi-ai's `Model.input` says. Only the OpenAI Responses API and Codex's
 * Responses route take these parts, so the same id behind another API
 * reports nothing. Octavo's own model list says which of its models watch
 * video, which only as frames, and which hear.
 */
export function nativeMediaSupport(
  model: Pick<Model<Api>, "provider" | "id" | "api"> | undefined,
  backports: readonly ModelBackport[] = MODEL_BACKPORTS,
): NativeMediaSupport | undefined {
  if (!model) return undefined;
  if (
    model.provider === OCTAVO_ACCOUNT_PROVIDER_ID &&
    model.api === "openai-completions"
  ) {
    const { watchesVideo, watchesFrames, hears } =
      model as Partial<OctavoAccountModel>;
    if (watchesVideo) return { audio: false, video: true, videoFile: true };
    if (watchesFrames || hears) {
      // The limit is the model's own, whichever way it is reached.
      const audioLimit = backports.find((entry) => entry.id === model.id)?.media
        ?.audioLimit;
      return {
        audio: hears === true,
        video: watchesFrames === true,
        ...(hears && audioLimit ? { audioLimit } : {}),
      };
    }
  }
  if (!NATIVE_MEDIA_APIS.has(model.api)) return undefined;
  return backports.find(
    (entry) => entry.provider === model.provider && entry.id === model.id,
  )?.media;
}

/**
 * Whether media for this model can go through the OpenAI Files API at
 * `<baseUrl>/files`. Codex's ChatGPT route uploads differently, so its
 * audio is sent inline.
 */
export function supportsFilesApi(
  model: Pick<Model<Api>, "api"> | undefined,
): boolean {
  return model?.api === "openai-responses";
}
