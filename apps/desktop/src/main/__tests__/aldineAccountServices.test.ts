import { describe, expect, it } from "vitest";
import {
  aldineAccountConfig,
  cloudServiceAddresses,
} from "../aldineAccountServices";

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

describe("cloudServiceAddresses", () => {
  it("knows Aldine's own, whose accounts say who has them", () => {
    expect(cloudServiceAddresses({})).toEqual({
      syncUrl: "https://sync.aldinelabs.com",
      cloudUrl: "https://cloud.aldinelabs.com",
    });
  });

  it("does not send another account's tokens to Aldine", () => {
    const local = { PINE_ACCOUNT_ISSUER: "http://localhost:4000" };
    expect(cloudServiceAddresses(local)).toEqual({});
    expect(
      cloudServiceAddresses({
        ...local,
        PINE_SYNC_URL: "http://localhost:4002",
      }),
    ).toEqual({ syncUrl: "http://localhost:4002" });
  });

  it.each([
    ["nonsense", undefined],
    ["http://cloud.test", undefined],
    ["https://cloud.test/path", undefined],
    ["https://cloud.test/", "https://cloud.test"],
    ["http://localhost:8787", "http://localhost:8787"],
  ])("takes %s as %s", (address, expected) => {
    const { syncUrl, cloudUrl } = cloudServiceAddresses({
      PINE_SYNC_URL: address,
      PINE_CLOUD_URL: address,
    });
    expect([syncUrl, cloudUrl]).toEqual([expected, expected]);
  });
});
