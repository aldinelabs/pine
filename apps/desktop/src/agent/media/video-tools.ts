import { randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  defineTool,
  withFileMutationQueue,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import {
  generateVideoParams,
  validateVideoParameters,
  videoRequestBody,
} from "./video-parameters";
import {
  UI_PRESENT_FILE_TOOL_NAME,
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
} from "../../shared/agent";
import {
  downloadVideo,
  openRouterVideos,
  pollVideo,
  submitVideo,
  type VideoJobStatus,
  type VideoService,
} from "./openrouter-videos";
import { videoModelDescriptors, record } from "./video-models";
import type { MediaGenerationToolOptions } from "./tools";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../../shared/octavo";
import { octavoFailureMessage } from "../../shared/octavoErrors";
import { KEY_PLACEHOLDER } from "../octavoAccount";
import { OctavoServiceError } from "../octavoServices";

export const GENERATE_VIDEO_TOOL_NAME = "generate_video";
export const GET_VIDEO_GENERATION_TOOL_NAME = "get_video_generation";
export const LIST_VIDEO_MODELS_TOOL_NAME = "list_video_models";

const getParams = Type.Object(
  {
    job_id: Type.Optional(
      Type.String({
        pattern: "^[\\w-]{1,256}$",
        description:
          "ID of a saved video job to check and, once it is complete, download. Checking never submits or charges for a new generation. Omit to list this project's saved video jobs.",
      }),
    ),
  },
  { additionalProperties: false },
);

interface SavedJob {
  id: string;
  model: string;
  /** Whose model it is; absent for OpenRouter. */
  providerId?: string;
  target: string;
  status: VideoJobStatus["status"] | "submitting" | "submission_unknown";
  createdAt: string;
  error?: string;
  cost?: number;
  file?: { path: string; bytes: number; mimeType: string };
}

function result(text: string, details: Record<string, unknown>) {
  return { content: [{ type: "text" as const, text }], details };
}

export function createVideoTools(options: MediaGenerationToolOptions) {
  const directory =
    options.videoJobsDirectory ?? path.join(options.outputDirectory, "jobs");
  const filePath = (id: string) => {
    if (!/^[\w-]{1,256}$/u.test(id)) throw new Error("Invalid video job ID.");
    return path.join(directory, `${id}.json`);
  };
  const save = async (job: SavedJob) => {
    await mkdir(directory, { recursive: true });
    const target = filePath(job.id);
    await withFileMutationQueue(target, async () => {
      const temporary = `${target}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, JSON.stringify(job), { mode: 0o600 });
        await rename(temporary, target);
      } finally {
        await rm(temporary, { force: true });
      }
    });
  };
  const read = async (id: string): Promise<SavedJob> => {
    const value: unknown = JSON.parse(await readFile(filePath(id), "utf8"));
    if (
      !record(value) ||
      value.id !== id ||
      typeof value.target !== "string" ||
      typeof value.model !== "string" ||
      typeof value.status !== "string"
    )
      throw new Error("Invalid saved video job.");
    return value as unknown as SavedJob;
  };
  const signedIn = () => {
    const octavo = options.octavo?.();
    if (!octavo)
      throw new Error(octavoFailureMessage({ problem: "signed_out" }));
    return octavo;
  };
  const serviceOf = async (providerId?: string): Promise<VideoService> => {
    if (providerId === OCTAVO_ACCOUNT_PROVIDER_ID) {
      const octavo = signedIn();
      return {
        name: "Octavo",
        endpoint: `${octavo.baseUrl}/videos`,
        apiKey: KEY_PLACEHOLDER,
        fetch: octavo.mediaFetch,
      };
    }
    const key = (await options.resolveApiKey())?.trim();
    if (!key)
      throw new Error(
        "Video generation is unavailable because OpenRouter is not configured. Ask the user to add an OpenRouter API key, sign in with OpenRouter, or pick another video model in Pine's model settings, then try again.",
      );
    return openRouterVideos(key);
  };
  const openRouterModels = () =>
    videoModelDescriptors(options.videoAgentDir ?? directory, { force: true });
  const finish = async (
    saved: SavedJob,
    service: VideoService,
    signal?: AbortSignal,
  ) => {
    if (saved.file) {
      const target = await options.authorizeWrite(saved.target);
      try {
        const info = await stat(target);
        if (info.isFile() && info.size === saved.file.bytes)
          return result(
            `Video saved to ${target}. Call ${UI_PRESENT_FILE_TOOL_NAME} to show it and, if it is a deliverable, submit it with ${UI_SUBMIT_ARTIFACT_TOOL_NAME}.`,
            { ...saved, files: [saved.file] },
          );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    const job = await pollVideo(saved.id, { service, signal });
    Object.assign(saved, job);
    await save(saved);
    if (job.status === "completed") {
      const target = await options.authorizeWrite(saved.target);
      saved.file = await withFileMutationQueue(target, () =>
        downloadVideo(job.id, target, { service, signal }),
      );
      await save(saved);
      return result(
        `Video saved to ${saved.file.path}. Call ${UI_PRESENT_FILE_TOOL_NAME} to show it and, if it is a deliverable, submit it with ${UI_SUBMIT_ARTIFACT_TOOL_NAME}.`,
        { ...saved, files: [saved.file] },
      );
    }
    if (
      job.status === "failed" ||
      job.status === "cancelled" ||
      job.status === "expired"
    ) {
      throw new Error(
        `Video ${job.id}: ${job.status}${job.error ? ` — ${job.error}` : ""}.`,
      );
    }
    return result(
      `Video ${job.id}: ${job.status}${job.error ? ` — ${job.error}` : ""}. ${job.status === "pending" || job.status === "in_progress" ? `Check it again with ${GET_VIDEO_GENERATION_TOOL_NAME} and this job_id; do not submit again.` : ""}`,
      { ...saved },
    );
  };
  return [
    defineTool({
      name: GENERATE_VIDEO_TOOL_NAME,
      label: "Generate Video",
      description:
        "Generate, edit, extend or upscale one MP4 video on the video model selected in Pine's settings; with previous_job_id, the original job's model is kept. Call list_video_models first to see what the model supports. The call submits one billable job, may cost money, and is reviewed like other privileged actions unless the permission mode is YOLO. It waits up to ten minutes for the result and saves the MP4. Interrupting it stops only the local wait, not the generation in the cloud: resume with get_video_generation and never submit an interrupted job again.",
      parameters: generateVideoParams,
      prepareArguments: (args) => args as Static<typeof generateVideoParams>,
      executionMode: "sequential",
      execute: async (toolCallId, params, signal, onUpdate) => {
        const previous = params.previous_job_id
          ? await read(params.previous_job_id)
          : undefined;
        const selection = previous
          ? { modelId: previous.model, providerId: previous.providerId }
          : await options.videoModelSelection?.();
        const service = await serviceOf(selection?.providerId);
        if (
          previous &&
          (await pollVideo(previous.id, { service, signal })).status !==
            "completed"
        )
          throw new Error(
            "previous_job_id must name a completed video job. Check its status with get_video_generation.",
          );
        const modelId = selection?.modelId;
        if (!modelId)
          throw new Error(
            "Choose a video generation model in Pine settings first: no video model is selected. Ask the user to pick one, then try again.",
          );
        const viaOctavo = selection.providerId === OCTAVO_ACCOUNT_PROVIDER_ID;
        const model = viaOctavo
          ? await signedIn().find("video", modelId)
          : (await openRouterModels()).find((item) => item.id === modelId);
        if (!model)
          throw new Error(
            "The video model selected in Pine's settings is unavailable. Ask the user to choose another one there, then try again.",
          );
        validateVideoParameters(params, model);
        const requested =
          params.output_path?.trim() ||
          path.join(options.outputDirectory, `video-${randomUUID()}.mp4`);
        const target = await options.authorizeWrite(
          path.resolve(
            options.cwd,
            path.extname(requested) ? requested : `${requested}.mp4`,
          ),
        );
        if (path.extname(target).toLowerCase() !== ".mp4")
          throw new Error(
            "output_path must end in .mp4, because the video is saved as MP4.",
          );
        if (options.getApprovalMode() !== "YOLO") {
          const gate = options.getGate();
          if (!gate)
            throw new Error(
              "Pine cannot ask for approval of video generation in this session, so nothing was submitted.",
            );
          const decision = await gate.reviewPrivilegedCall({
            toolCallId,
            toolName: GENERATE_VIDEO_TOOL_NAME,
            subject: `${model.name}: ${params.prompt ?? "Input media generation"}`,
            description: `Generate a video with ${model.name}`,
            evidence: `Sends the prompt and supplied media to ${viaOctavo ? `Octavo and uses ${model.isTest ? "the test model's own limit" : "the Aldine Account's Octavo allowance or Usage Credits"}` : "OpenRouter and may cost money"}. Parameters: ${JSON.stringify({ task: params.task, duration: params.duration, resolution: params.resolution, quality: params.quality, aspect_ratio: params.aspect_ratio, size: params.size, generate_audio: params.generate_audio, seed: params.seed, previous_job_id: params.previous_job_id, upscale_factor: params.upscale_factor, creativity: params.creativity, provider: params.provider, frameCount: params.frame_images?.length ?? Number(!!params.first_frame) + Number(!!params.last_frame), referenceCount: params.input_references?.length ?? 0 })}. Stopping local waiting does not cancel cloud billing.`,
            signal,
          });
          if (decision.kind === "deny")
            throw new Error(
              decision.reason ??
                "Video generation was denied; nothing was submitted.",
            );
        }
        const body = await videoRequestBody(params, modelId, options, signal);
        signal?.throwIfAborted();
        const intent: SavedJob = {
          id: `request-${randomUUID()}`,
          model: modelId,
          ...(viaOctavo ? { providerId: OCTAVO_ACCOUNT_PROVIDER_ID } : {}),
          target,
          status: "submitting",
          createdAt: new Date().toISOString(),
        };
        // Persist before the billable call. If its response is lost, do not pretend it is safe to retry.
        await save(intent);
        let job: VideoJobStatus;
        try {
          job = await submitVideo(body, { service, signal });
        } catch (error) {
          if (error instanceof OctavoServiceError && error.refused) {
            await rm(filePath(intent.id), { force: true });
            throw error;
          }
          intent.status = "submission_unknown";
          await save(intent);
          throw new Error(
            `Pine could not confirm the video submission, so it may already be billed. Do not submit again on your own; ask the user to check their ${service.name} usage first. Local request: ${intent.id}. ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        const saved: SavedJob = { ...intent, ...job };
        try {
          await save(saved);
          await rm(filePath(intent.id), { force: true });
        } catch (error) {
          throw new Error(
            `Video was submitted as ${job.id}, but Pine could not persist its state. Do not resubmit; keep this job ID for recovery. ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        onUpdate?.(
          result(
            `Video submitted: ${job.id}. Waiting for generation; stopping does not cancel the cloud job.`,
            { ...saved },
          ),
        );
        try {
          const deadline = Date.now() + 10 * 60_000;
          while (true) {
            const response = await finish(saved, service, signal);
            onUpdate?.(response);
            if (saved.status !== "pending" && saved.status !== "in_progress")
              return response;
            if (Date.now() >= deadline) return response;
            await delay(30_000, undefined, { signal });
          }
        } catch (error) {
          throw new Error(
            `Video job ${job.id} remains saved. Use ${GET_VIDEO_GENERATION_TOOL_NAME} with job_id "${job.id}" to resume without a new charge. ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      },
    }),
    defineTool({
      name: LIST_VIDEO_MODELS_TOOL_NAME,
      label: "Inspect Video Models",
      description:
        "List the video models of the user's services with their capabilities, and the model selected in Pine's settings. Call it before generate_video. For each model it gives the kinds of input it takes (inputModalities), the kinds it requires (requiredInputModalities) and those that can be local files (localFileInputs; other audio and video needs a public https:// link), its tasks, frame types, durations, resolutions, qualities, aspect ratios and sizes, whether sound is generated and can be turned off, seed support, upscaling controls, allowed provider option keys, and pricing. A field that is missing is unknown, not guaranteed either way. The catalog does not cover how many inputs a model takes and their length limits, whether it uses frames and references together, which models accept previous_job_id, or provider slugs; those follow the provider's documentation.",
      parameters: Type.Object({}, { additionalProperties: false }),
      prepareArguments: () => ({}),
      executionMode: "sequential",
      execute: async () => {
        const octavo = options.octavo?.();
        await octavo?.refresh();
        const offered = octavo?.models.video ?? [];
        const models = [
          ...offered,
          ...(await openRouterModels().catch((error: unknown) => {
            if (offered.length === 0) throw error;
            return [];
          })),
        ];
        const selection = await options.videoModelSelection?.();
        const details = {
          selectedModelId: selection?.modelId,
          selectedProviderId: selection?.providerId,
          models,
        };
        return result(JSON.stringify(details), details);
      },
    }),
    defineTool({
      name: GET_VIDEO_GENERATION_TOOL_NAME,
      label: "Check Video Generation",
      description:
        "List this project's saved video jobs, or check one by job_id and download it once it is complete. It never submits a generation. Use it after an interruption, timeout or restart, and check a pending job about every 30 seconds. A job with status submission_unknown may already be billed: never submit it again on your own; tell the user and let them check their usage with the service that ran it.",
      parameters: getParams,
      prepareArguments: (args) => args as Static<typeof getParams>,
      executionMode: "sequential",
      execute: async (_toolCallId, params, signal) => {
        if (!params.job_id) {
          let names: string[];
          try {
            names = await readdir(directory);
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
            names = [];
          }
          const jobs = await Promise.all(
            names
              .filter((name) => name.endsWith(".json"))
              .map((name) => read(name.slice(0, -5))),
          );
          return result(JSON.stringify(jobs), { jobs });
        }
        const saved = await read(params.job_id);
        if (saved.id.startsWith("request-"))
          return result(JSON.stringify(saved), { ...saved });
        return finish(saved, await serviceOf(saved.providerId), signal);
      },
    }),
  ];
}
