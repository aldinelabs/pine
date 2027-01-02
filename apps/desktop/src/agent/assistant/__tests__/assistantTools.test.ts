import { describe, expect, it, vi } from "vitest";
import type {
  AssistantHostOperation,
  AssistantHostResult,
} from "../../../shared/assistant";
import type {
  AgentHostRequest,
  AgentHostResponse,
  GateDecision,
} from "../../protocol";
import { createMemoryToolDefinitions } from "../../memory/tools";
import type { PineMemoryRepository } from "../../memory/repository";
import {
  ASSISTANT_BLOCKED_TOOL_REASON,
  ASSISTANT_TOOL_NAMES,
  createAssistantToolDefinitions,
  createAssistantToolGuardExtension,
  isAssistantTool,
} from "../tools";

type ToolCallHandler = (event: { toolName: string }) => unknown;

/** The guard's tool_call handler, taken from its extension factory. */
function guardHandler(): ToolCallHandler {
  let handler: ToolCallHandler | undefined;
  const pi = {
    on: (event: string, listener: ToolCallHandler) => {
      if (event === "tool_call") handler = listener;
    },
  };
  const extension = createAssistantToolGuardExtension() as unknown as {
    factory: (api: typeof pi) => unknown;
  };
  void extension.factory(pi);
  if (!handler) throw new Error("The guard registered no tool_call handler.");
  return handler;
}

function context(
  answer: (request: AgentHostRequest) => AgentHostResponse = () => {
    throw new Error("unexpected host request");
  },
  decision: GateDecision = { kind: "allow" },
) {
  const requestHost = vi.fn((request: AgentHostRequest) =>
    Promise.resolve(answer(request)),
  );
  const requestApproval = vi.fn(() => Promise.resolve(decision));
  const reviewOutOfScope = vi.fn(() => Promise.resolve(decision));
  return {
    requestHost,
    requestApproval,
    reviewOutOfScope,
    getApprovalMode: () => "auto-approve" as const,
    getLocale: () => "zh-CN" as const,
    memoryTools: createMemoryToolDefinitions({
      afterExternalContent: () => false,
      getApprovalMode: () => "auto-approve",
      getGate: () => null,
      isEnabled: () => true,
      repository: {} as PineMemoryRepository,
      sessionId: () => "orchestrator",
    }),
  };
}

function run(name: string, ctx: ReturnType<typeof context>, params: object) {
  return tool(name, ctx).execute(
    "call",
    params,
    undefined,
    undefined,
    undefined as never,
  );
}

/** Answers Assistant operations by op; anything else fails the test. */
function assistantHost(
  results: Record<string, (operation: AssistantHostOperation) => unknown>,
) {
  return (request: AgentHostRequest): AgentHostResponse => {
    if (request.kind !== "assistant")
      throw new Error(`unexpected ${request.kind} request`);
    const answer = results[request.operation.op];
    if (!answer) throw new Error(`unexpected ${request.operation.op}`);
    return {
      kind: "assistant",
      result: {
        op: request.operation.op,
        ...(answer(request.operation) as object),
      } as AssistantHostResult,
    };
  };
}

const BLOG = "44444444-4444-4444-8444-444444444444";
const SESSION = "22222222-2222-4222-8222-222222222222";

function sessionFact(dispatched: boolean, watched = false) {
  return {
    session: {
      sessionId: SESSION,
      projectId: BLOG,
      projectName: "Blog",
      title: "修首页",
      state: "running",
      dispatched,
      watched,
    },
  };
}

function tool(name: string, ctx = context()) {
  const found = createAssistantToolDefinitions(ctx).find(
    (definition) => definition.name === name,
  );
  if (!found) throw new Error(`No ${name}`);
  return found;
}

