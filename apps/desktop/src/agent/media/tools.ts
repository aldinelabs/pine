import {
  createVideoTools,
  GENERATE_VIDEO_TOOL_NAME,
  GET_VIDEO_GENERATION_TOOL_NAME,
  LIST_VIDEO_MODELS_TOOL_NAME,
} from "./video-tools";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  AssistantImages,
  ImageApi,
  ImagesContext,
  ImagesInputContent,
  ImageContent,
  ImageModel,
} from "@earendil-works/pi-ai";
import {
  defineTool,
  withFileMutationQueue,
  type AgentToolResult,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import type { PineApprovalMode } from "../../shared/agent";
import {
  UI_PRESENT_FILE_TOOL_NAME,
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
} from "../../shared/agent";
import type { ToolGate } from "../gate";
import type {
  PineImageModelSelection,
  PineVideoModelSelection,
} from "../../shared/models";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../../shared/octavo";
import { octavoFailureMessage } from "../../shared/octavoErrors";
import type { OctavoServices } from "../octavoServices";
import { KEY_PLACEHOLDER } from "../octavoAccount";
import {
  DEFAULT_IMAGE_MODEL_ID,
  IMAGE_MODEL_PROVIDER_ID,
  imageModel,
  pineImagesModels,
  usesChatGptSubscription,
} from "./models";
import {
  PROTECTED_BODY_FIELDS,
  generateImagesViaEndpoint,
  isImagesEndpointRedirect,
} from "./openrouter-images-endpoint";
import {
  imageReferenceUrl,
  resolveImageReference as resolveImageReferenceInput,
  type ImageReferenceInput,
} from "./image-input";

export const ACTIVATE_MEDIA_GENERATION_TOOL_NAME =
  "activate_media_generation" as const;
export const GENERATE_IMAGE_TOOL_NAME = "generate_image" as const;

/**
 * Media tools stay hidden until `activate_media_generation` runs.
 */
export const MEDIA_GENERATION_DYNAMIC_TOOL_NAMES = [
  GENERATE_IMAGE_TOOL_NAME,
  GENERATE_VIDEO_TOOL_NAME,
  LIST_VIDEO_MODELS_TOOL_NAME,
  GET_VIDEO_GENERATION_TOOL_NAME,
] as const;

const MAX_PROMPT_LENGTH = 8_000;

const IMAGE_FILE_EXTENSIONS: Record<string, string> = {
  "image/avif": "avif",
  "image/bmp": "bmp",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
  "image/webp": "webp",
};

const ACTIVATION_GUIDANCE = `Media generation is active for this session.

## Videos

- Call ${LIST_VIDEO_MODELS_TOOL_NAME} first to see the video model selected in Pine's settings and what it supports. ${GENERATE_VIDEO_TOOL_NAME} always runs on that model, except that previous_job_id continues on the original job's model.
- Use only the capabilities the selected model lists. Provider option keys come from the model's allowedPassthroughParameters.
- After an interruption or timeout, call ${GET_VIDEO_GENERATION_TOOL_NAME} to list saved jobs or resume one by job_id instead of submitting again. Stopping the local wait does not cancel generation or billing in the cloud.
- Save the MP4 in a folder shared with Pine, call ${UI_PRESENT_FILE_TOOL_NAME} to show it and, if it is a deliverable, submit it with ${UI_SUBMIT_ARTIFACT_TOOL_NAME}.

## Images

- Write the ${GENERATE_IMAGE_TOOL_NAME} prompt in the language the user is using unless another language serves the image better. Give each version the user agreed to its own call instead of stacking contradictory instructions in one prompt.
- The image model is the user's choice: every call runs on the model they picked in Pine's settings, and ${GENERATE_IMAGE_TOOL_NAME} has no model argument. Use parameters only for model-specific options the user asked for.`;

function textResult(
  text: string,
  details: Record<string, unknown>,
): AgentToolResult<Record<string, unknown>> {
  return { content: [{ type: "text", text }], details };
}

function extensionFor(mimeType: string): string {
  return IMAGE_FILE_EXTENSIONS[mimeType.trim().toLowerCase()] ?? "png";
}

function parameterRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : {};
}

function imageFileName(sequence: number): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/gu, "")
    .replace(/\..+$/u, "");
  const suffix = randomUUID().slice(0, 8);
  return `image-${stamp}-${suffix}${sequence > 1 ? `-${sequence}` : ""}`;
}

