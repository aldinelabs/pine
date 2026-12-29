import {
  serializeChoicesMessage,
  type PineChoice,
  type PineChoices,
} from "./choices";
import { intelligentUiOptions } from "./intelligentUi";
import { withUnit } from "./intelligentUiUnits";

/**
 * The text an interface block sends to the assistant. Framework-free, so the
 * renderer (a click) and the WeChat bridge (a numbered reply) send the same
 * message for the same choice.
 */

/** A control as drawn: its component and evaluated props. */
export interface IntelligentUiControl {
  type: string;
  props: Record<string, unknown>;
}

/** The variable a `$variable` argument is bound to. */
function boundVariable(raw: unknown): string | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { __reactive, target } = raw as Record<string, unknown>;
  return __reactive === "assign" && typeof target === "string"
    ? target
    : undefined;
}

/** A value as the agent gets it; undefined for one that is empty. */
function plainValue(value: unknown): unknown {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "object" && !Array.isArray(value) && "value" in value)
    return plainValue(value.value);
  return value;
}

function line(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
}

/** The first words inside a node, for a card that is picked by a press. */
function firstWords(node: unknown): string {
  if (typeof node === "string") return line(node);
  if (Array.isArray(node)) {
    for (const child of node) {
      const words = firstWords(child);
      if (words) return words;
    }
    return "";
  }
  if (typeof node !== "object" || node === null) return "";
  const props = (node as { props?: unknown }).props;
  if (typeof props !== "object" || props === null) return "";
  const { title, text, label, children } = props as Record<string, unknown>;
  return line(title) || firstWords(text) || line(label) || firstWords(children);
}

/** The variable a press sets, with the text it sets it to if fixed. */
function pressSets(
  action: unknown,
): { target: string; literal?: string } | undefined {
  if (typeof action !== "object" || action === null) return undefined;
  const { steps } = action as { steps?: unknown };
  for (const step of Array.isArray(steps) ? steps : [action]) {
    if (typeof step !== "object" || step === null) continue;
    const { type, target, valueAST } = step as Record<string, unknown>;
    if (type !== "set" || typeof target !== "string") continue;
    const ast = valueAST as { k?: unknown; v?: unknown } | null | undefined;
    return {
      target,
      ...(ast?.k === "Str" && typeof ast.v === "string" && { literal: ast.v }),
    };
  }
  return undefined;
}

/** A calendar day ("2027-01-31") as people write it. */
function dateWords(value: string, locale: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/u.test(value)
    ? new Date(`${value}T00:00:00Z`)
    : undefined;
  if (!date || Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

/** What a control holds, in its own words; undefined when that is nothing. */
function controlChoice(
  { type, props }: IntelligentUiControl,
  state: Record<string, unknown>,
  locale: string,
): PineChoice | undefined {
  if (type === "Pressable") {
    // Only a card that shows whether it is selected holds a choice.
    if (typeof props.selected !== "boolean") return undefined;
    const sets = pressSets(props.action);
    if (!sets) return undefined;
    const picked =
      sets.literal === undefined
        ? props.selected
        : plainValue(state[sets.target]) === sets.literal;
    const text = picked ? firstWords(props.children) : "";
    return text ? { text } : undefined;
  }

  const variable = boundVariable(props.value);
  if (variable === undefined) return undefined;
  const value = plainValue(state[variable]);
  if (value === undefined) return undefined;
  const text = typeof value === "string" ? value.trim() : JSON.stringify(value);
  const label = line(props.label);
  const labelled = (words: string): PineChoice | undefined =>
    words ? { ...(label && { label }), text: words } : undefined;

  switch (type) {
    case "Checkbox":
    case "Switch":
      return value === true && label ? { text: label } : undefined;
    case "Select":
    case "RadioGroup":
    case "SegmentedControl":
      return labelled(
        line(
          intelligentUiOptions(props.options).find(
            (option) => option.value === text,
          )?.label,
        ),
      );
    case "Slider":
      return labelled(withUnit(Number(value), props.unit));
    case "DatePicker":
      return labelled(dateWords(text, locale));
    case "Input":
    case "Textarea":
      return labelled(text);
    default:
      return undefined;
  }
}

/**
 * What a set of controls holds, in the words the user saw, in their order.
 * A variable without a control stays out: the user never saw it.
 */
export function shownChoices(
  controls: Iterable<IntelligentUiControl>,
  state: Record<string, unknown>,
  locale: string,
): PineChoice[] {
  const seen = new Set<string>();
  const shown: PineChoice[] = [];
  for (const control of controls) {
    const choice = controlChoice(control, state, locale);
    const key = JSON.stringify([choice?.label, choice?.text]);
    if (!choice || seen.has(key)) continue;
    seen.add(key);
    shown.push(choice);
  }
  return shown;
}

/**
 * The message a @ToAssistant step sends: its own text, then the block's
 * current values so the agent sees what the user chose, with the step's
 * optional context, which the agent attached for itself.
 */
export function interactionMessage(
  message: string,
  state: Record<string, unknown>,
  options: { context?: unknown; shown?: PineChoice[] } = {},
): string {
  const text = message.trim();
  if (!text) return "";
  const values = Object.fromEntries(
    Object.entries(state).flatMap(([name, value]) => {
      const plain = plainValue(value);
      return plain === undefined ? [] : [[name.replace(/^\$/u, ""), plain]];
    }),
  );
  const context = options.context === "" ? undefined : options.context;
  if (Object.keys(values).length === 0 && (context ?? undefined) === undefined)
    return text;
  const choices: PineChoices = {
    values,
    ...((context ?? undefined) !== undefined && { context }),
    shown: options.shown ?? [],
  };
  return serializeChoicesMessage(choices, text);
}
