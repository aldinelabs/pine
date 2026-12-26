import { describe, expect, it } from "vitest";
import { aldineAccountConfig } from "../aldineAccountServices";

describe("aldineAccountConfig", () => {
  it("reaches Aldine's own services", () => {
    expect(aldineAccountConfig({})).toEqual({
      issuer: "https://account.aldine.cn",
      octavoUrl: "https://octavo.aldinelabs.com",
      octavoResource: "https://octavo.aldine.cn",
    });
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
      octavoResource: "http://localhost:4001",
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
