import { describe, expect, it, vi } from "vitest";
import {
  openRouterVideos,
  parseVideoJob,
  pollVideo,
  submitVideo,
} from "../openrouter-videos";
import { parseVideoModels } from "../video-models";

describe("OpenRouter video transport", () => {
  it("uses fixed endpoints and rejects redirects instead of forwarding credentials", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(() =>
      Promise.resolve(
        Response.json({
          id: "job-1",
          status: "pending",
          polling_url: "https://evil.example/steal",
        }),
      ),
    );
    await submitVideo(
      { model: "test", prompt: "test" },
      { service: { ...openRouterVideos("key"), fetch } },
    );
    await pollVideo("job-1", {
      service: { ...openRouterVideos("key"), fetch },
    });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://openrouter.ai/api/v1/videos",
      "https://openrouter.ai/api/v1/videos/job-1",
    ]);
    for (const [, init] of fetch.mock.calls)
      expect(init).toMatchObject({
        redirect: "error",
        headers: { Authorization: "Bearer key" },
      });
  });
  it("rejects mismatched job IDs", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ id: "other", status: "completed" }));
    await expect(
      pollVideo("job-1", { service: { ...openRouterVideos("key"), fetch } }),
    ).rejects.toThrow("mismatch");
  });
  it("rejects unknown statuses", () => {
    expect(() => parseVideoJob({ id: "job-1", status: "mystery" })).toThrow();
  });
  it("reports API errors", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(
        Response.json(
          { error: { message: "Insufficient credits" } },
          { status: 402 },
        ),
      );
    await expect(
      submitVideo({}, { service: { ...openRouterVideos("key"), fetch } }),
    ).rejects.toThrow("Insufficient credits");
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("parses capabilities and rejects invalid catalogs", () => {
    expect(
      parseVideoModels({
        data: [
          {
            id: "a",
            name: "A",
            supported_durations: [4, -1, "8"],
            supported_resolutions: ["720p", null],
          },
        ],
      }),
    ).toEqual([
      {
        id: "a",
        name: "A",
        providerId: "openrouter",
        providerName: "OpenRouter",
        supportedDurations: [4, -1],
        supportedResolutions: ["720p"],
        supportedAspectRatios: [],
        allowedPassthroughParameters: [],
        localFileInputs: ["image"],
      },
    ]);
    expect(() => parseVideoModels({ data: [] })).toThrow("Empty");
  });
  it("keeps what an entry says about inputs, tasks and quality", () => {
    const [omni, seedance] = parseVideoModels({
      data: [
        {
          id: "google/gemini-omni-1.2-flash",
          name: "A",
          supported_tasks: ["generate", "edit", "extend"],
          supported_qualities: ["low", "high"],
          required_input_modalities: ["text"],
          input_modalities: [
            { type: "text" },
            {
              type: "image",
              supported_inputs: {
                role: { type: "enum", values: ["first_frame"] },
              },
            },
            { type: "video" },
            null,
          ],
          output_modalities: [{ type: "video", supported_parameters: {} }],
        },
        {
          id: "bytedance/seedance-2.6",
          name: "B",
          supported_tasks: null,
          supported_qualities: null,
          required_input_modalities: ["text"],
          input_modalities: [{ type: "text" }, { type: "audio" }],
          output_modalities: [
            {
              type: "video",
              supported_parameters: { generate_audio: { type: "boolean" } },
            },
          ],
        },
      ],
    });
    expect(omni).toMatchObject({
      inputModalities: ["text", "image", "video"],
      requiredInputModalities: ["text"],
      localFileInputs: ["image", "video"],
      supportedTasks: ["generate", "edit", "extend"],
      supportedQualities: ["low", "high"],
      audioOptional: false,
    });
    expect(seedance).toMatchObject({
      inputModalities: ["text", "audio"],
      localFileInputs: [],
      supportedTasks: ["generate"],
      supportedQualities: [],
      audioOptional: true,
    });
  });
});
