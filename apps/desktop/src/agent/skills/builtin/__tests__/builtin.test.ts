// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PineSkillRepository } from "../../repository";
import { listSkillResources, readSkillResource } from "../../tools";
import { builtinSkill, builtinSkillBody } from "..";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

async function emptyRepository(): Promise<PineSkillRepository> {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-builtin-skills-"));
  temporaryDirectories.push(root);
  return new PineSkillRepository({
    disabledGlobalSkillsPath: path.join(root, "skills.json"),
    global: path.join(root, "global"),
    project: path.join(root, "project"),
  });
}

describe("built-in skills", () => {
  it("bundles talk-like-a-human with its references and license", () => {
    const skill = builtinSkill("talk-like-a-human");
    expect(skill?.skill).toMatch(/^---\nname: talk-like-a-human\n/);
    expect(Object.keys(skill?.resources ?? {})).toEqual(
      expect.arrayContaining([
        "LICENSE",
        "references/ai-tells.md",
        "references/defensive-writing.md",
        "references/zh-jargon.md",
      ]),
    );
    expect(skill?.resources.LICENSE).toContain("caredhieacid");
    expect(builtinSkill("missing")).toBeUndefined();
    expect(builtinSkill("toString")).toBeUndefined();
  });

  it("strips the frontmatter from the body", () => {
    const body = builtinSkillBody(builtinSkill("talk-like-a-human")!);
    expect(body.startsWith("# ")).toBe(true);
    expect(body).not.toContain("description:");
  });

  it("serves its files when no installed skill has the name", async () => {
    const repository = await emptyRepository();
    const listed = await listSkillResources(repository, "talk-like-a-human");
    expect(listed.resources.map((resource) => resource.path)).toContain(
      "references/ai-tells.md",
    );
    const read = await readSkillResource(
      repository,
      "talk-like-a-human",
      "./references/ai-tells.md",
      undefined,
    );
    expect(read.encoding).toBe("utf8");
    expect(read.content.length).toBeGreaterThan(100);
    await expect(
      readSkillResource(repository, "talk-like-a-human", "SKILL.md", undefined),
    ).rejects.toThrow(/was not found/);
    await expect(listSkillResources(repository, "missing")).rejects.toThrow();
  });
});
