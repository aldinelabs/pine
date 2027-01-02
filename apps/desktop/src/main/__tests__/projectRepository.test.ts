import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  TEMPORARY_WORKSPACE_FOLDER_ID,
  TEMPORARY_WORKSPACE_PROJECT_ID,
} from "../../shared/projects";
import { ProjectRepository } from "../projects/projectRepository";

const temporaryDirectories: string[] = [];

async function createTemporaryDirectory(prefix: string): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), prefix));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("ProjectRepository", () => {
  it("stores project metadata outside the selected folders", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    const repository = new ProjectRepository(path.join(userData, "projects"));
    const folderId = "cde9a86c-7632-43ac-96d6-c41ddeddce0e";

    const project = await repository.create({
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write",
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine",
    });

    const metadata = JSON.parse(
      await readFile(
        path.join(userData, "projects", project.id, "project.json"),
        "utf8",
      ),
    ) as unknown;
    expect(metadata).toMatchObject({
      id: project.id,
      projectIcon: "inbox",
      schemaVersion: 1,
    });
    await expect(
      readFile(path.join(folderPath, ".pine", "project.json")),
    ).rejects.toMatchObject({ code: "ENOENT" });
    await expect(repository.list()).resolves.toEqual([
      expect.objectContaining({ id: TEMPORARY_WORKSPACE_PROJECT_ID }),
      expect.objectContaining({ id: project.id, name: "Pine" }),
    ]);
  });

  it("keeps a fixed temporary workspace inside Pine's data", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const projectsRoot = path.join(userData, "projects");
    const repository = new ProjectRepository(projectsRoot);

    const [workspace] = await repository.list();
    const workspacePath = path.join(
      projectsRoot,
      TEMPORARY_WORKSPACE_PROJECT_ID,
      "workspace",
    );
    expect(workspace).toMatchObject({
      id: TEMPORARY_WORKSPACE_PROJECT_ID,
      defaultFolderId: TEMPORARY_WORKSPACE_FOLDER_ID,
      folders: [
        {
          access: "read-write",
          id: TEMPORARY_WORKSPACE_FOLDER_ID,
          isAvailable: true,
          path: workspacePath,
        },
      ],
    });
    await expect(
      repository.update(TEMPORARY_WORKSPACE_PROJECT_ID, {
        defaultFolderId: TEMPORARY_WORKSPACE_FOLDER_ID,
        folders: workspace.folders,
        name: "Renamed",
      }),
    ).rejects.toThrow("cannot be changed or deleted");
    await expect(
      repository.delete(TEMPORARY_WORKSPACE_PROJECT_ID),
    ).rejects.toThrow("cannot be changed or deleted");

    // Session groups organize its sessions and stay editable.
    const groups = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Drafts",
        sessionIds: [],
      },
    ];
    await repository.updateSessionGroups(
      TEMPORARY_WORKSPACE_PROJECT_ID,
      groups,
    );
    await expect(
      repository.get(TEMPORARY_WORKSPACE_PROJECT_ID),
    ).resolves.toMatchObject({ sessionGroups: groups });
  });

  it("records the project of a parent elsewhere, and forgets it with the link", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const repository = new ProjectRepository(path.join(userData, "projects"));
    const child = "22222222-2222-4222-8222-222222222222";
    const parent = "11111111-1111-4111-8111-111111111111";
    const parentProject = "33333333-3333-4333-8333-333333333333";

    await repository.updateSessionParents(
      TEMPORARY_WORKSPACE_PROJECT_ID,
      (parents) => ({ ...parents, [child]: parent }),
      { [child]: parentProject },
    );
    await expect(
      repository.get(TEMPORARY_WORKSPACE_PROJECT_ID),
    ).resolves.toMatchObject({
      sessionParents: { [child]: parent },
      sessionParentProjects: { [child]: parentProject },
    });

    await repository.updateSessionParents(
      TEMPORARY_WORKSPACE_PROJECT_ID,
      () => ({}),
    );
    const unlinked = await repository.get(TEMPORARY_WORKSPACE_PROJECT_ID);
    expect(unlinked.sessionParentProjects).toBeUndefined();
  });

  it("keeps a sub-session link written while the project is being opened", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const repository = new ProjectRepository(path.join(userData, "projects"));
    const id = TEMPORARY_WORKSPACE_PROJECT_ID;
    await repository.get(id);
    const parent = "11111111-1111-4111-8111-111111111111";
    const children = Array.from(
      { length: 20 },
      (_, index) =>
        `22222222-2222-4222-8222-2222222222${String(index).padStart(2, "0")}`,
    );

    // Opened again and again, so that some opening overlaps each change.
    for (const child of children) {
      const opening = Array.from({ length: 5 }, () => repository.open(id));
      await repository.updateSessionParents(id, (parents) => ({
        ...parents,
        [child]: parent,
      }));
      await Promise.all([...opening, repository.open(id)]);
    }

    const { sessionParents } = await repository.get(id);
    expect(Object.keys(sessionParents ?? {})).toEqual(children);
  });

  it("keeps pins through other changes without touching updatedAt", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const repository = new ProjectRepository(path.join(userData, "projects"));
    const id = TEMPORARY_WORKSPACE_PROJECT_ID;
    const session = "22222222-2222-4222-8222-222222222222";
    const pinnedSessions = { [session]: "2026-12-17T00:00:00.000Z" };
    const { updatedAt } = await repository.get(id);

    await repository.updatePinnedSessions(id, () => pinnedSessions);
    await expect(repository.get(id)).resolves.toMatchObject({
      pinnedSessions,
      updatedAt,
    });
    await repository.updateSessionGroups(id, []);
    await expect(repository.get(id)).resolves.toMatchObject({ pinnedSessions });

    await repository.updatePinnedSessions(id, () => ({}));
    expect((await repository.get(id)).pinnedSessions).toBeUndefined();
  });

  it("rejects duplicate and nested project folders", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    await mkdir(path.join(folderPath, "nested"));
    const repository = new ProjectRepository(path.join(userData, "projects"));

    await expect(
      repository.create({
        defaultFolderId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        folders: [
          {
            access: "read-write",
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            name: "root",
            path: folderPath,
          },
          {
            access: "read-only",
            id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
            name: "nested",
            path: path.join(folderPath, "nested"),
          },
        ],
        name: "Invalid",
      }),
    ).rejects.toThrow();
  });

  it("marks missing folders unavailable and deletes only Pine data", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    const repository = new ProjectRepository(path.join(userData, "projects"));
    const folderId = "cde9a86c-7632-43ac-96d6-c41ddeddce0e";
    const project = await repository.create({
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write",
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine",
    });

    await rm(folderPath, { recursive: true });
    expect((await repository.get(project.id)).folders[0].isAvailable).toBe(
      false,
    );
    await expect(repository.delete(project.id)).resolves.toBe(true);
    await expect(repository.get(project.id)).rejects.toThrow(
      "Pine project not found.",
    );
  });

  it("persists session groups and keeps them across project metadata updates", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    const repository = new ProjectRepository(path.join(userData, "projects"));
    const folderId = "cde9a86c-7632-43ac-96d6-c41ddeddce0e";
    const project = await repository.create({
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write",
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine",
    });
    const sessionGroups = [
      {
        id: "4a1e4bf2-571b-4b48-9f7f-f7cf3dd6c01f",
        name: "Planning",
        sessionIds: ["019cfe51-7166-79b9-a5b9-c652fcca9eab"],
      },
    ];

    await repository.updateSessionGroups(project.id, sessionGroups);
    await repository.update(project.id, {
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write",
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine renamed",
    });

    await expect(repository.get(project.id)).resolves.toEqual(
      expect.objectContaining({
        name: "Pine renamed",
        sessionGroups,
      }),
    );
  });

  it("keeps a chosen project icon and repairs unknown ones", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    const projectsRoot = path.join(userData, "projects");
    const repository = new ProjectRepository(projectsRoot);
    const folderId = "cde9a86c-7632-43ac-96d6-c41ddeddce0e";
    const input = {
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write" as const,
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine",
    };
    const project = await repository.create({ ...input, projectIcon: "code" });
    await repository.update(project.id, input);
    await expect(repository.get(project.id)).resolves.toMatchObject({
      projectIcon: "code",
    });

    const metadataPath = path.join(projectsRoot, project.id, "project.json");
    const metadata = JSON.parse(await readFile(metadataPath, "utf8")) as Record<
      string,
      unknown
    >;
    await writeFile(
      metadataPath,
      JSON.stringify({ ...metadata, projectIcon: "not-an-icon" }),
    );
    await expect(repository.get(project.id)).resolves.toMatchObject({
      projectIcon: "inbox",
    });
  });

  it("stores color choices so older Pine can still read them", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    const projectsRoot = path.join(userData, "projects");
    const repository = new ProjectRepository(projectsRoot);
    const folderId = "cde9a86c-7632-43ac-96d6-c41ddeddce0e";
    const input = {
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write" as const,
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine",
    };
    const project = await repository.create(input);
    expect(project.projectColorTheme).toBe("default");
    const metadataPath = path.join(projectsRoot, project.id, "project.json");
    const readMetadata = async () =>
      JSON.parse(await readFile(metadataPath, "utf8")) as Record<
        string,
        unknown
      >;

    for (const [setting, legacy] of [
      ["neutral", "olive"],
      ["olive", "olive"],
      ["blue", "blue"],
      ["default", "olive"],
    ] as const) {
      await expect(
        repository.update(project.id, { ...input, projectColorTheme: setting }),
      ).resolves.toMatchObject({ projectColorTheme: setting });
      await expect(readMetadata()).resolves.toMatchObject({
        colorTheme: setting,
        projectColorTheme: legacy,
      });
    }

    // Files written before the separate field: olive meant Pine's default.
    const legacyMetadata = await readMetadata();
    delete legacyMetadata.colorTheme;
    for (const [legacy, setting] of [
      ["olive", "default"],
      ["rose", "rose"],
    ] as const) {
      await writeFile(
        metadataPath,
        JSON.stringify({ ...legacyMetadata, projectColorTheme: legacy }),
      );
      await expect(repository.get(project.id)).resolves.toMatchObject({
        projectColorTheme: setting,
      });
    }
    await expect(repository.update(project.id, input)).resolves.toMatchObject({
      projectColorTheme: "rose",
    });
  });

  it("changes only the icon and color with updateAppearance", async () => {
    const userData = await createTemporaryDirectory("pine-user-data-");
    const folderPath = await createTemporaryDirectory("pine-project-folder-");
    const projectsRoot = path.join(userData, "projects");
    const repository = new ProjectRepository(projectsRoot);
    const folderId = "cde9a86c-7632-43ac-96d6-c41ddeddce0e";
    const project = await repository.create({
      defaultFolderId: folderId,
      folders: [
        {
          access: "read-write",
          id: folderId,
          name: "source",
          path: folderPath,
        },
      ],
      name: "Pine",
      projectIcon: "code",
    });
    const sessionGroups = [
      {
        id: "4a1e4bf2-571b-4b48-9f7f-f7cf3dd6c01f",
        name: "Planning",
        sessionIds: ["019cfe51-7166-79b9-a5b9-c652fcca9eab"],
      },
    ];
    await repository.updateSessionGroups(project.id, sessionGroups);
    const metadataPath = path.join(projectsRoot, project.id, "project.json");
    const readMetadata = async () =>
      JSON.parse(await readFile(metadataPath, "utf8")) as Record<
        string,
        unknown
      >;

    await expect(
      repository.updateAppearance(project.id, {
        projectIcon: "rocket",
        projectColorTheme: "neutral",
      }),
    ).resolves.toMatchObject({
      name: "Pine",
      defaultFolderId: folderId,
      folders: [expect.objectContaining({ id: folderId, name: "source" })],
      sessionGroups,
      projectIcon: "rocket",
      projectColorTheme: "neutral",
    });
    await expect(readMetadata()).resolves.toMatchObject({
      colorTheme: "neutral",
      projectColorTheme: "olive",
    });

    // Color only keeps the icon; icon only keeps the color.
    await expect(
      repository.updateAppearance(project.id, { projectColorTheme: "red" }),
    ).resolves.toMatchObject({
      projectIcon: "rocket",
      projectColorTheme: "red",
    });
    await expect(readMetadata()).resolves.toMatchObject({
      colorTheme: "red",
      projectColorTheme: "red",
    });
    await expect(
      repository.updateAppearance(project.id, { projectIcon: "leaf" }),
    ).resolves.toMatchObject({ projectIcon: "leaf", projectColorTheme: "red" });

    await expect(
      repository.updateAppearance(TEMPORARY_WORKSPACE_PROJECT_ID, {
        projectIcon: "rocket",
      }),
    ).rejects.toThrow("cannot be changed or deleted");
  });
});
