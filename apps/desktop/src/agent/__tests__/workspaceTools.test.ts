import { describe, expect, it, vi } from "vitest";
import type {
  ExtensionToolContext,
  ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import type { AskUserQuestionSubmission } from "@pine/rpiv-ask-user-question";
import type { PineApprovalMode } from "../../shared/agent";
import type { AgentHostProject, AgentHostRequest } from "../protocol";
import {
  createWorkspaceToolDefinitions,
  type PineWorkspaceToolContext,
} from "../workspaceTools";

const project: AgentHostProject = {
  id: "9ab0b15f-331f-4aa6-8056-cd2be3bf7414",
  name: "Pine",
  defaultFolderPath: "/Users/me/pine",
  folders: [{ access: "read-write", name: "pine", path: "/Users/me/pine" }],
  icon: "code",
  accentColor: "default",
};

const current: AgentHostProject = {
  id: "0f3c2a51-8d3e-4b7a-9c61-2f0a7b1e5d42",
  name: "Courses",
  defaultFolderPath: "/Users/me/courses",
  folders: [
    { access: "read-write", name: "courses", path: "/Users/me/courses" },
  ],
  current: true,
  icon: "graduation-cap",
  accentColor: "blue",
};

function setup(
  submission: AskUserQuestionSubmission,
  currentProject: PineWorkspaceToolContext["currentProject"] = {
    temporaryWorkspace: true,
  },
  approvalMode: PineApprovalMode = "auto-approve",
) {
  const requestHost = vi.fn((request: AgentHostRequest) =>
    Promise.resolve(
      request.kind === "list-projects"
        ? { kind: "list-projects" as const, projects: [current, project] }
        : {
            kind: "teleport" as const,
            projectName: project.name,
            cwd: project.defaultFolderPath,
          },
    ),
  );
  const requestQuestionnaire = vi.fn().mockResolvedValue(submission);
  const context: PineWorkspaceToolContext = {
    requestHost,
    getApprovalMode: () => approvalMode,
    requestQuestionnaire,
    getLocale: () => "zh-CN",
    currentProject,
  };
  const [list, teleport] = createWorkspaceToolDefinitions(context);
  return { list, teleport, requestHost, requestQuestionnaire };
}

async function run(tool: ToolDefinition, params: never) {
  const result = await tool.execute(
    "call-1",
    params,
    undefined,
    undefined,
    {} as ExtensionToolContext,
  );
  return (result.content[0] as { text: string }).text;
}

describe("project workspace tools", () => {
  it("lists projects with their ids and working directories", async () => {
    const { list } = setup({ answers: [], cancelled: true });

    const text = await run(list, {} as never);

    expect(text).toContain("Pine (id: 9ab0b15f-331f-4aa6-8056-cd2be3bf7414)");
    expect(text).toContain("/Users/me/pine (read-write, working directory)");
    expect(text).toContain(
      "Courses (id: 0f3c2a51-8d3e-4b7a-9c61-2f0a7b1e5d42) (current",
    );
    expect(text).toContain(
      "icon: code, accent color: default (Pine Default, follows Appearance)",
    );
    expect(text).toContain("icon: graduation-cap, accent color: blue");
  });

  it("tells the agent where the session runs and to offer moves proactively", () => {
    const inProject = setup(
      { answers: [], cancelled: true },
      { name: "Courses", temporaryWorkspace: false },
    );
    expect(inProject.list.promptSnippet).toContain(
      'the Pine project "Courses"',
    );
    expect(inProject.teleport.promptGuidelines?.join("\n")).toContain(
      "offer the move right away",
    );
    const noProject = setup({ answers: [], cancelled: true });
    expect(noProject.list.promptSnippet).toContain("No Project");
    const triage = noProject.teleport.promptGuidelines?.join("\n");
    expect(triage).toContain("triage the user's first message");
    expect(triage).toContain("genuinely global task");
    expect(triage).toContain(
      "call ui_project_list first, before searching the disk",
    );
    expect(inProject.teleport.promptGuidelines?.join("\n")).not.toContain(
      "triage",
    );
  });

  it("keeps the project out of the descriptions every project shares", () => {
    const inProject = setup(
      { answers: [], cancelled: true },
      { name: "Courses", temporaryWorkspace: false },
    );
    const noProject = setup({ answers: [], cancelled: true });
    expect(inProject.list.description).toBe(noProject.list.description);
    expect(inProject.teleport.description).toBe(noProject.teleport.description);
    expect(inProject.teleport.description).toContain("workspace notice");
  });

  it("offers to keep a project session in its project", async () => {
    const { teleport, requestQuestionnaire } = setup(
      { answers: [], cancelled: true },
      { name: "Courses", temporaryWorkspace: false },
    );
    const text = await run(teleport, { projectId: project.id } as never);
    expect(requestQuestionnaire).toHaveBeenCalledWith(
      "call-1",
      expect.objectContaining({
        questions: [
          expect.objectContaining({
            options: [
              expect.anything(),
              expect.objectContaining({ label: "留在“Courses”" }),
            ],
          }),
        ],
      }),
      undefined,
    );
    expect(text).toContain('stays in the Pine project "Courses"');
  });

  it("refuses to move a session into its own project", async () => {
    const { teleport, requestQuestionnaire } = setup(
      { answers: [], cancelled: true },
      { name: "Courses", temporaryWorkspace: false },
    );
    await expect(
      run(teleport, { projectId: current.id } as never),
    ).rejects.toThrow("already runs in Courses");
    expect(requestQuestionnaire).not.toHaveBeenCalled();
  });

  it("asks the user before moving and moves only when confirmed", async () => {
    const { teleport, requestHost, requestQuestionnaire } = setup({
      answers: [{ questionIndex: 0, selectedOptionIndexes: [0] }],
      cancelled: false,
    });

    const text = await run(teleport, { projectId: project.id } as never);

    expect(requestQuestionnaire).toHaveBeenCalledWith(
      "call-1",
      expect.objectContaining({
        questions: [expect.objectContaining({ header: "移动会话" })],
      }),
      undefined,
    );
    expect(requestHost).toHaveBeenLastCalledWith({
      kind: "teleport",
      projectId: project.id,
    });
    expect(text).toContain("moves to Pine when this reply ends");
  });

  it("moves without asking in YOLO", async () => {
    const { teleport, requestHost, requestQuestionnaire } = setup(
      { answers: [], cancelled: true },
      undefined,
      "YOLO",
    );

    const text = await run(teleport, { projectId: project.id } as never);

    expect(requestQuestionnaire).not.toHaveBeenCalled();
    expect(requestHost).toHaveBeenLastCalledWith({
      kind: "teleport",
      projectId: project.id,
    });
    expect(text).toContain("moves to Pine when this reply ends");
  });

  it.each([
    {
      answers: [{ questionIndex: 0, selectedOptionIndexes: [1] }],
      cancelled: false,
    },
    { answers: [], cancelled: true },
  ])("keeps the session when the user declines", async (submission) => {
    const { teleport, requestHost } = setup(submission);

    const text = await run(teleport, { projectId: project.id } as never);

    expect(requestHost).not.toHaveBeenCalledWith(
      expect.objectContaining({ kind: "teleport" }),
    );
    expect(text).toContain("stays in No Project");
  });

  it("rejects an unknown project without asking the user", async () => {
    const { teleport, requestQuestionnaire } = setup({
      answers: [],
      cancelled: true,
    });

    await expect(
      run(teleport, { projectId: "missing" } as never),
    ).rejects.toThrow("No project has id missing");
    expect(requestQuestionnaire).not.toHaveBeenCalled();
  });
});