function withExtension(filePath: string, extension: string): string {
  return path.extname(filePath) ? filePath : `${filePath}.${extension}`;
}

function withSequence(filePath: string, sequence: number): string {
  if (sequence <= 1) return filePath;
  const extension = path.extname(filePath);
  return `${filePath.slice(0, filePath.length - extension.length)}-${sequence}${extension}`;
}

export interface GenerateImageRequest {
  /** OpenRouter API key, or the ChatGPT access token for subscription models. */
  apiKey: string;
  input?: readonly ImagesInputContent[];
  model: ImageModel<ImageApi>;
  prompt: string;
  parameters?: Record<string, unknown>;
  /** Replaces the global fetch, for a service that signs its own requests. */
  fetch?: typeof globalThis.fetch;
  signal?: AbortSignal;
}

export interface MediaGenerationToolOptions {
  /** Records activation and exposes the hidden media tools for this session. */
  activateMediaGeneration?: () => void;
  /** Project root used to resolve relative output paths. */
  cwd: string;
  getApprovalMode(): PineApprovalMode;
  getGate(): ToolGate | null;
  /** Resolves the OpenRouter credential; undefined when it is not configured. */
  resolveApiKey(): Promise<string | undefined>;
  /**
   * Resolves the ChatGPT (OpenAI Codex) access token through Pi, which also
   * refreshes it; undefined when the user has not signed in.
   */
  resolveChatGptAccessToken?: () => Promise<string | undefined>;
  /** Media models selected by the user in settings, never by the tool. */
  imageModelSelection?: () =>
    | Promise<PineImageModelSelection | undefined>
    | PineImageModelSelection
    | undefined;
  videoModelSelection?: () =>
    | Promise<PineVideoModelSelection | undefined>
    | PineVideoModelSelection
    | undefined;
  /** Octavo's image and video models; undefined while signed out. */
  octavo?: () => OctavoServices | undefined;
  /** Agent-owned catalog cache and project-owned durable job directory. */
  videoAgentDir?: string;
  videoJobsDirectory?: string;
  /** Local audio/video reads pass through the project's file-access policy. */
  readVideoReferenceFile?: (target: string) => Promise<Uint8Array>;
  /** Directory that receives generated files when output_path is omitted. */
  outputDirectory: string;
  /** Authorizes (and canonicalizes) a project write target. */
  authorizeWrite(targetPath: string): Promise<string>;
  /** Resolves a local path, HTTP(S) URL, or data URL into image content. */
  resolveImageReference?: (
    reference: string,
    signal?: AbortSignal,
  ) => Promise<ImageContent>;
  /** Injectable image generation, used by tests. */
  generateImages?: (request: GenerateImageRequest) => Promise<AssistantImages>;
}

/**
 * OpenRouter serves image models on two transports: chat models that emit an
 * image alongside their text answer use `chat/completions`, while pure image
 * models are only reachable on the dedicated `/api/v1/images` endpoint. Pi
 * 0.85.1 implements the first one, so Pine routes by the catalog's declared
 * output modalities instead of waiting for a Pi release.
 */
export function imageTransportFor(
  model: ImageModel<ImageApi>,
): "chat" | "images" {
  return model.output.includes("text") ? "chat" : "images";
}

/**
 * Default generation path: ChatGPT subscription models run through Pi's image
 * interface with their own provider; OpenRouter models keep their transport
 * routing.
 */
export async function generateImagesForModel(
  request: GenerateImageRequest,
): Promise<AssistantImages> {
  if (!usesChatGptSubscription(request.model)) {
    return generateImagesWithOpenRouter(request);
  }
  return pineImagesModels().generateImages(
    request.model,
    { input: [...(request.input ?? [{ type: "text", text: request.prompt }])] },
    {
      apiKey: request.apiKey,
      ...(request.parameters ? { parameters: request.parameters } : {}),
      ...(request.signal ? { signal: request.signal } : {}),
    },
  );
}

export async function generateImagesWithOpenRouter(
  request: GenerateImageRequest,
): Promise<AssistantImages> {
  const input = request.input ?? [{ type: "text", text: request.prompt }];
  if (imageTransportFor(request.model) === "images") {
    return generateImagesViaEndpoint({ ...request, input });
  }

  const context: ImagesContext = {
    input: [...input],
  };
  const result = await pineImagesModels().generateImages(
    request.model,
    context,
    {
      apiKey: request.apiKey,
      onPayload: (payload: unknown) =>
        mergeImageParameters(payload, request.parameters),
      ...(request.signal ? { signal: request.signal } : {}),
    },
  );
  // Models can be reclassified upstream without a Pi release; when OpenRouter
  // answers that the model lives on the image API, retry there once.
  if (isImagesEndpointRedirect(result.errorMessage)) {
    return generateImagesViaEndpoint({ ...request, input });
  }
  return result;
}