describe("the Assistant's tools", () => {
  it("are exactly the allowlist, in its order, with recall from the context extension", () => {
    expect([
      ...createAssistantToolDefinitions(context()).map(
        (definition) => definition.name,
      ),
      "recall",
    ]).toEqual([...ASSISTANT_TOOL_NAMES]);
  });

  it("are the allowlist: none opens a file, one only sends a session's to WeChat", () => {
    expect([...ASSISTANT_TOOL_NAMES]).toEqual([
      "pine_overview",
      "dispatch_task",
      "session_digest",
      "watch_session",
      "stay_quiet",
      "ui_session_search",
      "ui_session_read",
      "ui_session_send",
      "ui_session_stop",
      "ui_session_rename",
      "send_session_file",
      "automation_list",
      "automation_get",
      "automation_set_enabled",
      "automation_run_now",
      "ui_project_list",
      "ui_project_create",
      "ui_project_update",
      "settings_read",
      "datetime",
      "memory_read",
      "memory_save",
      "memory_remove",
      "submit_session_summary",
      "recall",
    ]);
  });

  it("include nothing that does work", () => {
    for (const name of [
      "bash",
      "privileged_bash",
      "powershell",
      "read",
      "write",
      "edit",
      "grep",
      "find",
      "ls",
      "bg_run",
      "web_search",
      "web_fetch",
      "ui_session_new",
      "ui_session_delete",
      "ui_session_organize",
      "ui_project_delete",
      "automation_save",
      "automation_delete",
      "automation_check",
      "activate_automation_authoring",
      "activate_computer_use",
      "activate_pine_ops",
      "ui_submit_artifact",
    ])
      expect(isAssistantTool(name)).toBe(false);
  });
});

describe("the Assistant's tool guard", () => {
  it("refuses any tool off the list", () => {
    const handler = guardHandler();
    for (const toolName of [
      "bash",
      "write",
      "mcp__files__write",
      "ui_project_delete",
      "automation_save",
      "x",
    ])
      expect(handler({ toolName })).toEqual({
        block: true,
        reason: ASSISTANT_BLOCKED_TOOL_REASON,
      });
  });

  it("lets every listed tool through", () => {
    const handler = guardHandler();
    for (const toolName of ASSISTANT_TOOL_NAMES)
      expect(handler({ toolName })).toBeUndefined();
  });
});

describe("dispatch_task", () => {
  it("passes the attachment ids it names on to Pine, once each", async () => {
    const ctx = context(() => ({
      kind: "assistant",
      result: {
        op: "dispatch",
        sessionId: "s-1",
        projectId: "p-1",
        projectName: "Blog",
        approvalMode: "auto-approve",
        attachments: 1,
      },
    }));
    const result = await run("dispatch_task", ctx, {
      projectId: "p-1",
      title: "看报表",
      message: "分析附件里的报表",
      attachmentIds: [" att_1 ", "att_1", ""],
    });

    expect(ctx.requestHost).toHaveBeenCalledExactlyOnceWith({
      kind: "assistant",
      operation: expect.objectContaining({
        op: "dispatch",
        attachmentIds: ["att_1"],
      }) as unknown,
    });
    expect(JSON.stringify(result.content)).toContain("with 1 attachment");
  });

  it("dispatches in the Assistant's own mode by default", async () => {
    const ctx = context(() => ({
      kind: "assistant",
      result: {
        op: "dispatch",
        sessionId: "s-1",
        projectId: "p-1",
        projectName: "Blog",
        approvalMode: "auto-approve",
      },
    }));
    const result = await tool("dispatch_task", ctx).execute(
      "call",
      { projectId: " p-1 ", title: "修首页", message: " 修一下首页样式 " },
      undefined,
      undefined,
      undefined as never,
    );

    expect(ctx.requestHost).toHaveBeenCalledExactlyOnceWith({
      kind: "assistant",
      operation: {
        op: "dispatch",
        projectId: "p-1",
        title: "修首页",
        message: "修一下首页样式",
        approvalMode: "auto-approve",
        locale: "zh-CN",
      },
    });
    expect(JSON.stringify(result.content)).toContain("s-1");
  });

  it("never dispatches a session less supervised than the Assistant", async () => {
    const ctx = context();
    await expect(
      tool("dispatch_task", ctx).execute(
        "call",
        { projectId: "p-1", title: "t", message: "m", approvalMode: "YOLO" },
        undefined,
        undefined,
        undefined as never,
      ),
    ).rejects.toThrow(/cannot use YOLO/);
    expect(ctx.requestHost).not.toHaveBeenCalled();
  });
});

