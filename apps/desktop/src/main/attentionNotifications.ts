import type { AskUserQuestionParams } from "@pine/rpiv-ask-user-question";
import removeMarkdown from "remove-markdown";
import type { PineJsonValue } from "../shared/agent";
import type { FolderAccessRequest } from "../shared/folderAccess";

/** Argument names whose value says at a glance what a tool call touches. */
const APPROVAL_SUBJECT_KEYS = ["command", "path", "file_path", "url"] as const;

function approvalSubject(input: PineJsonValue | undefined): string | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return undefined;
  for (const key of APPROVAL_SUBJECT_KEYS) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
}

export function approvalNotificationBody(
  toolName: string,
  input: PineJsonValue | undefined,
  chinese: boolean,
  summary?: string,
): string {
  // The notification carries an Approve action, so the authoritative tool and
  // subject always lead; the reviewer's untrusted prose only follows them.
  const subject = approvalSubject(input);
  const head = chinese
    ? subject
      ? `Pine 请求批准运行 ${toolName}：${subject}`
      : `Pine 请求批准运行 ${toolName}。`
    : subject
      ? `Pine wants approval to run ${toolName}: ${subject}`
      : `Pine wants approval to run ${toolName}.`;
  const explained = summary?.trim();
  return explained ? `${head}\n${explained}` : head;
}

/**
 * A request for folders. It has no buttons: agreeing lasts for the whole
 * conversation, so the user sees every folder on the card first.
 */
export function folderAccessNotificationBody(
  request: FolderAccessRequest,
  reason: PineJsonValue | undefined,
  chinese: boolean,
): string {
  const [first, ...others] = request.folders;
  const more = others.length;
  const head = chinese
    ? `Pine 请求访问文件夹：${first?.path ?? ""}${more ? ` 等 ${more + 1} 个` : ""}`
    : `Pine asks for access to ${first?.path ?? "a folder"}${more ? ` and ${more} more` : ""}`;
  const why = typeof reason === "string" ? reason.trim() : "";
  return why ? `${head}${chinese ? "：" : ": "}${why}` : head;
}

export function questionnaireNotificationBody(
  questionnaire: AskUserQuestionParams,
  chinese: boolean,
): string {
  const question = questionnaire.questions[0]?.question.trim();
  if (chinese)
    return question
      ? `Pine 需要你回答：${question}`
      : "Pine 需要询问你一些问题。";
  return question
    ? `Pine needs your answer: ${question}`
    : "Pine needs to ask you a few questions.";
}

/** Notification button labels, in the order their action indexes arrive. */
export function approvalNotificationActions(chinese: boolean): string[] {
  return chinese ? ["批准", "拒绝"] : ["Approve", "Deny"];
}

/**
 * A reply's text as a notification body: the model writes Markdown, which a
 * notification would show as literal `**`, `#` and backticks.
 */
export function replyNotificationBody(markdown: string): string {
  return removeMarkdown(markdown, { useImgAltText: true, gfm: true })
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** What a message sent from the quick composer in the background came to. */
export function backgroundReplyNotificationBody(
  outcome: { kind: "answered"; text: string } | { kind: "failed" },
  chinese: boolean,
): string {
  if (outcome.kind === "failed")
    return chinese
      ? "Pine 没能完成回答，点按查看发生了什么。"
      : "Pine couldn’t finish answering. Click to see what happened.";
  return (
    replyNotificationBody(outcome.text) ||
    (chinese ? "Pine 已回答。" : "Pine has answered.")
  );
}
