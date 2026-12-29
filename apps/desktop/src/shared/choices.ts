/**
 * What the user chose in an interface block, as the message that answers it
 * carries it. The block ends the message, after whatever the button says:
 * the agent reads every value by its name, and Pine shows people only
 * `shown`, in the words the block itself used.
 */

/** One answer as people read it: the field's label and what was chosen. */
export interface PineChoice {
  /** The field's label; absent for a ticked box, whose text says it all. */
  label?: string;
  text: string;
}

export interface PineChoices {
  /** The block's values by variable name, for the agent. */
  values: Record<string, unknown>;
  /** What the button attached for the agent. */
  context?: unknown;
  shown: PineChoice[];
}

export interface ParsedChoicesMessage {
  choices?: PineChoices;
  prompt: string;
}

const CHOICES_BLOCK_START = '<pine_choices version="1">';
const CHOICES_BLOCK_END = "</pine_choices>";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChoice(value: unknown): value is PineChoice {
  return (
    isRecord(value) &&
    typeof value.text === "string" &&
    value.text.length > 0 &&
    (value.label === undefined ||
      (typeof value.label === "string" && value.label.length > 0))
  );
}

export function serializeChoicesMessage(
  choices: PineChoices | undefined,
  prompt: string,
): string {
  const text = prompt.trim();
  if (!choices) return text;
  // Escaped, so nothing typed into a field can look like the block's own tag.
  const payload = JSON.stringify(choices).replace(/</g, "\\u003c");
  const block = [CHOICES_BLOCK_START, payload, CHOICES_BLOCK_END].join("\n");
  return text ? `${text}\n\n${block}` : block;
}

export function parseChoicesMessage(message: string): ParsedChoicesMessage {
  const end = `\n${CHOICES_BLOCK_END}`;
  const body = message.trimEnd();
  if (!body.endsWith(end)) return { prompt: message };
  const start = body.lastIndexOf(`${CHOICES_BLOCK_START}\n`);
  if (start < 0 || (start > 0 && body[start - 1] !== "\n"))
    return { prompt: message };
  try {
    const payload = JSON.parse(
      body.slice(start + CHOICES_BLOCK_START.length + 1, -end.length),
    ) as unknown;
    if (
      !isRecord(payload) ||
      !isRecord(payload.values) ||
      !Array.isArray(payload.shown) ||
      !payload.shown.every(isChoice)
    )
      return { prompt: message };
    return {
      choices: {
        values: payload.values,
        ...(payload.context !== undefined && { context: payload.context }),
        shown: payload.shown,
      },
      prompt: body.slice(0, start).trimEnd(),
    };
  } catch {
    return { prompt: message };
  }
}

/** The answers as one line people can read: `Plan: Pro; Send reminders`. */
export function choicesInWords(choices: PineChoices): string {
  return choices.shown
    .map(({ label, text }) => (label ? `${label}: ${text}` : text))
    .join("; ");
}

/** A message with its answers written after it, in words. */
export function withChoicesInWords(
  prompt: string,
  choices: PineChoices | undefined,
): string {
  const words = choices ? choicesInWords(choices) : "";
  if (!words) return prompt;
  return prompt.trim() ? `${prompt} (${words})` : words;
}

/**
 * The message with every value written out by name, for a model that judges
 * or sums up what the user said: it needs what was left out too.
 */
export function withChoiceValues(message: string): string {
  const { choices, prompt } = parseChoicesMessage(message);
  if (!choices) return message;
  const values = Object.entries(choices.values).map(
    ([name, value]) =>
      `${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`,
  );
  if (choices.context !== undefined)
    values.push(
      `context: ${
        typeof choices.context === "string"
          ? choices.context
          : JSON.stringify(choices.context)
      }`,
    );
  return [prompt, ...(values.length ? [`(${values.join("; ")})`] : [])]
    .filter(Boolean)
    .join("\n\n");
}