/**
 * Merges model-specific options into the OpenRouter request body. The prompt
 * frame itself (messages, model, stream) stays under Pine's control.
 */
export function mergeImageParameters(
  payload: unknown,
  parameters: Record<string, unknown> | undefined,
): unknown {
  if (!parameters) return payload;
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return payload;
  }
  const body = { ...(payload as Record<string, unknown>) };
  for (const [key, value] of Object.entries(parameters)) {
    if (PROTECTED_BODY_FIELDS.has(key)) continue;
    body[key] = value;
  }
  return body;
}

const emptyParams = Type.Object({}, { additionalProperties: false });

const generateImageParams = Type.Object(
  {
    input_references: Type.Optional(
      Type.Array(
        Type.Union([
          Type.String({
            description:
              "The exact local image path from the current <pine_attachments> block, an HTTP(S) image URL, or a base64 data URL.",
            maxLength: 4_096,
          }),
          Type.Object(
            {
              image_url: Type.Object(
                {
                  url: Type.String({ minLength: 1, maxLength: 16_777_216 }),
                },
                { additionalProperties: false },
              ),
              type: Type.Literal("image_url"),
            },
            { additionalProperties: false },
          ),
        ]),
        {
          description:
            "Reference images for image-to-image generation, sent in the given order. Pass every intended reference here: describing an attached image in the prompt does not send it. The selected model must accept image input.",
        },
      ),
    ),
    prompt: Type.String({
      description:
        "A complete description of the image that works without the conversation: subject, setting, composition, style or medium, lighting, palette, and the exact text of anything that must appear in the image.",
      minLength: 1,
      maxLength: MAX_PROMPT_LENGTH,
    }),
    parameters: Type.Optional(
      Type.Record(Type.String(), Type.Unknown(), {
        description:
          "Extra request fields for model-specific options, such as size, quality, aspect_ratio, n, background or output_format, passed through unchanged. A model that does not support a field may ignore or reject it. model, prompt, messages, modalities, input_references and stream cannot be set here.",
      }),
    ),
    output_path: Type.Optional(
      Type.String({
        description:
          "Where to save the image; set it when the user should keep or open the image. A relative path resolves against the project root, and the path must be inside a folder shared with Pine. When omitted, the image goes to this project's Pine temporary directory, which does not appear in Pine's file tree and which the user cannot browse. When the model returns several images, later files get a numeric suffix.",
        maxLength: 4_096,
      }),
    ),
  },
  { additionalProperties: false },
);

function createActivateTool(options: MediaGenerationToolOptions) {
  return defineTool({
    name: ACTIVATE_MEDIA_GENERATION_TOOL_NAME,
    label: "Activate Media Generation",
    description:
      "Enable Pine's image and video generation tools for this session and return instructions for using them. Call it once when the user asks for a picture, illustration, logo, mockup, video, animation or any other image, including a diagram they want rendered as an image; then call " +
      GENERATE_IMAGE_TOOL_NAME +
      " for images or " +
      GENERATE_VIDEO_TOOL_NAME +
      " for videos. Do not call it for diagrams, charts or icons that are better made as code.",
    promptSnippet: "Enable image and video generation when the user wants one",
    parameters: emptyParams,
    prepareArguments: () => ({}),
    executionMode: "sequential",
    execute: () => {
      options.activateMediaGeneration?.();
      return Promise.resolve(
        textResult(ACTIVATION_GUIDANCE, {
          activatedToolNames: [...MEDIA_GENERATION_DYNAMIC_TOOL_NAMES],
        }),
      );
    },
  });
}

