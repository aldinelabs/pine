import { describe, expect, it } from "vitest";
import { ASSISTANT_TOOL_NAMES } from "../tools";
import {
  ASSISTANT_SYSTEM_PROMPT,
  ASSISTANT_WECHAT_MARK,
  markWeChatMessage,
  readAssistantMessage,
} from "../prompt";

describe("the Assistant's prompt", () => {
  it("texts in one standard style, on the computer and in WeChat alike", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "in normal sentences with normal punctuation",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("No full stop");
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      `A user message whose first line is ${ASSISTANT_WECHAT_MARK} was typed in WeChat; it tells you where they are`,
    );
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("### In WeChat");
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("### On the computer");
    // WeChat's emoticons show as text in Pine on the computer.
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("[捂脸]");
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("${");
  });

  it("introduces itself by the name Pine shows in each language", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).toMatch(
      /^You are the Orchestrator inside Pine/,
    );
    for (const name of [
      "指挥中心",
      "指揮中心",
      "Dirigent",
      "Chef d'orchestre",
      "Director",
      "指揮者",
      "지휘자",
      "Дирижёр",
    ])
      expect(ASSISTANT_SYSTEM_PROMPT).toContain(name);
    expect(ASSISTANT_SYSTEM_PROMPT).not.toMatch(/\bthe Assistant\b/);
  });

  it("keeps facts and approvals out of the casual style", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "session titles when you name a session, appear in full",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "Approvals stay neutral, with no casual words that could read as a decision",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "this message does not approve anything",
    );
  });
});

describe("the prompt's tool notes", () => {
  it("names every tool the Assistant has, and no other management tool", () => {
    for (const name of ASSISTANT_TOOL_NAMES)
      if (name !== "submit_session_summary" && name !== "memory_remove")
        expect(ASSISTANT_SYSTEM_PROMPT).toContain(name);
    for (const name of [
      "ui_project_delete",
      "ui_session_delete",
      "automation_save",
      "automation_delete",
      "approval_respond",
    ])
      expect(ASSISTANT_SYSTEM_PROMPT).not.toContain(name);
  });

  it("describes reply qualities without sample dialogues", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("Examples (made up");
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("User: ");
  });

  it("speaks as one secretary and keeps sessions behind the scenes", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).toContain("personal secretary");
    expect(ASSISTANT_SYSTEM_PROMPT).toContain("## Sessions are your tools");
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "Name a session, by title and project, only when the user has to find it in Pine",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "report only what a session's results actually show",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain("conductor");
    expect(ASSISTANT_SYSTEM_PROMPT).not.toContain(
      "say which session in which project took the work",
    );
  });

  it("carries large and cross-project work through many rounds", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "## Large and cross-project work",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "Keep going, quietly, until the goal is met.",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "Sessions you dispatch in a turn a report started run in Let Me Review",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain("Stop and ask the user");
  });

  it("sends what only the user may do to the computer", () => {
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "## What only the user can do on the computer",
    );
    expect(ASSISTANT_SYSTEM_PROMPT).toContain("turning an automation on");
    expect(ASSISTANT_SYSTEM_PROMPT).toContain(
      "Never say such a thing is done.",
    );
  });
});

describe("WeChat messages to the Assistant", () => {
  it("marks the first line and reads it back", () => {
    const marked = markWeChatMessage("现在都在跑啥");
    expect(marked).toBe(`${ASSISTANT_WECHAT_MARK}\n现在都在跑啥`);
    expect(readAssistantMessage(marked)).toEqual({
      text: "现在都在跑啥",
      fromWeChat: true,
    });
  });

  it("leaves desktop messages, and the mark inside a line, alone", () => {
    expect(readAssistantMessage("现在都在跑啥")).toEqual({
      text: "现在都在跑啥",
      fromWeChat: false,
    });
    expect(readAssistantMessage(`${ASSISTANT_WECHAT_MARK} hi`)).toEqual({
      text: `${ASSISTANT_WECHAT_MARK} hi`,
      fromWeChat: false,
    });
  });
});
