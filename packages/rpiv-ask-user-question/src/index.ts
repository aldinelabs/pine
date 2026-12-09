import { type Static, Type } from "typebox";

export const ASK_USER_QUESTION_TOOL_NAME = "ask_user_question";
export const MAX_QUESTIONS = 4;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;
export const MAX_HEADER_LENGTH = 16;
export const MAX_LABEL_LENGTH = 60;
/** Longest an Autonomous Work question may wait for a reply: 20 minutes. */
export const MAX_TIMEOUT_SECONDS = 1200;
export const RESERVED_LABELS = ["Other", "Type something.", "Next"] as const;

export const AskUserQuestionOptionSchema = Type.Object({
  label: Type.String({
    maxLength: MAX_LABEL_LENGTH,
    description:
      "The choice in 1-5 words, as the user will read it. When you recommend a choice, put it first and end its label with (Recommended).",
  }),
  description: Type.String({
    description:
      "What picking this choice means for the user, or the trade-off it carries.",
  }),
  preview: Type.Optional(
    Type.String({
      description:
        "Markdown preview of the concrete result this choice would produce. Only for single-select questions, and only when seeing the results side by side helps the user choose.",
    }),
  ),
});

export const AskUserQuestionSchema = Type.Object({
  question: Type.String({
    description: "The full question, as the user will read it.",
  }),
  header: Type.String({
    maxLength: MAX_HEADER_LENGTH,
    description: "Short title for the question, up to 16 characters.",
  }),
  options: Type.Array(AskUserQuestionOptionSchema, {
    minItems: MIN_OPTIONS,
    maxItems: MAX_OPTIONS,
    description: "Two to four distinct choices.",
  }),
  multiSelect: Type.Optional(
    Type.Boolean({
      default: false,
      description:
        "Let the user pick more than one choice, for choices that do not exclude each other.",
    }),
  ),
});

export const AskUserQuestionParamsSchema = Type.Object({
  questions: Type.Array(AskUserQuestionSchema, {
    minItems: 1,
    maxItems: MAX_QUESTIONS,
    description: "One to four questions, shown together in one prompt.",
  }),
  timeout: Type.Optional(
    Type.Number({
      minimum: 1,
      maximum: MAX_TIMEOUT_SECONDS,
      description: `Seconds to wait for a reply (1-${MAX_TIMEOUT_SECONDS}). Required in Autonomous Work mode, where an unanswered prompt then returns a timeout and you continue on your own; other modes ignore it and wait until the user responds.`,
    }),
  ),
});

export type AskUserQuestionOption = Static<typeof AskUserQuestionOptionSchema>;
export type AskUserQuestion = Static<typeof AskUserQuestionSchema>;
export type AskUserQuestionParams = Static<typeof AskUserQuestionParamsSchema>;

export type AskUserQuestionError =
  | "no_questions"
  | "too_many_questions"
  | "empty_options"
  | "duplicate_question"
  | "duplicate_option_label"
  | "reserved_label"
  | "invalid_timeout"
  | "missing_timeout";

export interface AskUserQuestionAnswer {
  questionIndex: number;
  question: string;
  kind: "option" | "custom" | "multi";
  answer: string | null;
  selected?: string[];
  preview?: string;
}

export interface AskUserQuestionResult {
  answers: AskUserQuestionAnswer[];
  cancelled: boolean;
  timedOut?: boolean;
  timeoutSeconds?: number;
  error?: AskUserQuestionError;
}

export interface AskUserQuestionSubmission {
  answers: Array<{
    questionIndex: number;
    selectedOptionIndexes: number[];
    customAnswer?: string;
  }>;
  cancelled: boolean;
}

export type AskUserQuestionValidation =
  { ok: true } | { ok: false; error: AskUserQuestionError; message: string };

/**
 * Pine passes its own system prompt, so pi never renders the snippet and
 * guidelines. The description carries all guidance; the guideline array stays
 * empty and exported because the tool definition still references it.
 */
export const ASK_USER_QUESTION_PROMPT_SNIPPET =
  "Ask the user multiple-choice questions and wait for the answers";

export const ASK_USER_QUESTION_PROMPT_GUIDELINES: readonly string[] = [];

export const ASK_USER_QUESTION_DESCRIPTION = `Show the user one to four multiple-choice questions in one prompt and return their answers. Use it when you need a decision the user should make, such as a preference, a requirement, or a trade-off, and ask everything you currently need in one call rather than one question at a time. The user reads the questions, labels, and descriptions, so write them for the reader the user profile describes. For a general user, use everyday words without program names, technical terms, or abbreviations, and describe what each choice changes for them rather than how it works. Each question has two to four choices, each with a short label and a description. The user can always type their own answer, so do not add choices labelled Other, Type something., or Next.`;

function normalizeLineTerminators(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/\r/g, "");
}

export function normalizeAskUserQuestionParams(
  params: AskUserQuestionParams,
): AskUserQuestionParams {
  return {
    ...(params.timeout !== undefined ? { timeout: params.timeout } : {}),
    questions: params.questions.map((question) => ({
      ...question,
      question: normalizeLineTerminators(question.question),
      header: normalizeLineTerminators(question.header),
      options: question.options.map((option) => ({
        ...option,
        label: normalizeLineTerminators(option.label),
        description: normalizeLineTerminators(option.description),
        ...(option.preview !== undefined
          ? { preview: normalizeLineTerminators(option.preview) }
          : {}),
      })),
    })),
  };
}