function createGenerateImageTool(options: MediaGenerationToolOptions) {
  return defineTool({
    name: GENERATE_IMAGE_TOOL_NAME,
    label: "Generate Image",
    description:
      "Generate images from a text prompt and optional reference images with the image model the user picked in Pine's settings, and save them as files. The call sends the prompt to an outside service and may cost money or use the user's ChatGPT plan allowance, so it is reviewed like other privileged actions unless the permission mode is YOLO. Every image costs money or allowance, so make one image for each picture the user needs. Do not generate alternatives of the same picture, whether through n or further calls, to compare them or pick the best unless the user asked for several versions. When alternatives are needed or would clearly help, first ask the user, with ask_user_question when available, and say how many you would make and that each one adds to the cost. If you cannot ask, make one. Pine does not open the files, and generated images do not enter the conversation. When the user should look at an image, save it into a folder shared with Pine (see output_path), call " +
      UI_PRESENT_FILE_TOOL_NAME +
      " on that path and, if it is a deliverable, submit it with " +
      UI_SUBMIT_ARTIFACT_TOOL_NAME +
      "; opening a copy in the temporary directory needs an approval, so avoid it. Tell the user what you created and the path where you kept it.",
    promptSnippet:
      "Generate images from a prompt with the image model the user picked and save them as files",
    parameters: generateImageParams,
    prepareArguments: (args) => args as Static<typeof generateImageParams>,
    executionMode: "sequential",
    execute: async (toolCallId, params, signal) => {
      const selection = await options.imageModelSelection?.();
      const selectedModelId =
        selection?.modelId.trim() || DEFAULT_IMAGE_MODEL_ID;
      const selectedProviderId = selection?.modelId.trim()
        ? selection.providerId
        : IMAGE_MODEL_PROVIDER_ID;
      const viaOctavo = selectedProviderId === OCTAVO_ACCOUNT_PROVIDER_ID;
      const octavo = viaOctavo ? options.octavo?.() : undefined;
      if (viaOctavo && !octavo) {
        throw new Error(octavoFailureMessage({ problem: "signed_out" }));
      }
      const isTestModel = octavo
        ? (await octavo.find("image", selectedModelId))?.isTest === true
        : false;
      const model = octavo
        ? await octavo.imageModel(selectedModelId)
        : imageModel(selectedModelId, selectedProviderId);
      if (!model) {
        throw new Error(
          `The image model "${selectedModelId}" picked in Pine's settings is not in Pine's image catalog. Ask the user to pick another image model in Pine's settings, then try again.`,
        );
      }
      const subscription = usesChatGptSubscription(model);

      const apiKey = subscription
        ? (await options.resolveChatGptAccessToken?.())?.trim()
        : viaOctavo
          ? KEY_PLACEHOLDER
          : (await options.resolveApiKey())?.trim();
      if (!apiKey) {
        throw new Error(
          subscription
            ? "Image generation through ChatGPT is unavailable because Pine is not signed in to OpenAI Codex. Ask the user to sign in to OpenAI Codex under Pine Settings › Models › Manage providers and models, or pick another image model, then try again."
            : "Image generation is unavailable because OpenRouter is not configured. Ask the user to add an OpenRouter API key, sign in with OpenRouter, or pick another image model in Pine's model settings, then try again.",
        );
      }

      const references = (params.input_references ??
        []) as ImageReferenceInput[];
      if (references.length > 0 && !model.input.includes("image")) {
        throw new Error(
          `${model.name} does not accept image input. Retry without input_references, or ask the user to pick an image model that accepts images in Pine's settings.`,
        );
      }

      if (options.getApprovalMode() !== "YOLO") {
        const gate = options.getGate();
        if (!gate) {
          throw new Error(
            "Pine cannot ask for approval of image generation in this session, so no image was generated.",
          );
        }
        const decision = await gate.reviewPrivilegedCall({
          toolCallId,
          toolName: GENERATE_IMAGE_TOOL_NAME,
          subject: `${model.name}: ${params.prompt}`,
          description: subscription
            ? `Generate an image with ${model.name} on the ChatGPT subscription`
            : `Generate an image with ${model.name}`,
          evidence: subscription
            ? "This sends the prompt to ChatGPT, outside Pine's project sandbox, and uses the ChatGPT plan's Codex usage instead of money."
            : viaOctavo
              ? `This sends the prompt to Octavo, outside Pine's project sandbox, and uses ${isTestModel ? "the test model's own limit" : "the Aldine Account's Octavo allowance or Usage Credits"}.`
              : "This sends the prompt to OpenRouter's image API, outside Pine's project sandbox, and the request may cost money.",
          signal,
        });
        if (decision.kind === "deny") {
          throw new Error(
            decision.reason ?? "Image generation was denied; nothing was sent.",
          );
        }
      }
      if (signal?.aborted) throw new Error("aborted");

      const generate = options.generateImages ?? generateImagesForModel;
      const resolveReference =
        options.resolveImageReference ??
        ((reference: string, referenceSignal?: AbortSignal) =>
          resolveImageReferenceInput(reference, {
            cwd: options.cwd,
            ...(referenceSignal ? { signal: referenceSignal } : {}),
          }));
      const result = await generate({
        apiKey,
        model,
        prompt: params.prompt,
        ...(octavo ? { fetch: octavo.mediaFetch } : {}),
        ...(references.length > 0
          ? {
              input: [
                { text: params.prompt, type: "text" as const },
                ...(await Promise.all(
                  references.map(async (reference) => {
                    const value = imageReferenceUrl(reference);
                    return resolveReference(value, signal);
                  }),
                )),
              ],
            }
          : {}),
        ...(params.parameters
          ? { parameters: parameterRecord(params.parameters) }
          : {}),
        ...(signal ? { signal } : {}),
      });
      if (result.stopReason === "aborted") throw new Error("aborted");
      if (result.stopReason === "error") {
        throw new Error(
          result.errorMessage ?? "Image generation failed without a message.",
        );
      }

      // ChatGPT reports the image model it actually ran (it picks its newest).
      const modelLabel =
        subscription && result.model && result.model !== model.id
          ? `${model.name} (${result.model}, ChatGPT subscription)`
          : model.name;
      const images = result.output.filter(
        (part): part is { type: "image"; data: string; mimeType: string } =>
          part.type === "image",
      );
      const modelText = result.output
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n")
        .trim();
      if (images.length === 0) {
        throw new Error(
          `${modelLabel} returned no image${modelText ? `: ${modelText}` : "."}`,
        );
      }

      const baseDirectory = options.outputDirectory;
      const requestedOutput = params.output_path?.trim();
      const files: { path: string; mimeType: string; bytes: number }[] = [];
      for (const [index, image] of images.entries()) {
        const extension = extensionFor(image.mimeType);
        const requestedTarget = requestedOutput
          ? withSequence(
              withExtension(
                path.isAbsolute(requestedOutput)
                  ? requestedOutput
                  : path.resolve(options.cwd, requestedOutput),
                extension,
              ),
              index + 1,
            )
          : path.join(
              baseDirectory,
              `${imageFileName(index + 1)}.${extension}`,
            );
        const target = await options.authorizeWrite(requestedTarget);
        const bytes = Buffer.from(image.data, "base64");
        await mkdir(path.dirname(target), { recursive: true });
        await withFileMutationQueue(target, () =>
          writeFile(target, bytes, { mode: 0o600 }),
        );
        files.push({
          bytes: bytes.byteLength,
          mimeType: image.mimeType,
          path: target,
        });
      }

      const list = files
        .map(
          (file) =>
            `- ${file.path} (${file.mimeType}, ${Math.round(file.bytes / 1024)} KB)`,
        )
        .join("\n");
      const summary = [
        `Generated ${files.length} image${files.length === 1 ? "" : "s"} with ${modelLabel}:`,
        list,
        ...(modelText ? [`\n${modelLabel} also returned:\n${modelText}`] : []),
        `\nPine does not open generated images. To show one to the user, save or copy it into a folder shared with Pine, call ${UI_PRESENT_FILE_TOOL_NAME} on that path and, if it is a deliverable, submit it with ${UI_SUBMIT_ARTIFACT_TOOL_NAME}.`,
      ]
        .filter(Boolean)
        .join("\n");
      return textResult(summary, {
        files,
        model: model.id,
        ...(subscription
          ? { generatedBy: result.model, subscription: "chatgpt" }
          : {}),
        ...(params.parameters ? { parameters: params.parameters } : {}),
        prompt: params.prompt,
        // Not sent to the model: the usage report counts it.
        providerId: result.provider,
        ...(result.usage ? { usage: result.usage } : {}),
        ...(result.responseId ? { responseId: result.responseId } : {}),
      });
    },
  });
}

/**
 * Builds the media generation tools. The activator is always visible; the
 * generation tools are registered up front and become active only after
 * activation, so their schemas and prompt guidance stay out of context until
 * the session actually needs them.
 */
export function createMediaGenerationToolDefinitions(
  options: MediaGenerationToolOptions,
): ToolDefinition[] {
  if (!options.activateMediaGeneration) return [];
  return [
    createActivateTool(options),
    createGenerateImageTool(options),
    ...createVideoTools(options),
  ];
}
