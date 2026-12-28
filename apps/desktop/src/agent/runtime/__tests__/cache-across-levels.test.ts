import type { Api, Model } from "@earendil-works/pi-ai";
import { describe, expect, it, vi } from "vitest";
import { cacheKeptAcrossLevels } from "../model-service";

describe("cacheKeptAcrossLevels", () => {
  const kept = (
    api: string,
    {
      provider = "provider",
      supportsMidConvoEffort = true,
      usesOAuth = false,
    } = {},
  ) =>
    cacheKeptAcrossLevels(
      { api, provider, compat: { supportsMidConvoEffort } } as Model<Api>,
      () => usesOAuth,
    );

  it("knows the models whose level changes within the conversation", () => {
    expect(kept("anthropic-messages")).toBe("thinking");
    expect(kept("openai-responses")).toBe("all");
    expect(kept("openai-codex-responses", { usesOAuth: true })).toBe("all");
  });

  it("promises nothing for the rest", () => {
    expect(
      kept("anthropic-messages", { supportsMidConvoEffort: false }),
    ).toBeUndefined();
    expect(kept("openai-completions")).toBeUndefined();
    expect(
      cacheKeptAcrossLevels(
        { api: "openai-completions", provider: "deepseek" } as Model<Api>,
        vi.fn(),
      ),
    ).toBeUndefined();
  });

  it("counts OpenAI's own API only with a key", () => {
    expect(kept("openai-responses", { provider: "openai" })).toBe("all");
    expect(
      kept("openai-responses", { provider: "openai", usesOAuth: true }),
    ).toBeUndefined();
  });
});
