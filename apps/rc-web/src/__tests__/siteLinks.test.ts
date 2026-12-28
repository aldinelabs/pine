import { afterEach, expect, it, vi } from "vitest";
import { siteLink } from "../siteLinks";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("takes only addresses that are safe to link to", () => {
  expect(siteLink("https://cloud.test")).toBe("https://cloud.test/");
  expect(siteLink("http://127.0.0.1:8790")).toBe("http://127.0.0.1:8790/");
  for (const value of [undefined, "", "cloud.test", "http://cloud.test"])
    expect(siteLink(value)).toBeUndefined();
  expect(siteLink("javascript:alert(1)")).toBeUndefined();
});

it("does not mention the cloud unless the build names it", async () => {
  vi.stubEnv("VITE_PINE_CLOUD_URL", undefined);
  vi.resetModules();
  expect((await import("../siteLinks")).CLOUD_URL).toBeUndefined();
  vi.stubEnv("VITE_PINE_CLOUD_URL", "https://cloud.test");
  vi.resetModules();
  expect((await import("../siteLinks")).CLOUD_URL).toBe("https://cloud.test/");
});
