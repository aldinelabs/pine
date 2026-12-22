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

  it("follows Octavo's default after a pick of it, and only then", () => {
    const signedIn = {
      chatGpt: false,
      openRouter: true,
      octavo: true,
      octavoDefault: "new-image",
    };
    const used = (modelId: string, followsOctavo?: boolean) =>
      effectiveImageModelSelection(
        {
          modelId,
          providerId: "octavo-account",
          ...(followsOctavo === undefined ? {} : { followsOctavo }),
        },
        signedIn,
      );
    const octavo = (modelId: string) => ({
      modelId,
      providerId: "octavo-account",
    });
    expect(used("fish-image", true)).toEqual(octavo("new-image"));
    expect(used("fish-image", false)).toEqual(octavo("fish-image"));
    expect(used("fish-image")).toEqual(octavo("fish-image"));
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