describe("acting on sessions", () => {
  it("sends to a dispatched session without asking", async () => {
    const ctx = context(
      assistantHost({
        session: () => sessionFact(true),
        "session-send": () => ({ delivered: "steer" }),
      }),
    );
    await run("ui_session_send", ctx, {
      projectId: BLOG,
      sessionId: SESSION,
      message: " 顺便把页脚也改了 ",
    });
    expect(ctx.reviewOutOfScope).not.toHaveBeenCalled();
    expect(ctx.requestApproval).not.toHaveBeenCalled();
    expect(ctx.requestHost).toHaveBeenLastCalledWith({
      kind: "assistant",
      operation: {
        op: "session-send",
        projectId: BLOG,
        sessionId: SESSION,
        message: "顺便把页脚也改了",
        locale: "zh-CN",
        confirmed: false,
      },
    });
  });

  it("has touching a session it did not dispatch reviewed, without a card of its own", async () => {
    const ctx = context(
      assistantHost({
        session: () => sessionFact(false),
        "session-stop": () => ({ stopped: true }),
      }),
    );
    await run("ui_session_stop", ctx, { projectId: BLOG, sessionId: SESSION });
    expect(ctx.reviewOutOfScope).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        toolName: "ui_session_stop",
        evidence: expect.stringContaining("did not dispatch") as string,
      }),
    );
    expect(ctx.requestApproval).not.toHaveBeenCalled();
    expect(ctx.requestHost).toHaveBeenLastCalledWith({
      kind: "assistant",
      operation: {
        op: "session-stop",
        projectId: BLOG,
        sessionId: SESSION,
        confirmed: true,
      },
    });
  });

  it("changes nothing when the review says no", async () => {
    const ctx = context(assistantHost({ session: () => sessionFact(false) }), {
      kind: "deny",
      reason: "Nobody asked for it.",
    });
    const result = await run("ui_session_rename", ctx, {
      projectId: BLOG,
      sessionId: SESSION,
      title: "新标题",
    });
    expect(ctx.requestHost).toHaveBeenCalledOnce();
    expect(JSON.stringify(result.content)).toContain(
      "did not rename the session. Nobody asked for it.",
    );
  });
});

describe("watch_session", () => {
  const params = { projectId: ` ${BLOG} `, sessionId: SESSION };
  const watching = (dispatched: boolean, watched: boolean, changed: boolean) =>
    context(
      assistantHost({
        "session-watch": () => ({
          ...sessionFact(dispatched, watched),
          changed,
        }),
      }),
    );

  it("follows a session without a review, since it only listens", async () => {
    const ctx = watching(false, true, true);
    const result = await run("watch_session", ctx, { ...params, watch: true });

    expect(ctx.requestHost).toHaveBeenCalledExactlyOnceWith({
      kind: "assistant",
      operation: {
        op: "session-watch",
        projectId: BLOG,
        sessionId: SESSION,
        watch: true,
      },
    });
    expect(ctx.reviewOutOfScope).not.toHaveBeenCalled();
    expect(ctx.requestApproval).not.toHaveBeenCalled();
    expect(JSON.stringify(result.content)).toContain(
      "Watching “修首页” in Blog. It is running now",
    );
  });

  it("says what was so already", async () => {
    const said = async (
      ctx: ReturnType<typeof context>,
      watch: boolean,
    ): Promise<string> =>
      JSON.stringify(
        (await run("watch_session", ctx, { ...params, watch })).content,
      );

    expect(await said(watching(false, true, false), true)).toContain(
      "Already watching",
    );
    expect(await said(watching(false, false, true), false)).toContain(
      "Stopped watching",
    );
    expect(await said(watching(false, false, false), false)).toContain(
      "You were not watching",
    );
    expect(await said(watching(true, false, false), true)).toContain(
      "reports here already",
    );
    expect(await said(watching(true, false, false), false)).toContain(
      "keeps reporting here",
    );
  });

  it("is what makes a message's answer come back here", async () => {
    const sent = async (watched: boolean): Promise<string> => {
      const ctx = context(
        assistantHost({
          session: () => sessionFact(false, watched),
          "session-send": () => ({ delivered: "turn" }),
        }),
      );
      const result = await run("ui_session_send", ctx, {
        projectId: BLOG,
        sessionId: SESSION,
        message: "进展如何",
      });
      // Watching a session does not let it act on it unreviewed.
      expect(ctx.reviewOutOfScope).toHaveBeenCalledOnce();
      return JSON.stringify(result.content);
    };

    expect(await sent(true)).toContain("Pine reports back here");
    expect(await sent(false)).toContain("call watch_session");
  });
});

