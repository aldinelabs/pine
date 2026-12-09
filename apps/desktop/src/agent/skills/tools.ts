import {
  defineTool,
  type AgentToolResult,
  type InlineExtension,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import type { PineApprovalMode } from "../../shared/agent";
import { ACTIVATE_SKILL_AUTHORING_TOOL_NAME } from "../../shared/sessionMutators";
import type { PineSkillResource, PineSkillScope } from "../../shared/skills";
import type { ToolGate } from "../gate";
import AUTHORING_SKILL from "./skill-authoring/SKILL.md?raw";
import { builtinSkill } from "./builtin";
import { PineSkillRepository } from "./repository";

export const INVOKE_SKILL_TOOL_NAME = "invoke_skill";
export const LIST_SKILL_RESOURCES_TOOL_NAME = "list_skill_resources";
export const READ_SKILL_RESOURCE_TOOL_NAME = "read_skill_resource";
export { ACTIVATE_SKILL_AUTHORING_TOOL_NAME };
export const CREATE_SKILL_TOOL_NAME = "create_skill";
export const EDIT_SKILL_TOOL_NAME = "edit_skill";
export const REMOVE_SKILL_TOOL_NAME = "remove_skill";
export const SKILL_AUTHORING_DYNAMIC_TOOL_NAMES = [
  CREATE_SKILL_TOOL_NAME,
  EDIT_SKILL_TOOL_NAME,
  REMOVE_SKILL_TOOL_NAME,
] as const;

export interface SkillToolsOptions {
  activated(): void;
  getApprovalMode(): PineApprovalMode;
  getGate(): ToolGate | null;
  repository: PineSkillRepository;
}

const emptyParams = Type.Object({}, { additionalProperties: false });
const scopeSchema = Type.Union(
  [Type.Literal("project"), Type.Literal("global")],
  {
    description:
      '"project": the skill is available in this project only. "global": it is available in every project.',
  },
);
const skillNameSchema = Type.String({
  description:
    "Exact skill name: lowercase letters, digits and single hyphens. For an existing skill, use the name from the available skill list.",
  minLength: 1,
  maxLength: 64,
  pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
});
const skillContentSchema = Type.String({
  description:
    "The complete SKILL.md content: YAML frontmatter whose name matches the name parameter and whose description says specifically when to use the skill, followed by the instructions.",
  minLength: 1,
  maxLength: 1_000_000,
});

/** The instructions activation returns, also given by a session mutator. */
export function skillAuthoringInstructions(): string {
  return `<skill_authoring>\n${AUTHORING_SKILL.trim()}\n</skill_authoring>\n\nPine skill authoring is active for this session.`;
}

/**
 * A built-in skill's files when no skill of that name is installed; an
 * installed skill of the same name keeps precedence.
 */
export async function listSkillResources(
  repository: PineSkillRepository,
  name: string,
): Promise<{ resources: PineSkillResource[] }> {
  try {
    return await repository.listResources(name);
  } catch (error) {
    const builtin = builtinSkill(name);
    if (!builtin) throw error;
    return {
      resources: Object.entries(builtin.resources).map(([path, content]) => ({
        kind: "file" as const,
        path,
        size: new TextEncoder().encode(content).byteLength,
      })),
    };
  }
}

export async function readSkillResource(
  repository: PineSkillRepository,
  name: string,
  resourcePath: string,
  encoding: "base64" | "utf8" | undefined,
): Promise<{ content: string; encoding: "base64" | "utf8" }> {
  try {
    return await repository.readResource(name, resourcePath, encoding);
  } catch (error) {
    const builtin = builtinSkill(name);
    if (!builtin) throw error;
    const path = resourcePath.replace(/^\.\//, "");
    const content = Object.hasOwn(builtin.resources, path)
      ? builtin.resources[path]
      : undefined;
    if (content === undefined)
      throw new Error(
        `Resource "${resourcePath}" was not found in skill "${name}".`,
      );
    return encoding === "base64"
      ? { content: Buffer.from(content).toString("base64"), encoding }
      : { content, encoding: "utf8" };
  }
}

function textResult(
  text: string,
  details: Record<string, unknown>,
): AgentToolResult<Record<string, unknown>> {
  return { content: [{ type: "text", text }], details };
}

async function reviewMutation(
  options: SkillToolsOptions,
  toolCallId: string,
  toolName: string,
  scope: PineSkillScope,
  name: string,
  signal?: AbortSignal,
  content?: string,
): Promise<void> {
  if (options.getApprovalMode() === "YOLO") return;
  const gate = options.getGate();
  if (!gate)
    throw new Error(
      "Pine cannot ask the user to approve skill changes in this session, so the skill was not changed.",
    );
  const decision = await gate.reviewPrivilegedCall({
    toolCallId,
    toolName,
    subject: `${scope} skill ${name}`,
    description: `${toolName.replaceAll("_", " ")} for ${scope} scope`,
    evidence:
      "This changes reusable instructions that Pine may load in future sessions. Global scope affects every project; project scope affects the current project." +
      (content === undefined
        ? ""
        : `\n\nProposed SKILL.md content (written by the agent):\n${content.slice(0, 2_000)}${content.length > 2_000 ? "\n…[truncated]" : ""}`),
    signal,
  });
  if (decision.kind === "deny") {
    throw new Error(
      decision.reason ??
        "The user declined this skill change; the skill was not changed.",
    );
  }
}

function createDefinitions(
  options: SkillToolsOptions,
  activate: () => void,
): ToolDefinition[] {
  const invokeParams = Type.Object(
    {
      name: skillNameSchema,
      userRequest: Type.Optional(
        Type.String({
          description:
            "Task-specific context to append after the skill instructions, such as what the user asked for.",
          maxLength: 100_000,
        }),
      ),
    },
    { additionalProperties: false },
  );
  const listResourcesParams = Type.Object(
    { name: skillNameSchema },
    { additionalProperties: false },
  );
  const readResourceParams = Type.Object(
    {
      name: skillNameSchema,
      path: Type.String({
        description:
          "Path of the file relative to the skill's directory, as list_skill_resources returns it.",
        minLength: 1,
        maxLength: 4_096,
      }),
      encoding: Type.Optional(
        Type.Union([Type.Literal("utf8"), Type.Literal("base64")], {
          description:
            '"utf8" (default) for text files, "base64" for binary files.',
        }),
      ),
    },
    { additionalProperties: false },
  );
  const writeParams = Type.Object(
    {
      scope: scopeSchema,
      name: skillNameSchema,
      content: skillContentSchema,
    },
    { additionalProperties: false },
  );
  const removeParams = Type.Object(
    { scope: scopeSchema, name: skillNameSchema },
    { additionalProperties: false },
  );

  return [
    defineTool({
      name: INVOKE_SKILL_TOOL_NAME,
      label: "Invoke Skill",
      description:
        "Return the full instructions of one available Pine skill. Call it before acting whenever the task matches a skill in the available skill list.",
      promptSnippet:
        "Load a matching skill's full instructions on demand; only skill names and descriptions are listed up front",
      parameters: invokeParams,
      prepareArguments: (args) => args as Static<typeof invokeParams>,
      execute: async (_toolCallId, params) =>
        textResult(
          await options.repository.invoke(params.name, params.userRequest),
          { name: params.name },
        ),
    }),
    defineTool({
      name: ACTIVATE_SKILL_AUTHORING_TOOL_NAME,
      label: "Activate Skill Authoring",
      description:
        "Enable Pine's tools for creating, editing and removing skills for this session, and return the skill authoring instructions. Call it when the user asks to create, revise or remove a reusable skill.",
      promptSnippet:
        "Enable skill authoring tools when a reusable Pine skill needs to be created, edited or removed",
      parameters: emptyParams,
      prepareArguments: () => ({}),
      executionMode: "sequential",
      execute: () => {
        activate();
        return Promise.resolve(
          textResult(skillAuthoringInstructions(), {
            activatedToolNames: [...SKILL_AUTHORING_DYNAMIC_TOOL_NAMES],
          }),
        );
      },
    }),
    defineTool({
      name: LIST_SKILL_RESOURCES_TOOL_NAME,
      label: "List Skill Resources",
      description:
        "List the files and directories bundled with an available skill, with their sizes. Call it after invoke_skill when the skill refers to supporting files.",
      promptSnippet:
        "List a skill's bundled scripts, references and assets without loading them into context",
      parameters: listResourcesParams,
      prepareArguments: (args) => args as Static<typeof listResourcesParams>,
      execute: async (_toolCallId, params) => {
        const result = await listSkillResources(
          options.repository,
          params.name,
        );
        const lines = result.resources.map(
          (resource) =>
            `- ${resource.path} (${resource.kind}${resource.size === undefined ? "" : `, ${resource.size} bytes`})`,
        );
        return textResult(
          `<skill_resources name="${params.name}">\n${lines.join("\n")}\n</skill_resources>`,
          result,
        );
      },
    }),
    defineTool({
      name: READ_SKILL_RESOURCE_TOOL_NAME,
      label: "Read Skill Resource",
      description:
        "Read one file bundled with an available skill, as UTF-8 text or base64. SKILL.md itself is loaded with invoke_skill.",
      promptSnippet:
        "Read one bundled skill file on demand instead of loading every bundled file into context",
      parameters: readResourceParams,
      prepareArguments: (args) => args as Static<typeof readResourceParams>,
      execute: async (_toolCallId, params) => {
        const result = await readSkillResource(
          options.repository,
          params.name,
          params.path,
          params.encoding,
        );
        return textResult(
          `<skill_resource name="${params.name}" path="${params.path}" encoding="${result.encoding}">\n${result.content}\n</skill_resource>`,
          result,
        );
      },
    }),
    defineTool({
      name: CREATE_SKILL_TOOL_NAME,
      label: "Create Skill",
      description:
        "Create a new Pine skill. Use project scope unless the user wants the skill in every project. Unless the permission mode is YOLO, the user approves the skill first; the call waits for that decision. The skill is available as soon as it is created.",
      parameters: writeParams,
      prepareArguments: (args) => args as Static<typeof writeParams>,
      executionMode: "sequential",
      execute: async (toolCallId, params, signal) => {
        await reviewMutation(
          options,
          toolCallId,
          CREATE_SKILL_TOOL_NAME,
          params.scope,
          params.name,
          signal,
          params.content,
        );
        const result = await options.repository.create(
          params.scope,
          params.name,
          params.content,
        );
        return textResult(
          `Created ${params.scope} skill \"${result.skill.name}\". It is available now. Skill directory: ${result.skillDirectory ?? "unavailable"}. To bundle supporting files, write them into scripts/, references/ or assets/ in that directory with your file or shell tools.`,
          {
            scope: params.scope,
            skill: result.skill,
            skillDirectory: result.skillDirectory,
          },
        );
      },
    }),
    defineTool({
      name: EDIT_SKILL_TOOL_NAME,
      label: "Edit Skill",
      description:
        "Replace the SKILL.md of an existing Pine skill, keeping its other bundled files. Unless the permission mode is YOLO, the user approves the change first; the call waits for that decision.",
      parameters: writeParams,
      prepareArguments: (args) => args as Static<typeof writeParams>,
      executionMode: "sequential",
      execute: async (toolCallId, params, signal) => {
        await reviewMutation(
          options,
          toolCallId,
          EDIT_SKILL_TOOL_NAME,
          params.scope,
          params.name,
          signal,
          params.content,
        );
        const result = await options.repository.edit(
          params.scope,
          params.name,
          params.content,
        );
        return textResult(
          `Updated ${params.scope} skill \"${result.skill.name}\". The new instructions are available now. Skill directory: ${result.skillDirectory ?? "unavailable"}. Its other bundled files were kept.`,
          {
            scope: params.scope,
            skill: result.skill,
            skillDirectory: result.skillDirectory,
          },
        );
      },
    }),
    defineTool({
      name: REMOVE_SKILL_TOOL_NAME,
      label: "Remove Skill",
      description:
        "Remove a Pine skill so it is no longer offered, by moving its directory into Pine's internal trash, from which it can be recovered. Unless the permission mode is YOLO, the user approves the removal first.",
      parameters: removeParams,
      prepareArguments: (args) => args as Static<typeof removeParams>,
      executionMode: "sequential",
      execute: async (toolCallId, params, signal) => {
        await reviewMutation(
          options,
          toolCallId,
          REMOVE_SKILL_TOOL_NAME,
          params.scope,
          params.name,
          signal,
        );
        await options.repository.remove(params.scope, params.name);
        return textResult(
          `Removed ${params.scope} skill \"${params.name}\". It is no longer offered; its files remain in Pine's internal skill trash.`,
          { removed: true, scope: params.scope, name: params.name },
        );
      },
    }),
  ];
}

export function createSkillToolsExtension(options: SkillToolsOptions): {
  extension: InlineExtension;
} {
  return {
    extension: {
      name: "pine-skills",
      factory: (pi) => {
        const activate = () => {
          const active = pi.getActiveTools();
          const added = SKILL_AUTHORING_DYNAMIC_TOOL_NAMES.filter(
            (name) => !active.includes(name),
          );
          if (added.length > 0) pi.setActiveTools([...active, ...added]);
          options.activated();
        };
        for (const tool of createDefinitions(options, activate)) {
          pi.registerTool(tool);
        }
      },
    },
  };
}