export function validateAskUserQuestion(
  params: AskUserQuestionParams,
): AskUserQuestionValidation {
  if (
    params.timeout !== undefined &&
    (!Number.isFinite(params.timeout) ||
      params.timeout < 1 ||
      params.timeout > MAX_TIMEOUT_SECONDS)
  ) {
    return {
      ok: false,
      error: "invalid_timeout",
      message: `Error: timeout must be between 1 and ${MAX_TIMEOUT_SECONDS} seconds`,
    };
  }
  if (params.questions.length === 0) {
    return {
      ok: false,
      error: "no_questions",
      message: "Error: At least one question is required",
    };
  }
  if (params.questions.length > MAX_QUESTIONS) {
    return {
      ok: false,
      error: "too_many_questions",
      message: `Error: At most ${MAX_QUESTIONS} questions are allowed per invocation`,
    };
  }

  const seenQuestions = new Set<string>();
  for (const question of params.questions) {
    if (seenQuestions.has(question.question)) {
      return {
        ok: false,
        error: "duplicate_question",
        message: "Error: Question text must be unique within an invocation",
      };
    }
    seenQuestions.add(question.question);
  }

  const reservedLabels = new Set<string>(RESERVED_LABELS);
  for (const question of params.questions) {
    if (question.options.length < MIN_OPTIONS) {
      return {
        ok: false,
        error: "empty_options",
        message: `Error: Each question requires at least ${MIN_OPTIONS} options`,
      };
    }
    const seenLabels = new Set<string>();
    for (const option of question.options) {
      if (reservedLabels.has(option.label)) {
        return {
          ok: false,
          error: "reserved_label",
          message: `Error: Option label is reserved (${RESERVED_LABELS.join(", ")}). The user can always type their own answer, so leave that choice out.`,
        };
      }
      if (seenLabels.has(option.label)) {
        return {
          ok: false,
          error: "duplicate_option_label",
          message: "Error: Option labels must be unique within a question",
        };
      }
      seenLabels.add(option.label);
    }
  }
  return { ok: true };
}

export function resolveAskUserQuestionSubmission(
  params: AskUserQuestionParams,
  submission: AskUserQuestionSubmission,
): AskUserQuestionResult {
  if (submission.cancelled) return { answers: [], cancelled: true };

  const answers = submission.answers.flatMap<AskUserQuestionAnswer>(
    (submissionAnswer) => {
      const question = params.questions[submissionAnswer.questionIndex];
      if (!question) return [];
      const customAnswer = submissionAnswer.customAnswer?.trim();
      const selectedOptions = submissionAnswer.selectedOptionIndexes.flatMap(
        (optionIndex) => {
          const option = question.options[optionIndex];
          return option ? [option] : [];
        },
      );

      if (question.multiSelect) {
        const selected = selectedOptions.map((option) => option.label);
        if (customAnswer) selected.push(customAnswer);
        return selected.length > 0
          ? [
              {
                questionIndex: submissionAnswer.questionIndex,
                question: question.question,
                kind: "multi",
                answer: null,
                selected,
              },
            ]
          : [];
      }

      if (customAnswer) {
        return [
          {
            questionIndex: submissionAnswer.questionIndex,
            question: question.question,
            kind: "custom",
            answer: customAnswer,
          },
        ];
      }

      const option = selectedOptions[0];
      return option
        ? [
            {
              questionIndex: submissionAnswer.questionIndex,
              question: question.question,
              kind: "option",
              answer: option.label,
              ...(option.preview ? { preview: option.preview } : {}),
            },
          ]
        : [];
    },
  );

  return { answers, cancelled: answers.length === 0 };
}

function formatAnswer(answer: AskUserQuestionAnswer): string {
  if (answer.kind === "multi") {
    return answer.selected?.length ? answer.selected.join(", ") : "(no input)";
  }
  return answer.answer?.length ? answer.answer : "(no input)";
}

export function buildAskUserQuestionToolResult(
  result: AskUserQuestionResult,
  params: AskUserQuestionParams,
) {
  if (result.cancelled) {
    return {
      content: [
        {
          type: "text" as const,
          text: result.timedOut
            ? `User response timed out after ${result.timeoutSeconds} seconds. Continue using the information already available.`
            : "The user closed the questions without answering. Continue with the information you have, or ask in your reply if you cannot proceed without an answer.",
        },
      ],
      details: result,
    };
  }

  const segments = params.questions.flatMap((_, questionIndex) => {
    const answer = result.answers.find(
      (candidate) => candidate.questionIndex === questionIndex,
    );
    if (!answer) return [];
    const preview = answer.preview
      ? `. selected preview: ${answer.preview}`
      : "";
    return [`"${answer.question}"="${formatAnswer(answer)}"${preview}.`];
  });
  return {
    content: [
      {
        type: "text" as const,
        text: `User has answered your questions: ${segments.join(" ")} You can now continue with the user's answers in mind.`,
      },
    ],
    details: result,
  };
}
