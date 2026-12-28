import { describe, expect, it, vi } from "vitest";
import { validateVideoParameters, videoRequestBody } from "../video-parameters";
import { parseVideoModels } from "../video-models";
import type { MediaGenerationToolOptions } from "../tools";

const model = parseVideoModels({
  data: [
    {
      id: "test",
      name: "Test",
      supported_durations: [4, 8],
      supported_resolutions: ["720p"],
      supported_aspect_ratios: ["16:9"],
      supported_sizes: ["1280x720"],
      supported_frame_images: ["first_frame", "last_frame"],
      generate_audio: true,
      seed: true,
      allowed_passthrough_parameters: ["negativePrompt"],
      upscale_factor: { min: 1.5, max: 3 },
      creativity: [0, 1],
    },
  ],
})[0];
const entry = (id: string, fields: Record<string, unknown> = {}) =>
  parseVideoModels({ data: [{ id, name: "Model", ...fields }] })[0];
const inputs = (...types: string[]) => types.map((type) => ({ type }));
const videoUrl = (url: string) => ({
  type: "video_url" as const,
  video_url: { url },
});
const audioUrl = (url: string) => ({
  type: "audio_url" as const,
  audio_url: { url },
});
const clip = videoUrl("https://example.com/clip.mp4");

const options = {
  cwd: "/project",
  resolveImageReference: vi.fn((value: string) =>
    Promise.resolve({
      type: "image" as const,
      mimeType: "image/png",
      data: Buffer.from(value).toString("base64"),
    }),
  ),
  readVideoReferenceFile: vi.fn(() => Promise.resolve(Buffer.from("media"))),
} as unknown as MediaGenerationToolOptions;

describe("video capabilities", () => {
  it("maps both frames in order and preserves zero/false and provider options", async () => {
    const params = {
      prompt: "Move",
      first_frame: "start.png",
      last_frame: "end.png",
      seed: 0,
      generate_audio: false,
      size: "1280x720",
      provider: {
        options: {
          "google-vertex": { parameters: { negativePrompt: "blur" } },
        },
      },
    };
    validateVideoParameters(params, model);
    const body = await videoRequestBody(params, "test", options);
    expect(body).toMatchObject({
      seed: 0,
      generate_audio: false,
      size: "1280x720",
      provider: params.provider,
      frame_images: [
        { frame_type: "first_frame" },
        { frame_type: "last_frame" },
      ],
    });
    expect(body).not.toHaveProperty("first_frame");
    expect(body).not.toHaveProperty("output_path");
  });
  it("accepts OpenRouter frame_images without requiring text", async () => {
    const params = {
      frame_images: [
        {
          type: "image_url" as const,
          frame_type: "last_frame" as const,
          image_url: { url: "end.png" },
        },
      ],
    };
    validateVideoParameters(params, model);
    const body = await videoRequestBody(params, "test", options);
    expect(body).toMatchObject({
      frame_images: [{ type: "image_url", frame_type: "last_frame" }],
    });
    expect(body).not.toHaveProperty("prompt");
  });
  it("preserves mixed reference order and reads local files through the policy callback", async () => {
    const body = await videoRequestBody(
      {
        prompt: "Match these",
        input_references: [
          "style.png",
          { type: "audio_url", audio_url: { url: "sound.mp3" } },
          { type: "video_url", video_url: { url: "clip.mp4" } },
          {
            type: "video_url",
            video_url: { url: "https://example.com/reference.mp4" },
          },
        ],
      },
      "test",
      options,
    );
    expect(body).toMatchObject({
      input_references: [
        { type: "image_url" },
        {
          type: "audio_url",
          audio_url: { url: "data:audio/mpeg;base64,bWVkaWE=" },
        },
        {
          type: "video_url",
          video_url: { url: "data:video/mp4;base64,bWVkaWE=" },
        },
        {
          type: "video_url",
          video_url: { url: "https://example.com/reference.mp4" },
        },
      ],
    });
    expect(options.readVideoReferenceFile).toHaveBeenCalledWith(
      "/project/clip.mp4",
    );
  });
  it("forwards continuation and upscaling controls", async () => {
    const params = {
      previous_job_id: "job-1",
      upscale_factor: 2,
      creativity: 0,
    };
    validateVideoParameters(params, model);
    expect(await videoRequestBody(params, "test", options)).toMatchObject(
      params,
    );
  });
  it("rejects unsupported tail frames before submission", () => {
    expect(() =>
      validateVideoParameters(
        { prompt: "Move", last_frame: "end.png" },
        { ...model, supportedFrameImages: ["first_frame"] },
      ),
    ).toThrow("last_frame");
  });
  it.each([
    { first_frame: "start.png", frame_images: [] },
    { prompt: "Move", size: "1280x720", resolution: "720p" },
    { prompt: "Move", upscale_factor: 10 },
    { prompt: "Move", creativity: 4 },
    {},
  ])("rejects conflicting or unsupported controls: %j", (params) => {
    expect(() => validateVideoParameters(params, model)).toThrow();
  });
  it("does not bypass local reference access checks", async () => {
    await expect(
      videoRequestBody(
        {
          input_references: [
            { type: "video_url", video_url: { url: "/private/clip.mp4" } },
          ],
        },
        "test",
        {
          ...options,
          readVideoReferenceFile: () => Promise.reject(new Error("Denied")),
        },
      ),
    ).rejects.toThrow("Denied");
  });
});