describe("automations", () => {
  const detail = (runRefusal?: string) => ({
    automation: {
      id: "a-1",
      projectId: BLOG,
      projectName: "Blog",
      name: "日报",
      status: "active",
      triggers: ["schedule"],
      running: false,
      reads: [],
      writes: [],
      network: [],
      ...(runRefusal ? { runRefusal } : {}),
    },
  });

  it("never turns one on", async () => {
    const ctx = context();
    const result = await run("automation_set_enabled", ctx, {
      projectId: BLOG,
      automationId: "a-1",
      enabled: true,
    });
    expect(ctx.requestHost).not.toHaveBeenCalled();
    expect(JSON.stringify(result.content)).toContain(".auto <name> on");
  });

  it("turns one off", async () => {
    const ctx = context(
      assistantHost({
        "automation-disable": () => ({ name: "日报", changed: true }),
      }),
    );
    await run("automation_set_enabled", ctx, {
      projectId: BLOG,
      automationId: "a-1",
      enabled: false,
    });
    expect(ctx.requestHost).toHaveBeenCalledOnce();
  });

  it("runs one only after the user confirms on a card", async () => {
    const ctx = context(
      assistantHost({
        automation: () => detail(),
        "automation-run": () => ({ name: "日报" }),
      }),
    );
    await run("automation_run_now", ctx, {
      projectId: BLOG,
      automationId: "a-1",
    });
    expect(ctx.requestApproval).toHaveBeenCalledOnce();
    expect(ctx.requestHost).toHaveBeenLastCalledWith({
      kind: "assistant",
      operation: { op: "automation-run", projectId: BLOG, automationId: "a-1" },
    });
  });

  it("does not ask when the WeChat rules refuse the run", async () => {
    const ctx = context(
      assistantHost({ automation: () => detail("It is not on.") }),
    );
    const result = await run("automation_run_now", ctx, {
      projectId: BLOG,
      automationId: "a-1",
    });
    expect(ctx.requestApproval).not.toHaveBeenCalled();
    expect(JSON.stringify(result.content)).toContain("It is not on.");
  });
});

describe("projects", () => {
  it("creates one only after the user confirms on a card", async () => {
    const ctx = context((request) => {
      if (request.kind !== "project") throw new Error(request.kind);
      return {
        kind: "project",
        result: { op: "create", projectId: BLOG, projectName: "Blog" },
      };
    });
    await run("ui_project_create", ctx, {
      name: "Blog",
      folders: [{ path: "/Users/me/blog" }],
    });
    expect(ctx.requestApproval).toHaveBeenCalledOnce();
  });

  it("has no delete, and no prompt notes about one", () => {
    const tools = createAssistantToolDefinitions(context());
    for (const definition of tools)
      expect(
        JSON.stringify({
          description: definition.description,
          snippet: definition.promptSnippet,
          guidelines: definition.promptGuidelines,
        }),
      ).not.toContain("ui_project_delete");
  });
});
