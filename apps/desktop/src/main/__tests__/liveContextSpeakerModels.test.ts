import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { removeDownloadedSpeakerModels } from "../liveContextSpeakerModels";

describe("speaker models", () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "pine-speaker-models-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("removes models an earlier version downloaded, and nothing else", async () => {
    const old = path.join(directory, "models", "live-context-speakers");
    await mkdir(old, { recursive: true });
    await writeFile(path.join(old, "embedding.onnx"), "old");
    await removeDownloadedSpeakerModels(directory);
    expect(existsSync(path.join(directory, "models"))).toBe(false);

    // Other models stay, and so does their folder.
    const other = path.join(directory, "models", "other");
    await mkdir(old, { recursive: true });
    await mkdir(other, { recursive: true });
    await writeFile(path.join(other, "keep.bin"), "keep");
    await removeDownloadedSpeakerModels(directory);
    expect(existsSync(old)).toBe(false);
    expect(await readFile(path.join(other, "keep.bin"), "utf8")).toBe("keep");

    // Nothing to remove is fine.
    await expect(
      removeDownloadedSpeakerModels(path.join(directory, "absent")),
    ).resolves.toBeUndefined();
  });
});
