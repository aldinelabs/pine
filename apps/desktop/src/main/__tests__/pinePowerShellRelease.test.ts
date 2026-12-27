// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PINE_POWERSHELL } from "../../agent/pinePowerShell";
import {
  findPowerShellRelease,
  GITHUB_RELEASE_URL,
  STABLE_RELEASE_URL,
} from "../pinePowerShellRelease";

const sha256 = "a".repeat(64);
const asset = {
  name: "PowerShell-7.8.2-win-x64.zip",
  size: 123,
  digest: `sha256:${sha256}`,
};

/** Answers like Microsoft and GitHub; undefined stands for no connection. */
function network(tag: string | undefined, release?: unknown) {
  return vi.fn((url: unknown) => {
    const answer =
      url === STABLE_RELEASE_URL
        ? tag && {
            BaseUrl: "https://microsoft.example/install",
            ReleaseTag: tag,
          }
        : release;
    return answer
      ? Promise.resolve(Response.json(answer))
      : Promise.reject(new Error("offline"));
  });
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("the PowerShell 7 to download", () => {
  it("is the newest, with GitHub's checksum", async () => {
    const fetch = network("v7.8.2", { assets: [asset] });
    expect(await findPowerShellRelease(fetch, "7.7.1")).toEqual({
      version: "7.8.2",
      fileName: asset.name,
      sha256,
      size: 123,
      url: `https://microsoft.example/install/v7.8.2/${asset.name}`,
      mirrorUrl: `https://mirrors.tuna.tsinghua.edu.cn/github-release/PowerShell/PowerShell/v7.8.2%20Release%20of%20PowerShell/${asset.name}`,
    });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      STABLE_RELEASE_URL,
      `${GITHUB_RELEASE_URL}v7.8.2`,
    ]);
  });

  it("asks GitHub nothing when Pine has it or knows its checksum", async () => {
    const fetch = network(`v${PINE_POWERSHELL.version}`);
    expect(await findPowerShellRelease(fetch)).toEqual(PINE_POWERSHELL);
    expect(
      await findPowerShellRelease(fetch, PINE_POWERSHELL.version),
    ).toBeUndefined();
    expect(await findPowerShellRelease(fetch, "7.9.0")).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["Microsoft cannot be reached", undefined, undefined],
    ["the newest is 8", "v8.0.0", { assets: [asset] }],
    ["the newest is a preview", "v7.8.2-rc.1", { assets: [asset] }],
    ["GitHub cannot be reached", "v7.8.2", undefined],
    ["GitHub refuses", "v7.8.2", { message: "rate limit" }],
    ["the package is missing", "v7.8.2", { assets: [] }],
    [
      "the checksum is missing",
      "v7.8.2",
      { assets: [{ ...asset, digest: null }] },
    ],
  ])("is the one Pine knows when %s", async (_name, tag, release) => {
    expect(await findPowerShellRelease(network(tag, release))).toEqual(
      PINE_POWERSHELL,
    );
    // One that is already here is never replaced by an older or equal one.
    expect(
      await findPowerShellRelease(
        network(tag, release),
        PINE_POWERSHELL.version,
      ),
    ).toBeUndefined();
    expect(await findPowerShellRelease(network(tag, release), "7.6.0")).toEqual(
      PINE_POWERSHELL,
    );
  });
});
