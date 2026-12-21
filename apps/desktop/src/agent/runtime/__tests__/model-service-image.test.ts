import { describe, expect, it } from "vitest";
import { effectiveImageModelSelection } from "../model-service";

const chatGpt = { modelId: "chatgpt-image", providerId: "openai-codex-images" };
const openRouterDefault = {
  modelId: "google/gemini-3-pro-image",
  providerId: "openrouter",
};

describe("effectiveImageModelSelection", () => {
  it("never switches to ChatGPT on the user's behalf", () => {
    expect(
      effectiveImageModelSelection(undefined, {
        chatGpt: true,
        openRouter: true,
      }),
    ).toEqual(openRouterDefault);
    expect(
      effectiveImageModelSelection(undefined, {
        chatGpt: true,
        openRouter: false,
      }),
    ).toBeUndefined();
  });

  it("keeps the ChatGPT choice while signed in", () => {
    expect(
      effectiveImageModelSelection(chatGpt, {
        chatGpt: true,
        openRouter: false,
      }),
    ).toEqual(chatGpt);
  });

  it("falls back to OpenRouter after signing out of ChatGPT", () => {
    expect(
      effectiveImageModelSelection(chatGpt, {
        chatGpt: false,
        openRouter: true,
      }),
    ).toEqual(openRouterDefault);
  });

  it("starts on Octavo's default only when nothing was picked and OpenRouter is not connected", () => {
    const signedIn = {
      chatGpt: true,
      openRouter: false,
      octavo: true,
      octavoDefault: "fish-image",
    };
    expect(effectiveImageModelSelection(undefined, signedIn)).toEqual({
      modelId: "fish-image",
      providerId: "octavo-account",
    });
    expect(
      effectiveImageModelSelection(undefined, {
        ...signedIn,
        openRouter: true,
      }),
    ).toEqual(openRouterDefault);
    expect(effectiveImageModelSelection(chatGpt, signedIn)).toEqual(chatGpt);
    // A pick whose service is gone is not replaced.
    expect(
      effectiveImageModelSelection(openRouterDefault, signedIn),
    ).toBeUndefined();
  });

  it("never switches to Octavo, but keeps it once chosen while signed in", () => {
    const octavo = { modelId: "fish-image", providerId: "octavo-account" };
    const signedIn = { chatGpt: false, openRouter: true, octavo: true };
    expect(effectiveImageModelSelection(undefined, signedIn)).toEqual(
      openRouterDefault,
    );
    expect(effectiveImageModelSelection(octavo, signedIn)).toEqual(octavo);
    expect(
      effectiveImageModelSelection(octavo, {
        chatGpt: false,
        openRouter: false,
      }),
    ).toBeUndefined();
  });

  it("drops an unknown provider", () => {
    expect(
      effectiveImageModelSelection(
        { modelId: "chatgpt-image", providerId: "elsewhere" },
        { chatGpt: true, openRouter: false },
      ),
    ).toBeUndefined();
  });
});
