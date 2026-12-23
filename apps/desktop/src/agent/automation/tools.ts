import {
  defineTool,
  type AgentToolResult,
  type InlineExtension,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import type { PineApprovalMode, PineJsonValue } from "../../shared/agent";
import {
  ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME,
  AUTOMATION_REPORT_TOOL_NAME,
  type AutomationHostOperation,
  type AutomationModelSelection,
} from "../../shared/automation";
import type { ToolGate } from "../gate";
import AUTHORING_SKILL from "./automation-authoring/SKILL.md?raw";

export const AUTOMATION_LIST_TOOL_NAME = "automation_list";
export const AUTOMATION_GET_TOOL_NAME = "automation_get";
export const AUTOMATION_CHECK_TOOL_NAME = "automation_check";
export const AUTOMATION_SAVE_TOOL_NAME = "automation_save";
export const AUTOMATION_SET_ENABLED_TOOL_NAME = "automation_set_enabled";
export const AUTOMATION_RUN_NOW_TOOL_NAME = "automation_run_now";
export const AUTOMATION_DELETE_TOOL_NAME = "automation_delete";
export const AUTOMATION_AUTHORING_DYNAMIC_TOOL_NAMES = [
  AUTOMATION_LIST_TOOL_NAME,
  AUTOMATION_GET_TOOL_NAME,
  AUTOMATION_CHECK_TOOL_NAME,
  AUTOMATION_SAVE_TOOL_NAME,
  AUTOMATION_SET_ENABLED_TOOL_NAME,
  AUTOMATION_RUN_NOW_TOOL_NAME,
  AUTOMATION_DELETE_TOOL_NAME,
] as const;

export type AutomationHostCall = (
  operation: AutomationHostOperation,
) => Promise<PineJsonValue>;

export interface AutomationAuthoringOptions {
  activated(): void;
  call: AutomationHostCall;
  getApprovalMode(): PineApprovalMode;
  getGate(): ToolGate | null;
  /** Plain-language account of a definition, from the approval model. */
  explain(
    spec: PineJsonValue,
    previous?: PineJsonValue,
  ): Promise<string | undefined>;
  /** Whether this turn has already read web or MCP content. */
  afterExternalContent(): boolean;
  /** This conversation's model, the default for new automations. */
  currentModel(): AutomationModelSelection | undefined;
}

const emptyParams = Type.Object({}, { additionalProperties: false });
const idSchema = Type.String({
  description: "The automation's id, as automation_list returns it.",
  minLength: 1,
  maxLength: 100,
});
const specSchema = Type.Unknown({
  description:
    "The complete automation definition (version 1), in the format the automation authoring instructions describe.",
});

/** The instructions activation returns, also given by a session mutator. */
export function automationAuthoringInstructions(): string {
  return `<automation_authoring>\n${AUTHORING_SKILL.trim()}\n</automation_authoring>\n\nAutomation authoring is active for this session.`;
}

function jsonResult(value: unknown): AgentToolResult<Record<string, unknown>> {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return {
    content: [{ type: "text", text }],
    details: (value && typeof value === "object" ? value : { value }) as Record<
      string,
      unknown
    >,
  };
}

function hasScriptTrigger(spec: unknown): boolean {
  if (!spec || typeof spec !== "object") return false;
  const triggers = (spec as { triggers?: unknown }).triggers;
  return (
    Array.isArray(triggers) &&
    triggers.some(
      (trigger) =>
        trigger !== null &&
        typeof trigger === "object" &&
        (trigger as { kind?: unknown }).kind === "script",
    )
  );
}

function isRecord(value: unknown): value is Record<string, PineJsonValue> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Fills in `action.model` when the definition leaves it out: an update keeps
 * the model it had, and a new automation uses this conversation's model.
 */
export function withDefaultModel(
  spec: PineJsonValue,
  previous: PineJsonValue | undefined,
  current: AutomationModelSelection | undefined,
): PineJsonValue {
  if (!isRecord(spec) || !isRecord(spec.action) || spec.action.model)
    return spec;
  const previousModel =
    isRecord(previous) && isRecord(previous.action)
      ? previous.action.model
      : undefined;
  const model = previous === undefined ? current : previousModel;
  if (!model) return spec;
  return {
    ...spec,
    action: { ...spec.action, model: model as PineJsonValue },
  };
}

function validationErrors(result: PineJsonValue): string[] {
  if (!result || typeof result !== "object" || Array.isArray(result)) return [];
  const errors = (result as { errors?: unknown }).errors;
  return Array.isArray(errors)
    ? errors.filter((error) => typeof error === "string")
    : [];
}

function createAuthoringDefinitions(
  options: AutomationAuthoringOptions,
  activate: () => void,
): ToolDefinition[] {
  const getParams = Type.Object(
    {
      id: idSchema,
      runId: Type.Optional(
        Type.String({
          description:
            "ID of one run to read in full: its events, report and transcript. Omit to read the automation itself.",
          maxLength: 100,
        }),
      ),
    },
    { additionalProperties: false },
  );
  const checkParams = Type.Object(
    {
      spec: Type.Optional(specSchema),
      id: Type.Optional(idSchema),
      dryRun: Type.Optional(
        Type.Boolean({
          description:
            "Also run the detectors once against current data, without starting the agent: list matching files, run the detection script, and evaluate when and payload. Nothing is recorded. A detection script can reach the network with the user's secrets, so unless the permission mode is YOLO, dry-running a definition with one needs approval.",
        }),
      ),
      sampleEvents: Type.Optional(
        Type.Array(Type.Unknown(), {
          description:
            "Events to evaluate when and payload against, instead of detecting real ones. Needs no approval.",
          maxItems: 100,
        }),
      ),
    },
    { additionalProperties: false },
  );
  const saveParams = Type.Object(
    {
      id: Type.Optional(idSchema),
      baseRevision: Type.Optional(
        Type.Integer({
          description:
            "Required with id: the revision automation_get returned, so that a change made in the meantime is not overwritten.",
          minimum: 1,
        }),
      ),
      spec: specSchema,
      includeExisting: Type.Optional(
        Type.Boolean({
          description:
            "New automations only: also process the files and items that already exist. By default an automation reacts only to later changes; ask the user before setting this.",
        }),
      ),
    },
    { additionalProperties: false },
  );
  const enableParams = Type.Object(
    {
      id: idSchema,
      enabled: Type.Boolean(),
      includeExisting: Type.Optional(
        Type.Boolean({
          description:
            "When resuming: also process the files and items that already exist. By default a resumed automation starts from what is there now; ask the user before setting this.",
        }),
      ),
    },
    { additionalProperties: false },
  );
  const idParams = Type.Object(
    { id: idSchema },
    { additionalProperties: false },
  );

  return [
    defineTool({
      name: ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME,
      label: "Activate Automation Authoring",
      description:
        "Enable Pine's automation tools for this session and return the instructions for writing automations. Call it when the user wants something to happen on a schedule, when files change, when the computer wakes, or when a website or feed has something new, or wants to inspect, change, pause or delete existing automations.",
      promptSnippet:
        "Enable automation tools when the user wants recurring or event-driven work, or asks about existing automations",
      parameters: emptyParams,
      prepareArguments: () => ({}),
      executionMode: "sequential",
      execute: () => {
        activate();
        return Promise.resolve(jsonResult(automationAuthoringInstructions()));
      },
    }),
    defineTool({
      name: AUTOMATION_LIST_TOOL_NAME,
      label: "List Automations",
      description:
        "List this project's automations and the names of the secrets the user has saved. Secret values are never returned.",
      parameters: emptyParams,
      prepareArguments: () => ({}),
      execute: async () => {
        const [automations, secrets] = await Promise.all([
          options.call({ op: "list" }),
          options.call({ op: "secrets" }),
        ]);
        return jsonResult({ automations, secrets });
      },
    }),
    defineTool({
      name: AUTOMATION_GET_TOOL_NAME,
      label: "Get Automation",
      description:
        "Read one automation's full definition, revision and recent runs, or, with runId, one run's events, report and transcript.",
      parameters: getParams,
      prepareArguments: (args) => args as Static<typeof getParams>,
      execute: async (_toolCallId, params) => {
        if (params.runId)
          return jsonResult(
            await options.call({
              op: "runs",
              id: params.id,
              runId: params.runId,
            }),
          );
        const [automation, runs] = await Promise.all([
          options.call({ op: "get", id: params.id }),
          options.call({ op: "runs", id: params.id, limit: 10 }),
        ]);
        return jsonResult({ automation, runs });
      },
    }),
    defineTool({
      name: AUTOMATION_CHECK_TOOL_NAME,
      label: "Check Automation",
      description:
        "Validate an automation definition, and optionally dry-run its detectors, by passing spec or the id of a saved automation. Check every definition before automation_save and fix every error it reports.",
      parameters: checkParams,
      prepareArguments: (args) => args as Static<typeof checkParams>,
      execute: async (toolCallId, params, signal) => {
        if (params.spec === undefined && !params.id)
          throw new Error("Pass spec, id, or both.");
        const result: Record<string, PineJsonValue> = {};
        if (params.spec !== undefined) {
          const validation = await options.call({
            op: "validate",
            spec: params.spec as PineJsonValue,
          });
          result.validation = validation;
          if (validationErrors(validation).length > 0 || !params.dryRun)
            return jsonResult(result);
        }
        if (params.dryRun || params.sampleEvents) {
          // A detection script reaches the network with the user's secrets.
          if (
            options.getApprovalMode() !== "YOLO" &&
            params.spec !== undefined &&
            hasScriptTrigger(params.spec) &&
            !params.sampleEvents
          ) {
            const gate = options.getGate();
            if (!gate)
              throw new Error(
                "Pine cannot ask for approval of the detection script in this session, so the dry run did not run. Use sampleEvents to test when and payload without it.",
              );
            const decision = await gate.reviewPrivilegedCall({
              toolCallId,
              toolName: AUTOMATION_CHECK_TOOL_NAME,
              subject: "automation detection script",
              description: "Run an automation's detection script once",
              evidence: `The script may contact only the hosts it declares and read only the folders it declares, with the secrets it names. Definition:\n${JSON.stringify(params.spec, null, 2).slice(0, 12_000)}`,
              signal,
            });
            if (decision.kind === "deny")
              throw new Error(
                decision.reason ??
                  "The dry run was denied; the detection script did not run.",
              );
          }
          result.dryRun = await options.call({
            op: "dry-run",
            ...(params.spec !== undefined
              ? { spec: params.spec as PineJsonValue }
              : {}),
            ...(params.id ? { id: params.id } : {}),
            ...(params.sampleEvents
              ? { sampleEvents: params.sampleEvents as PineJsonValue }
              : {}),
          });
        }
        return jsonResult(result);
      },
    }),
    defineTool({
      name: AUTOMATION_SAVE_TOOL_NAME,
      label: "Save Automation",
      description:
        "Create an automation, or replace one by passing id and baseRevision. Unless the permission mode is YOLO, the user approves it on this computer before it is saved; the call waits for that decision. Without action.model, a new automation runs on this conversation's current model and thinking level, and an update keeps its model. Set action.model only when the user asks for a specific model, using ids from ui_list_models.",
      parameters: saveParams,
      prepareArguments: (args) => args as Static<typeof saveParams>,
      executionMode: "sequential",
      execute: async (_toolCallId, params) => {
        if (params.id && params.baseRevision === undefined)
          throw new Error(
            "Updating an automation needs baseRevision: call automation_get and pass the revision it returns.",
          );
        const previous = params.id
          ? (
              (await options.call({ op: "get", id: params.id })) as {
                spec?: PineJsonValue;
              }
            ).spec
          : undefined;
        const spec = withDefaultModel(
          params.spec as PineJsonValue,
          previous,
          options.currentModel(),
        );
        const validation = await options.call({ op: "validate", spec });
        const errors = validationErrors(validation);
        if (errors.length > 0) return jsonResult({ saved: false, errors });
        // Written for the approval card, which YOLO does not show.
        const explanation =
          options.getApprovalMode() === "YOLO"
            ? undefined
            : await options.explain(spec, previous).catch(() => undefined);
        const afterExternalContent = options.afterExternalContent();
        const result = params.id
          ? await options.call({
              op: "update",
              id: params.id,
              baseRevision: params.baseRevision!,
              spec,
              afterExternalContent,
              ...(explanation ? { explanation } : {}),
            })
          : await options.call({
              op: "create",
              spec,
              afterExternalContent,
              ...(explanation ? { explanation } : {}),
              ...(params.includeExisting ? { includeExisting: true } : {}),
            });
        return jsonResult(result);
      },
    }),
    defineTool({
      name: AUTOMATION_SET_ENABLED_TOOL_NAME,
      label: "Enable or Pause Automation",
      description:
        "Pause or resume an automation. Unless the permission mode is YOLO, resuming needs the user's approval on this computer; the call waits for that decision.",
      parameters: enableParams,
      prepareArguments: (args) => args as Static<typeof enableParams>,
      executionMode: "sequential",
      execute: async (_toolCallId, params) =>
        jsonResult(
          await options.call({
            op: "set-enabled",
            id: params.id,
            enabled: params.enabled,
            ...(params.includeExisting ? { includeExisting: true } : {}),
          }),
        ),
    }),
    defineTool({
      name: AUTOMATION_RUN_NOW_TOOL_NAME,
      label: "Run Automation Now",
      description:
        "Start one run of an enabled automation now, with no detected events. It returns at once; read the run's result later with automation_get.",
      parameters: idParams,
      prepareArguments: (args) => args as Static<typeof idParams>,
      execute: async (_toolCallId, params) =>
        jsonResult(await options.call({ op: "run-now", id: params.id })),
    }),
    defineTool({
      name: AUTOMATION_DELETE_TOOL_NAME,
      label: "Delete Automation",
      description:
        "Delete an automation and its run history. Unless the permission mode is YOLO, the user confirms on this computer first; the call waits for that decision.",
      parameters: idParams,
      prepareArguments: (args) => args as Static<typeof idParams>,
      executionMode: "sequential",
      execute: async (_toolCallId, params) =>
        jsonResult(await options.call({ op: "delete", id: params.id })),
    }),
  ];
}

export function createAutomationAuthoringExtension(
  options: AutomationAuthoringOptions,
): InlineExtension {
  return {
    name: "pine-automation-authoring",
    factory: (pi) => {
      const activate = () => {
        const active = pi.getActiveTools();
        const added = AUTOMATION_AUTHORING_DYNAMIC_TOOL_NAMES.filter(
          (name) => !active.includes(name),
        );
        if (added.length > 0) pi.setActiveTools([...active, ...added]);
        options.activated();
      };
      for (const tool of createAuthoringDefinitions(options, activate))
        pi.registerTool(tool);
    },
  };
}

/** The tool a run ends with; main records what it means. */
export function createAutomationReportTool(
  runId: string,
  call: AutomationHostCall,
): ToolDefinition {
  const params = Type.Object(
    {
      status: Type.Union([Type.Literal("findings"), Type.Literal("nothing")], {
        description:
          '"findings" when this run has something for the user; "nothing" when it found nothing new.',
      }),
      summary: Type.String({
        description:
          "One to three short sentences for the user's notification and the automation's activity list, in the user's language and worded for the reader the user profile describes. Never include secret values.",
        minLength: 1,
        maxLength: 4_000,
      }),
      outputs: Type.Optional(
        Type.Array(Type.String({ maxLength: 4_096 }), {
          description: "Paths of the files this run created or updated.",
          maxItems: 50,
        }),
      ),
      cursor: Type.Optional(
        Type.Unknown({
          description:
            "Small JSON value the next run receives as state.cursor, recording where this run stopped, such as the newest item handled. Omit it to keep the previous cursor.",
        }),
      ),
    },
    { additionalProperties: false },
  );
  return defineTool({
    name: AUTOMATION_REPORT_TOOL_NAME,
    label: "Report Automation Result",
    description:
      "Finish this automation run by recording whether it found something, with a short summary for the user. Call it exactly once, as the last step.",
    parameters: params,
    prepareArguments: (args) => args as Static<typeof params>,
    executionMode: "sequential",
    execute: async (_toolCallId, input) =>
      jsonResult(
        await call({
          op: "report",
          runId,
          status: input.status,
          summary: input.summary,
          ...(input.outputs ? { outputs: input.outputs } : {}),
          ...(input.cursor !== undefined
            ? { cursor: input.cursor as PineJsonValue }
            : {}),
        }),
      ),
  }) as ToolDefinition;
}