describe("video input modalities", () => {
  const all = entry("test/all", {
    supported_durations: [-1, 4],
    supported_tasks: ["generate", "edit", "extend"],
    supported_qualities: ["low", "high"],
    required_input_modalities: ["text"],
    input_modalities: inputs("text", "image", "video", "audio"),
  });

  it("sends the task, quality and automatic duration", async () => {
    const params = {
      prompt: "Make it snow",
      task: "edit" as const,
      quality: "high",
      duration: -1,
      input_references: [clip],
    };
    validateVideoParameters(params, all);
    expect(await videoRequestBody(params, "test/all", options)).toEqual({
      model: "test/all",
      ...params,
    });
  });

  it("sends frames together with references, which some models need", async () => {
    const aleph = entry("runway/aleph-2", {
      supported_frame_images: ["first_frame", "last_frame"],
      required_input_modalities: ["video"],
      input_modalities: inputs("text", "image", "video"),
    });
    const params = { first_frame: "start.png", input_references: [clip] };
    validateVideoParameters(params, aleph);
    expect(
      await videoRequestBody(params, "runway/aleph-2", options),
    ).toMatchObject({
      frame_images: [{ frame_type: "first_frame" }],
      input_references: [clip],
    });
  });

  it("refuses a kind of input the model does not take", () => {
    const imagesOnly = entry("test/images", {
      input_modalities: inputs("text", "image"),
    });
    const textOnly = entry("test/text", { input_modalities: inputs("text") });
    expect(() =>
      validateVideoParameters(
        { prompt: "Move", input_references: [clip] },
        imagesOnly,
      ),
    ).toThrow("does not take video input");
    expect(() =>
      validateVideoParameters({ first_frame: "start.png" }, textOnly),
    ).toThrow("does not take image input");
  });

  it("asks for the input the model requires", () => {
    const avatar = entry("heygen/heygen-avatar-6", {
      required_input_modalities: ["audio"],
      input_modalities: inputs("text", "image", "video", "audio"),
    });
    expect(() =>
      validateVideoParameters({ input_references: ["face.png"] }, avatar),
    ).toThrow("needs audio input");
    // A local recording is fine for this model.
    validateVideoParameters(
      { input_references: ["face.png", audioUrl("speech.mp3")] },
      avatar,
    );
    // A script and a voice can replace the recording.
    validateVideoParameters(
      {
        prompt: "Hello",
        input_references: ["face.png"],
        provider: { options: { heygen: { voice_id: "voice" } } },
      },
      avatar,
    );
    expect(() =>
      validateVideoParameters({ input_references: [clip] }, all),
    ).toThrow("needs a prompt");
    // Frames can stand in for the prompt, and a continued job has its input.
    validateVideoParameters({ first_frame: "start.png" }, all);
    validateVideoParameters({ previous_job_id: "job-1" }, all);
  });

  it("refuses an edit without a video and a task the model lacks", () => {
    expect(() =>
      validateVideoParameters({ prompt: "Go on", task: "extend" }, all),
    ).toThrow("needs the video");
    validateVideoParameters(
      { prompt: "Go on", task: "extend", previous_job_id: "job-1" },
      all,
    );
    expect(() =>
      validateVideoParameters(
        { prompt: "Snow", task: "edit", input_references: [clip] },
        entry("test/generate", { supported_tasks: null }),
      ),
    ).toThrow("does not support task edit");
  });

  it("refuses local audio and video where only public links work", () => {
    for (const media of [
      videoUrl("clip.mp4"),
      videoUrl("data:video/mp4;base64,bWVkaWE="),
      videoUrl("http://example.com/clip.mp4"),
      audioUrl("speech.mp3"),
    ])
      expect(() =>
        validateVideoParameters(
          { prompt: "Match", input_references: [media] },
          all,
        ),
      ).toThrow("public https:// link");
    validateVideoParameters(
      { prompt: "Match", input_references: ["style.png", clip] },
      all,
    );
    validateVideoParameters(
      { prompt: "Match", input_references: [videoUrl("clip.mp4")] },
      entry("google/gemini-omni-1.2-flash"),
    );
    // Octavo's entries do not say, so its service decides.
    validateVideoParameters(
      { prompt: "Match", input_references: [videoUrl("clip.mp4")] },
      { ...all, localFileInputs: undefined },
    );
  });

  it("refuses a quality, automatic length or silence the model lacks", () => {
    const fixed = entry("test/fixed", {
      supported_qualities: null,
      generate_audio: true,
      output_modalities: [{ type: "video", supported_parameters: {} }],
    });
    for (const [params, message] of [
      [{ quality: "high" }, "no quality setting"],
      [{ duration: -1 }, "cannot choose the length"],
      [{ duration: 0 }, "cannot choose the length"],
      [{ generate_audio: false }, "always generates sound"],
    ] as const)
      expect(() =>
        validateVideoParameters({ prompt: "Move", ...params }, fixed),
      ).toThrow(message);
    expect(() =>
      validateVideoParameters({ prompt: "Move", quality: "ultra" }, all),
    ).toThrow("low, high");
  });

  it("leaves what an older entry does not say to the service", () => {
    const old = entry("test/old", { supported_durations: [4] });
    validateVideoParameters(
      {
        prompt: "Move",
        task: "edit",
        quality: "high",
        generate_audio: false,
        input_references: ["style.png", clip],
      },
      old,
    );
  });
});
