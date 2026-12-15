import {
  defineTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import { REPORT_PROGRESS_TOOL_NAME } from "../shared/agent";

// The acknowledgement is the last thing the model reads before its next step,
// so it repeats the rule a misused report breaks: the turn still ends with a
// normal reply, and that reply does not restate the report.
const ACK_TAIL =
  "Continue working now; when the work is done, end with a normal reply that builds on this report instead of repeating it.";
export const REPORT_PROGRESS_ACK = `Shown to the user as reply text. ${ACK_TAIL}`;
/** Soft limit: longer reports are still shown, the result asks for brevity. */
export const REPORT_PROGRESS_LONG_CONTENT_CHARS = 4_000;
export const REPORT_PROGRESS_LONG_ACK = `Shown to the user as reply text. That report was long: keep interim reports brief and save the full write-up for the final reply. ${ACK_TAIL}`;

// Pine passes its own system prompt, so pi does not render promptSnippet or
// promptGuidelines: the description has to carry the guidance by itself.
const DESCRIPTION = [
  "Show the user your approach to a task, an interim answer or a key finding while you keep working. Pine displays `content` in the conversation exactly like your normal reply text (Markdown, including LaTeX math, and interactive answer blocks when those are enabled), not as a tool call. The tool does nothing else: it has no side effects, needs no approval, and its result only confirms that the text was shown.",
  "",
  "A report and the text you write before a tool call serve different purposes, because Pine can show them differently. In the standard transcript style, the default, that text appears below the heading of the current group of tool calls while you work. Each new passage replaces the previous one, and the group folds up when it ends, so afterwards the user finds the text only by expanding the group. A report stays in the conversation and ends the current group; the work after it starts a new one. In the verbose style, both stay in view in order. In either style, use a report for the steps the user will want to review or look back on, and the text before a tool call for passing progress notes and small findings along the way. Write each piece of content in one of the two, never both, because the user may see both.",
  "",
  "When to report:",
  "- When the user's message gives you a task to carry out, always open the turn by calling report_progress with your approach, in your first step, before or together with the first other tool calls. In one short paragraph, give the rough plan, the boundaries you will keep to and the principles that guide your choices, so the user knows how you will go about the task before they start waiting and can correct it early. Base it on what you know so far; it is an outline, not a list of steps. Report the approach again only if it changes in a way the user should know about.",
  "- When the message is a question that needs slow work (searching or fetching the web, reading or searching files, running commands, long reasoning), open instead with a brief preliminary answer from what you already know, then continue and finish with the refined or final answer. If your knowledge or your reasoning so far already points to a likely answer, report it first, clearly marked as preliminary and still to be verified, instead of keeping it to yourself until the slow work is done. Present it as what you know as of your knowledge; do not guess today's date. One opening report is enough: when a message is both a task and a question, cover the approach and any preliminary answer in the same report.",
  "- Exception: when the question is strongly time-sensitive, so that an unverified answer would almost certainly be wrong or misleading, look it up before giving any answer. This covers the latest software versions or releases, current events and news, prices and exchange rates, scores, weather and other live data. Facts that change only occasionally, such as an annual award, are not this exception.",
  "- During the work, report its key steps and the parts of the process the user should know about, so they can use a result, correct you or redirect the work without waiting for the end. These are usually an initial conclusion, the cause of a problem, a substantial finished part, or a discovery that changes the direction of the work. Judge by whether the user would want to know it now, not by how many steps have passed. Routine steps need no report, because frequent small updates bury the ones that matter.",
  "- In work made of several independent parts, such as many questions to answer or items to look up or fix, report solved parts as you go instead of waiting for all of them. Group small parts, and parts solved in the same step, into one report.",
  "- Every report brings the user something new that matters to them; until you have that, keep working. When you can give the complete answer right away, with no tool calls or other slow work, answer directly.",
  "",
  "How to write a report:",
  "- Lead with substance: the approach, preliminary answer, conclusion, finding or solved part, plus what is still uncertain and what you will verify next.",
  "- You may issue it together with other tool calls in the same step, so reporting does not hold up the work.",
  "- Write in the language the user is using, for the reader the user profile describes, and keep each report short: a few sentences to a few short paragraphs.",
  "- Each report is rendered on its own, separately from the final reply. If a report cites web sources with footnote markers such as [^1], define those footnotes at the end of that same report, and define them again in the final reply if it cites them too.",
  "",
  "A report never replaces the final answer: always end the turn with a normal reply. The user has already read your reports, so the final reply confirms, corrects or extends them instead of repeating them word for word; after per-part reports, it covers the remaining parts and a short wrap-up.",
  "",
  "After the call returns, continue the work immediately. Do not stop and do not wait for the user to respond.",
].join("\n");

const reportProgressParams = Type.Object({
  // No maxLength: the text is already on screen when the arguments are
  // validated, so rejecting it would report a failure the user never saw.
  content: Type.String({
    minLength: 1,
    description:
      "Markdown shown to the user as reply text; interactive answer blocks work here too when enabled. Lead with the approach, preliminary answer, finding or solved part, mark what is not yet verified, and keep it short.",
  }),
});

type ReportProgressParams = Static<typeof reportProgressParams>;

/**
 * pi coerces scalars to strings when it validates, but the transcript shows
 * `content` only when the call carries a string. Dropping any other value
 * makes validation fail, so the model is never told that something the user
 * cannot see was shown.
 */
function withoutNonStringContent(args: unknown): ReportProgressParams {
  if (typeof args !== "object" || args === null || Array.isArray(args))
    return args as ReportProgressParams;
  const { content, ...rest } = args as Record<string, unknown>;
  return (
    typeof content === "string" || content === undefined ? args : rest
  ) as ReportProgressParams;
}

/**
 * Lets the model show an interim answer and keep working in the same turn.
 * The transcript renders the call's `content` as reply text; running the tool
 * only acknowledges it, so it has no side effects and needs no approval.
 */
export function createReportProgressToolDefinition(): ToolDefinition {
  return defineTool({
    name: REPORT_PROGRESS_TOOL_NAME,
    label: "Report Progress",
    description: DESCRIPTION,
    promptSnippet: `Show the user your approach to a task, a preliminary answer, a key finding or a solved part, then keep working`,
    parameters: reportProgressParams,
    prepareArguments: withoutNonStringContent,
    execute: (_toolCallId, params) => {
      if (params.content.trim() === "")
        throw new Error(
          "content is empty; nothing was shown. Pass the Markdown to show the user, or skip this tool.",
        );
      const text =
        params.content.length > REPORT_PROGRESS_LONG_CONTENT_CHARS
          ? REPORT_PROGRESS_LONG_ACK
          : REPORT_PROGRESS_ACK;
      return Promise.resolve({
        content: [{ type: "text" as const, text }],
        details: {},
      });
    },
  }) as ToolDefinition;
}
