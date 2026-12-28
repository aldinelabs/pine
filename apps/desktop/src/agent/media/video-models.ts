import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PineVideoModelDescriptor } from "../../shared/models";
import { pineIdentityHeaders } from "../clientIdentity";

export const VIDEO_ENDPOINT = "https://openrouter.ai/api/v1/videos";
const caches = new Map<
  string,
  { models: PineVideoModelDescriptor[]; until: number }
>();
const pending = new Map<string, Promise<PineVideoModelDescriptor[]>>();

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

/** The typed descriptors of an entry; absent in older entries. */
const descriptors = (
  value: unknown,
): (Record<string, unknown> & { type: string })[] | undefined =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> & { type: string } =>
          record(item) && typeof item.type === "string",
      )
    : undefined;

/**
 * What a catalog entry says the model can do. A field an older entry lacks
 * stays absent, which means unknown rather than unsupported.
 */
export function describeVideoModel(item: Record<string, unknown>) {
  const inputs = descriptors(item.input_modalities);
  const output = descriptors(item.output_modalities)?.find(
    ({ type }) => type === "video",
  );
  return {
    supportedDurations: Array.isArray(item.supported_durations)
      ? item.supported_durations.filter(
          (n): n is number =>
            typeof n === "number" && Number.isInteger(n) && (n > 0 || n === -1),
        )
      : [],
    supportedResolutions: strings(item.supported_resolutions),
    supportedAspectRatios: strings(item.supported_aspect_ratios),
    ...(Array.isArray(item.supported_sizes)
      ? { supportedSizes: strings(item.supported_sizes) }
      : {}),
    ...(Array.isArray(item.supported_frame_images)
      ? { supportedFrameImages: strings(item.supported_frame_images) }
      : {}),
    ...(inputs ? { inputModalities: inputs.map(({ type }) => type) } : {}),
    ...(Array.isArray(item.required_input_modalities)
      ? { requiredInputModalities: strings(item.required_input_modalities) }
      : {}),
    // The service defines null as "generates only" and "takes no quality".
    ...(item.supported_tasks !== undefined
      ? {
          supportedTasks:
            item.supported_tasks === null
              ? ["generate"]
              : strings(item.supported_tasks),
        }
      : {}),
    ...(item.supported_qualities !== undefined
      ? { supportedQualities: strings(item.supported_qualities) }
      : {}),
    ...(typeof item.generate_audio === "boolean"
      ? { generatesAudio: item.generate_audio }
      : {}),
    ...(output && record(output.supported_parameters)
      ? { audioOptional: "generate_audio" in output.supported_parameters }
      : {}),
    ...(typeof item.seed === "boolean" ? { supportsSeed: item.seed } : {}),
    ...(record(item.upscale_factor) &&
    typeof item.upscale_factor.min === "number" &&
    typeof item.upscale_factor.max === "number"
      ? {
          upscaleFactor: {
            min: item.upscale_factor.min,
            max: item.upscale_factor.max,
          },
        }
      : {}),
    ...(Array.isArray(item.creativity)
      ? {
          creativity: item.creativity.filter(
            (n): n is number => typeof n === "number" && Number.isInteger(n),
          ),
        }
      : {}),
    allowedPassthroughParameters: strings(item.allowed_passthrough_parameters),
    ...(typeof item.description === "string"
      ? { description: item.description }
      : {}),
    ...(record(item.pricing_skus)
      ? {
          pricingSkus: Object.fromEntries(
            Object.entries(item.pricing_skus).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === "string",
            ),
          ),
        }
      : {}),
  } satisfies Partial<PineVideoModelDescriptor>;
}

/**
 * The models OpenRouter takes audio or video for as a base64 data URL, which is
 * how a local file is sent. Every other model takes them only from a public
 * https:// link, and the catalog does not say so. Images work as data URLs
 * everywhere. Listed at
 * https://openrouter.ai/docs/api_reference/videos#reference-urls (2026-12-28).
 */
const OPENROUTER_LOCAL_MEDIA: ReadonlyMap<string, "audio" | "video"> = new Map([
  ["google/gemini-omni-1.1-flash", "video"],
  ["google/gemini-omni-1.2-flash", "video"],
  ["heygen/heygen-avatar-6", "audio"],
  ["heygen/heygen-avatar-6-turbo", "audio"],
  ["heygen/heygen-video-1", "audio"],
]);

function localFileInputs(id: string, accepted?: string[]): string[] {
  const media = OPENROUTER_LOCAL_MEDIA.get(id);
  return ["image", ...(media ? [media] : [])].filter(
    (type) => accepted?.includes(type) ?? true,
  );
}

export function parseVideoModels(value: unknown): PineVideoModelDescriptor[] {
  if (!record(value) || !Array.isArray(value.data))
    throw new Error("Invalid video model catalog.");
  const models = value.data.flatMap((item): PineVideoModelDescriptor[] => {
    if (
      !record(item) ||
      typeof item.id !== "string" ||
      !item.id ||
      typeof item.name !== "string"
    )
      return [];
    const described = describeVideoModel(item);
    return [
      {
        id: item.id,
        name: item.name,
        providerId: "openrouter",
        providerName: "OpenRouter",
        ...described,
        localFileInputs: localFileInputs(item.id, described.inputModalities),
      },
    ];
  });
  if (!models.length) throw new Error("Empty video model catalog.");
  return models.sort((a, b) => a.name.localeCompare(b.name));
}

/** Cached discovery stays in the agent process; no credentials reach the renderer. */
export async function videoModelDescriptors(
  agentDir: string,
  options: { force?: boolean } = {},
): Promise<PineVideoModelDescriptor[]> {
  const cached = caches.get(agentDir);
  if (!options.force && cached && cached.until > Date.now())
    return cached.models;
  const existing = pending.get(agentDir);
  if (existing) return existing;
  const load = async () => {
    const cachePath = path.join(agentDir, "video-models.json");
    let fallback = cached?.models ?? [];
    if (!fallback.length) {
      try {
        fallback = parseVideoModels(
          JSON.parse(await readFile(cachePath, "utf8")),
        );
      } catch {
        /* No valid disk cache yet. */
      }
    }
    try {
      const response = await fetch(`${VIDEO_ENDPOINT}/models`, {
        headers: pineIdentityHeaders({ provider: "openrouter" }),
        signal: AbortSignal.timeout(5_000),
        redirect: "error",
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(
          `Could not load video models (HTTP ${response.status}).`,
        );
      }
      const raw: unknown = await response.json();
      const models = parseVideoModels(raw);
      caches.set(agentDir, { models, until: Date.now() + 3_600_000 });
      try {
        await mkdir(agentDir, { recursive: true });
        await writeFile(cachePath, JSON.stringify(raw), { mode: 0o600 });
      } catch {
        /* In-memory catalog remains usable. */
      }
      return models;
    } catch (error) {
      caches.set(agentDir, { models: fallback, until: Date.now() + 60_000 });
      if (options.force) throw error;
      return fallback;
    }
  };
  const promise = load();
  pending.set(agentDir, promise);
  try {
    return await promise;
  } finally {
    pending.delete(agentDir);
  }
}
