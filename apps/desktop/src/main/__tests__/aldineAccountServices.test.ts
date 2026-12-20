import { describe, expect, it } from "vitest";
import {
  aldineAccountConfig,
  ALDINE_ACCOUNT_SERVICES,
} from "../aldineAccountServices";

describe("aldineAccountConfig", () => {
  it("has no accounts until Octavo has an address", () => {
    expect(ALDINE_ACCOUNT_SERVICES.issuer).toBe("https://account.aldine.cn");
    expect(ALDINE_ACCOUNT_SERVICES.octavoUrl).toBeUndefined();
    expect(aldineAccountConfig({})).toBeUndefined();
  });

  it("takes local services as a pair", () => {
    expect(
      aldineAccountConfig({
        PINE_ACCOUNT_ISSUER: "http://localhost:4000/",
        PINE_OCTAVO_URL: "http://localhost:4001",
      }),
    ).toEqual({
      issuer: "http://localhost:4000",
      octavoUrl: "http://localhost:4001",
    });
  });

  it("does not mix a local service with a built-in one", () => {
    expect(
      aldineAccountConfig({ PINE_OCTAVO_URL: "http://localhost:4001" }),
    ).toBeUndefined();
    expect(
      aldineAccountConfig({ PINE_ACCOUNT_ISSUER: "http://localhost:4000" }),
    ).toBeUndefined();
  });
});
