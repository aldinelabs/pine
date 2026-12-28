import {
  createLibrary,
  defineComponent,
  markReactive,
  parseExpression,
  split,
  tagSchemaId,
  tokenize,
  type DefinedComponent,
  type Library,
} from "@openuidev/lang-core";
import { z } from "zod";

/**
 * Intelligent UI: the agent answers with interactive blocks written in
 * OpenUI Lang inside a fenced code block, and the renderer draws them with
 * Pine's own shadcn-vue components. This module holds only the framework-free
 * part (schemas and the prompt), so the main process can build the system
 * prompt without loading Vue.
 */

/** Fence info string that marks an OpenUI Lang block in assistant markdown. */
export const INTELLIGENT_UI_FENCE_LANGUAGE = "openui" as const;

/** Prop that a `$variable` binds two-way. Printed as `$binding<type>`. */
function binding<T extends z.ZodType>(schema: T): T {
  markReactive(schema);
  return schema;
}

/** Children slot: any component, or a list of them (from @Each). */
const node = z.any();
tagSchemaId(node, "Node");
const children = z.array(node);

/** An Action([...]) expression or a single @step. */
const action = z.any();
tagSchemaId(action, "ActionExpression");

/** A string, or `{value, label, description?}` when the shown text differs. */
const option = z.union([
  z.string(),
  z.object({
    value: z.string(),
    label: z.string(),
    description: z.string().optional(),
  }),
]);
const options = z.array(option);
const cell = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const datum = z.record(z.string(), z.union([z.string(), z.number(), z.null()]));
/** Text, or a list mixing strings and inline components such as Icon or Badge. */
const richText = z.union([z.string(), children]);
/** Plain text, or components. */
const slot = z.union([z.string(), children]);

/** A field's checks inside a Form: `{required: true, min: 1, email: true}`. */
const rules = z.object({
  required: z.boolean().optional(),
  email: z.boolean().optional(),
  url: z.boolean().optional(),
  numeric: z.boolean().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  minLength: z.number().optional(),
  maxLength: z.number().optional(),
  pattern: z.string().optional(),
});
tagSchemaId(rules, "Rules");

const gap = z.enum(["none", "sm", "md", "lg"]);
const align = z.enum(["start", "center", "end", "stretch"]);
const justify = z.enum(["start", "center", "end", "between"]);
const tone = z.enum(["default", "muted", "success", "warning", "danger"]);
/** Semantic colours shared by Badge and Icon. */
const color = z.enum([
  "neutral",
  "info",
  "success",
  "warning",
  "danger",
  "purple",
  "pink",
]);

const ListItem = z.object({
  title: z.string(),
  description: z.string().optional(),
  marker: z.string().optional(),
  children: children.optional(),
});
const AccordionItem = z.object({ title: z.string(), children });
const Step = z.object({
  title: z.string(),
  description: z.string().optional(),
});

export const intelligentUiSchemas = {
  Stack: z.object({
    children,
    direction: z.enum(["column", "row"]).optional(),
    gap: gap.optional(),
    align: align.optional(),
    justify: justify.optional(),
    wrap: z.boolean().optional(),
  }),
  Row: z.object({
    children,
    gap: gap.optional(),
    align: align.optional(),
    justify: justify.optional(),
    wrap: z.boolean().optional(),
  }),
  Box: z.object({
    children,
    padding: gap.optional(),
    background: z
      .enum(["none", "muted", "info", "success", "warning", "danger"])
      .optional(),
    border: z.boolean().optional(),
    radius: z.enum(["none", "sm", "md", "lg", "full"]).optional(),
    direction: z.enum(["column", "row"]).optional(),
    gap: gap.optional(),
    align: align.optional(),
  }),
  Spacer: z.object({}),
  Grid: z.object({
    children,
    columns: z.number().int().min(1).max(12).optional(),
    minChildWidth: z.number().optional(),
  }),
  Card: z.object({
    children,
    title: z.string().optional(),
    description: z.string().optional(),
    variant: z.enum(["outline", "soft"]).optional(),
  }),
  Tabs: z.object({ tabs: z.array(node) }),
  Tab: z.object({ label: z.string(), children }),
  Accordion: z.object({
    items: z.array(AccordionItem),
    multiple: z.boolean().optional(),
  }),
  AccordionItem,
  Carousel: z.object({
    children,
    itemWidth: z.number().optional(),
  }),
  Popover: z.object({ trigger: slot, content: slot }),
  Separator: z.object({}),
  Heading: z.object({
    text: z.string(),
    level: z.number().int().min(1).max(3).optional(),
    size: z.enum(["sm", "md", "lg", "xl", "2xl", "3xl"]).optional(),
  }),
  Text: z.object({
    text: richText,
    tone: tone.optional(),
    size: z.enum(["xs", "sm", "md", "lg"]).optional(),
    weight: z.enum(["normal", "medium", "semibold"]).optional(),
    italic: z.boolean().optional(),
    lineThrough: z.boolean().optional(),
    maxLines: z.number().int().min(1).optional(),
  }),
  Caption: z.object({ text: z.string(), tone: tone.optional() }),
  Label: z.object({ text: z.string() }),
  Markdown: z.object({ source: z.string() }),
  List: z.object({
    items: z.array(z.union([z.string(), ListItem])),
    ordered: z.boolean().optional(),
    timeline: z.boolean().optional(),
  }),
  ListItem,
  Link: z.object({ text: z.string(), url: z.string() }),
  Quote: z.object({ text: z.string(), cite: z.string().optional() }),
  Code: z.object({ code: z.string(), language: z.string().optional() }),
  Math: z.object({ tex: z.string(), inline: z.boolean().optional() }),
  Badge: z.object({
    text: z.string(),
    variant: z
      .enum(["default", "secondary", "outline", "destructive"])
      .optional(),
    color: color.optional(),
    icon: z.string().optional(),
  }),
  Icon: z.object({
    name: z.string(),
    size: z.enum(["sm", "md", "lg", "xl"]).optional(),
    color: color.optional(),
  }),
  Image: z.object({
    src: z.string(),
    alt: z.string(),
    aspectRatio: z.number().optional(),
    fit: z.enum(["cover", "contain"]).optional(),
  }),
  Stat: z.object({
    label: z.string(),
    value: z.union([z.string(), z.number()]),
    caption: z.string().optional(),
    trend: z.enum(["up", "down", "flat"]).optional(),
  }),
  Callout: z.object({
    text: z.string(),
    title: z.string().optional(),
    tone: z.enum(["info", "success", "warning", "danger"]).optional(),
  }),
  Button: z.object({
    label: z.string(),
    action: action.optional(),
    variant: z
      .enum(["default", "secondary", "outline", "ghost", "soft"])
      .optional(),
    disabled: z.boolean().optional(),
    color: z.enum(["primary", "danger", "success"]).optional(),
    size: z.enum(["sm", "md", "lg"]).optional(),
    icon: z.string().optional(),
    block: z.boolean().optional(),
  }),
  IconButton: z.object({
    icon: z.string(),
    action: action.optional(),
    label: z.string().optional(),
    variant: z.enum(["outline", "ghost", "default"]).optional(),
  }),
  Pressable: z.object({
    children,
    action: action.optional(),
    selected: z.boolean().optional(),
  }),
  Form: z.object({ children }),
  Input: z.object({
    value: binding(z.union([z.string(), z.number()])),
    label: z.string().optional(),
    placeholder: z.string().optional(),
    type: z.enum(["text", "number"]).optional(),
    rules: rules.optional(),
  }),
  Textarea: z.object({
    value: binding(z.string()),
    label: z.string().optional(),
    placeholder: z.string().optional(),
    rules: rules.optional(),
  }),
  Select: z.object({
    value: binding(z.string()),
    options,
    label: z.string().optional(),
    placeholder: z.string().optional(),
    rules: rules.optional(),
  }),
  DatePicker: z.object({
    value: binding(z.string()),
    label: z.string().optional(),
    min: z.string().optional(),
    max: z.string().optional(),
    rules: rules.optional(),
  }),
  Slider: z.object({
    value: binding(z.number()),
    min: z.number(),
    max: z.number(),
    step: z.number().optional(),
    label: z.string().optional(),
    unit: z.string().optional(),
    marks: z
      .array(z.object({ value: z.number(), label: z.string() }))
      .optional(),
  }),
  Switch: z.object({
    value: binding(z.boolean()),
    label: z.string(),
  }),
  Checkbox: z.object({
    value: binding(z.boolean()),
    label: z.string(),
    description: z.string().optional(),
    rules: rules.optional(),
  }),
  RadioGroup: z.object({
    value: binding(z.string()),
    options,
    label: z.string().optional(),
    variant: z.enum(["list", "pills", "cards"]).optional(),
    rules: rules.optional(),
  }),
  SegmentedControl: z.object({
    value: binding(z.string()),
    options: z.array(z.string()),
  }),
  Timer: z.object({
    seconds: binding(z.number()),
    label: z.string().optional(),
  }),
  Table: z.object({
    columns: z.array(z.string()),
    rows: z.array(z.array(z.union([cell, node]))),
    caption: z.string().optional(),
  }),
  Progress: z.object({
    value: z.number(),
    label: z.string().optional(),
  }),
  Chart: z.object({
    type: z.enum(["bar", "line", "area", "donut", "pie", "scatter"]),
    data: z.array(datum),
    x: z.string().optional(),
    series: z.array(z.string()).optional(),
    title: z.string().optional(),
    stacked: z.boolean().optional(),
    format: z.enum(["number", "percent"]).optional(),
    height: z.number().optional(),
  }),
  Steps: z.object({
    items: z.array(z.union([z.string(), Step])),
    current: z.number().int().min(1).optional(),
  }),
  Step,
  Flashcard: z.object({
    front: slot,
    back: slot,
    hint: z.string().optional(),
  }),
  Celebration: z.object({ when: z.boolean() }),
} as const;

export type IntelligentUiComponentName = keyof typeof intelligentUiSchemas;

export type IntelligentUiProps<N extends IntelligentUiComponentName> = z.infer<
  (typeof intelligentUiSchemas)[N]
>;

export type IntelligentUiRules = z.infer<typeof rules>;

/** An option as the pickers use it: a string value and the text shown. */
export interface IntelligentUiOption {
  value: string;
  label: string;
  description?: string;
}

/**
 * Options as written are loose: a string, a number, or an object with only a
 * label. Each becomes a string value and label; one with neither is dropped.
 */
export function intelligentUiOptions(raw: unknown): IntelligentUiOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item: unknown): IntelligentUiOption[] => {
    if (item === null || item === undefined) return [];
    if (typeof item === "string" || typeof item === "number")
      return item === "" ? [] : [{ value: String(item), label: String(item) }];
    if (typeof item !== "object") return [];
    const { value, label, description } = item as Record<string, unknown>;
    const scalar = (part: unknown) =>
      typeof part === "string" || typeof part === "number"
        ? String(part)
        : undefined;
    const text = scalar(label) ?? scalar(value);
    if (!text) return [];
    return [
      {
        value: scalar(value) ?? text,
        label: text,
        ...(typeof description === "string" && { description }),
      },
    ];
  });
}

const descriptions: Record<IntelligentUiComponentName, string> = {
  Stack:
    "Flex layout, a column by default. Use as the root. Leave gap unset on the root; set it on rows.",
  Row: "Horizontal layout, items vertically centered; a Spacer pushes items apart.",
  Box: "Container with optional padding, fill, border and radius, for custom tiles.",
  Spacer: "Fills the free space in a Row.",
  Grid: "Equal columns (1 to 12) that collapse on narrow widths; minChildWidth (px) sets when.",
  Card: "Bordered group with an optional title and description; soft is a filled panel for summaries.",
  Tabs: "Switches between Tab panels.",
  Tab: "One panel of Tabs.",
  Accordion: "Collapsible sections for FAQs or optional details.",
  AccordionItem: "One section of an Accordion.",
  Carousel:
    "Horizontal row that scrolls, each child an item itemWidth px wide (default 240): photos, cards, flashcards.",
  Popover:
    "Shows content in a small panel when the trigger is clicked: a definition, a source. The trigger is text or an Icon, never a Button.",
  Separator: "Thin divider line.",
  Heading:
    "Heading; level 1 is the largest. Use level 2 or 3 inside a Card. size overrides the look, e.g. 2xl for a big number.",
  Text: 'Paragraph of plain text, or a list mixing strings and inline components: [Icon("clock", "sm"), " 25 min · ", Badge("Easy")].',
  Caption: "Small secondary text, such as a footnote or source.",
  Label: "Short label above a group of content.",
  Markdown:
    "Rich text with **bold**, lists, links and `code`. Prefer Text for short lines.",
  List: "Bulleted or numbered list of strings or ListItems; timeline joins the markers with a line, for schedules and histories.",
  ListItem:
    "List entry with a description; marker replaces the bullet, e.g. a time or an emoji.",
  Link: "Link to an http(s) URL, opened in the browser.",
  Quote: "Quotation with a side rule; cite names the source.",
  Code: "Short highlighted snippet that illustrates the block; code to copy goes in a normal fence.",
  Math: 'LaTeX formula, e.g. Math("E = mc^2"); inline true to sit in a Text list.',
  Badge: "Short label for a quick fact or status; icon is a Lucide name.",
  Icon: 'Lucide icon by kebab-case name, e.g. "map-pin"; unknown names show nothing.',
  Image:
    'Shows a picture rather than describing it: a screenshot, a figure or asset in the project, a generated output, or a comparison side by side in a Row, e.g. Row([Image("sprites/idle.png", "Idle"), Image("sprites/walk.png", "Walk")]). src is a web URL or a real file path (absolute, ~/…, or relative to the project folder); never invent one. aspectRatio is width / height (default 1.5); fit "contain" shows the whole picture.',

  Stat: "Key number with a label, for KPIs and totals.",
  Callout: "Highlighted note, tip or warning.",
  Button:
    "Runs its action on click. Without an action it sends its label to the assistant. color danger for destructive steps.",
  IconButton: "Icon-only button; label is read aloud and shown on hover.",
  Pressable:
    "Makes any content clickable, such as a tile or swatch; selected highlights it.",
  Form: "Groups fields; a Button inside that sends a message first checks every field's rules.",
  Input: "Single-line text field; a number field stores numbers.",
  Textarea: "Multi-line text field.",
  Select: "Dropdown that picks one option.",
  DatePicker: 'Date field; value, min and max are "YYYY-MM-DD".',
  Slider:
    'Picks a number in a range; unit like "%" or "kg" follows the value, marks label points on the track.',
  Switch: "On/off toggle for a setting.",
  Checkbox: "Tickable item; use for checklists.",
  RadioGroup:
    "Picks one option from a short visible list; pills for short choices, cards for options with a description.",
  SegmentedControl:
    "Compact one-of-few picker that filters or switches a view.",
  Timer:
    "Countdown the user starts and pauses; it counts the bound seconds down to 0, so other statements can react, e.g. $left == 0.",
  Table:
    "Rows and columns of values; a cell may be a component such as a Badge. Number columns align right.",
  Progress: "Bar from 0 to 100.",
  Chart:
    'Chart over a list of objects: x names the category key (a number key for scatter), series the numeric keys (default: every number key). Every series entry must be a key spelled exactly as in the data objects, never a separate display name; the legend shows these keys, so name the keys the way the reader should see them. Pie and donut use the first series; format "percent" shows their slices as shares. stacked stacks bar and area series; height is in px.',
  Steps:
    "Numbered steps of a procedure; current (1-based) marks progress, earlier steps show as done.",
  Step: "One step of Steps.",
  Flashcard:
    "Card that flips between front and back when clicked, for study and quizzes. Put several in a Carousel or Grid.",
  Celebration:
    "Bursts confetti once when its condition turns true, e.g. Celebration($score == 5) at the end of a quiz.",
};

const componentGroups = [
  {
    name: "Layout",
    components: [
      "Stack",
      "Row",
      "Box",
      "Spacer",
      "Grid",
      "Card",
      "Tabs",
      "Tab",
      "Accordion",
      "AccordionItem",
      "Carousel",
      "Popover",
      "Separator",
    ],
  },
  {
    name: "Content",
    components: [
      "Heading",
      "Text",
      "Caption",
      "Label",
      "Markdown",
      "List",
      "ListItem",
      "Link",
      "Quote",
      "Code",
      "Math",
      "Badge",
      "Icon",
      "Image",
      "Stat",
      "Callout",
    ],
  },
  {
    name: "Inputs",
    components: [
      "Button",
      "IconButton",
      "Pressable",
      "Form",
      "Input",
      "Textarea",
      "Select",
      "DatePicker",
      "Slider",
      "Switch",
      "Checkbox",
      "RadioGroup",
      "SegmentedControl",
      "Timer",
    ],
    notes: [
      "- An input's first argument is its value, a $variable that other statements read.",
      "- Every input changes something shown in the block, or feeds a Button whose @ToAssistant message continues the conversation. No dead inputs.",
      "- You cannot see what the user picked or typed unless they send it: a block's values reach you only with the message of a Button that runs @ToAssistant, which appends every $variable's current value. So whenever you need the user's choice or answer (a RadioGroup, Select, Checkbox, Input and the like), put a submit Button with @ToAssistant in the same block, and do not ask the user to just pick something. If one click should answer, use one Button per option instead of a picker.",
      "- When some answers are needed before sending, wrap the fields and the submit Button in a Form and give the fields rules. Rules is an object of required, email, url, numeric (booleans), min, max (numbers), minLength, maxLength (characters) and pattern (a regex string), e.g. {required: true, min: 1}.",
    ],
  },
  {
    name: "Data",
    components: ["Table", "Progress", "Chart", "Steps", "Step"],
    notes: [
      '- A Chart reads each series straight from its data keys: Chart("bar", rows, "species", ["Brain", "Cortex"]) needs rows like {species: "Human", Brain: 86, Cortex: 16}. Series names that are not keys of the rows draw as empty bars at 0. To show labels in the user\'s language, use them as the keys themselves, and quote every key that is not a plain ASCII name: {species: "人", "全脑": 86, "皮层": 16} with series ["全脑", "皮层"]. An unquoted non-ASCII key is not read.',
    ],
  },
  { name: "Interactive", components: ["Flashcard", "Celebration"] },
];

/** The component a block starts from. */
const INTELLIGENT_UI_ROOT = "Stack";

/** Stand-in renderer for prompt generation, where nothing renders. */
const NO_RENDERER = { name: "IntelligentUiPromptOnly" };

/**
 * Build the library. The renderer passes its Vue components; the main process
 * omits them and only uses the result for prompts and schemas.
 */
export function createIntelligentUiLibrary<C>(
  renderers?: Record<IntelligentUiComponentName, C>,
): Library<C> {
  const components = (
    Object.keys(intelligentUiSchemas) as IntelligentUiComponentName[]
  ).map((name): DefinedComponent<z.ZodObject, C> =>
    defineComponent({
      name,
      props: intelligentUiSchemas[name] as z.ZodObject,
      description: descriptions[name],
      component: renderers?.[name] ?? (NO_RENDERER as C),
    }),
  );
  return createLibrary<C>({
    root: INTELLIGENT_UI_ROOT,
    components,
    componentGroups,
  });
}

/**
 * A block as OpenUI Lang 1.x reads it. Replies written for 0.4 may lack a
 * `root` statement: 0.4 then started from a statement named after the root
 * component, else the first statement calling it, else the first component
 * statement, else the first statement. 1.x keeps only the second rule, so
 * such a block gets a `root` statement pointing where 0.4 started, and
 * saved replies render as they did.
 */
export function withLegacyRoot(code: string): string {
  if (/^root\s*=/mu.test(code)) return code;
  let statements: { id: string; component?: string }[];
  try {
    statements = split(tokenize(code))
      .filter((statement) => !statement.id.startsWith("$"))
      .map((statement) => {
        const expr = parseExpression(statement.tokens);
        return {
          id: statement.id,
          component:
            expr.k === "Comp" && Object.hasOwn(intelligentUiSchemas, expr.name)
              ? expr.name
              : undefined,
        };
      });
  } catch {
    return code;
  }
  const named = statements.find((s) => s.id === INTELLIGENT_UI_ROOT);
  // Without one, 1.x starts from the first Stack call, as 0.4 did.
  if (!named && statements.some((s) => s.component === INTELLIGENT_UI_ROOT))
    return code;
  const entry =
    named ?? statements.find((s) => s.component !== undefined) ?? statements[0];
  if (!entry) return code;
  return `${code.replace(/\s*$/u, "")}\nroot = ${entry.id}\n`;
}

const exampleChecklist = `root = Card([progress, items, ask], "Weekend packing", "Tick items as you pack.")
$tent = false
$stove = false
$water = false
progress = Progress(((($tent ? 1 : 0) + ($stove ? 1 : 0) + ($water ? 1 : 0)) / 3) * 100, "Packed")
items = Stack([Checkbox($tent, "Tent"), Checkbox($stove, "Camp stove"), Checkbox($water, "Water filter", "Lighter than carrying water")], "column", "sm")
ask = Button("Suggest what I'm missing", @ToAssistant("What else should I pack for a weekend camping trip?"), "outline")`;

const exampleCalculator = `root = Card([inputs, result], "Monthly savings")
$monthly = 300
$months = 24
inputs = Stack([Slider($monthly, 50, 2000, 50, "Saved per month"), Slider($months, 6, 60, 6, "Months")], "column", "md")
result = Grid([Stat("Total saved", "$" + $monthly * $months), Stat("Per year", "$" + $monthly * 12)], 2)`;

const exampleForm = `root = Card([form], "Set up your workspace")
$name = ""
$size = ""
$plan = "pro"
form = Form([Input($name, "Workspace name", "Acme", "text", {required: true}), size, plan, Button("Continue", @ToAssistant("Set up my workspace"))])
size = RadioGroup($size, ["1-5", "6-20", "21+"], "Team size", "pills", {required: true})
plan = RadioGroup($plan, [{value: "free", label: "Free", description: "Up to 3 projects"}, {value: "pro", label: "Pro", description: "Unlimited projects"}], "Plan", "cards")`;

const exampleGuide = `root = Stack([title, warning, tabs])
title = Heading("Moving to a new laptop", 2)
warning = Callout("Keep the old laptop until every file opens on the new one.", "Before you start", "warning")
tabs = Tabs([Tab("What to do", [steps]), Tab("When", [plan]), Tab("Questions", [questions])])
steps = Steps([Step("Back up", "Copy everything to an external drive."), Step("Transfer", "Restore the backup on the new laptop."), Step("Check", "Open a few files of each kind.")])
plan = List([ListItem("Back up", "About two hours", "Fri"), ListItem("Transfer", "Leave it overnight", "Sat"), ListItem("Check", "Half an hour", "Sun")], false, true)
questions = Accordion([AccordionItem("Do apps move too?", [Text("Most do; sign in to each one again.")]), AccordionItem("When can I erase the old one?", [Text("After a week without missing anything.")])])`;

const promptRules = [
  'A block that collects a choice or answer from the user always ends with a Button that sends it with @ToAssistant (for example "Continue" or "Confirm"); without it the answer never reaches you and the user has no way to submit.',
  "Use @ToAssistant only for what the block cannot compute itself, such as a follow-up request. Its message is short and first person, written as the user would type it.",
  "Keep inputs and lists in $variables, compute what is shown from them with expressions, and change them with @Set and @Reset, so the block works without another message.",
  "$variable defaults are literals (numbers, strings, booleans, lists, objects), never expressions.",
  "Keep a block to one subject: one Heading or Card title, then the components that carry the content, with Text only for what they cannot show. Include everything the task needs (all options, rows or steps) rather than trimming it to a token example. Do not repeat the block's content in the surrounding prose.",
  "Write the text in the user's language.",
];

const PREAMBLE = `## Interactive blocks

Pine renders interactive blocks inside your replies. Write one in a fenced code block tagged \`${INTELLIGENT_UI_FENCE_LANGUAGE}\`, containing OpenUI Lang as described below. Ordinary Markdown text before and after the block is shown as usual.

The user has enabled rich interface elements and expects answers to use them. Write a block whenever a substantive answer has structure: actions in order, dates, parallel items, options, key figures, states, details only some readers need, or something to try, tick off or practise. Judge by the shape of the content rather than by whether the user asked for a visual, because users rarely know what Pine can draw. A block can be purely visual; interaction is not required.

Plain Markdown suits casual chat, short answers and replies that are a single flowing explanation. A block that would be nothing but a static Table of plain text cells shows the same thing as a Markdown table, so write that instead. After coding work, a block can summarize what changed or offer next steps. Never put code the user should read or copy in a block; use a normal code fence for that. When a block holds the structured content, keep the surrounding prose to a short lead-in or conclusion. Usually one block per reply; use a second only when the reply has two separate parts that each benefit from one.

Example reply:
Here is a quick savings calculator.
\`\`\`${INTELLIGENT_UI_FENCE_LANGUAGE}
root = Card([amount], "Savings")
$monthly = 300
amount = Slider($monthly, 50, 2000, 50, "Saved per month")
\`\`\`
Move the slider to compare plans.

The rest of this section describes the OpenUI Lang syntax inside the fence.`;

/**
 * Maps the shape of an answer to the component made for it. Models that were
 * not trained on generated UI fall back on tables and charts when they only
 * see a catalogue, so this comes last, after every signature, and covers the
 * whole library.
 */
const CHOOSING_COMPONENTS = `### Choosing components

Work out what each part of the answer is, then give that part the component made for its shape, so the reader sees the structure before reading the words.

- Actions in order: Steps. Events or a schedule in time: a List with timeline on.
- Parallel items with a few facts each: Cards in a Grid, with an Icon to tell them apart and Badges for their states; a Carousel when there are many.
- Alternatives or topics that each need room and are read one at a time: Tabs. A choice between views of the same data: SegmentedControl.
- Details only some readers need: Accordion. The meaning of a term: Popover.
- A takeaway, risk or condition the reader must not miss: Callout. Someone's own words: Quote. A picture under discussion: Image.
- A few figures that matter on their own: Stats. How far along something is: Progress, or the current step of Steps.
- A trend, distribution or share across many numbers: Chart.
- Short values under shared columns: Table. When the cells would hold sentences, treat the rows as parallel items instead, because long cells are hard to read.
- Something to do or tick off: Checkboxes with a Progress computed from them. A timed activity: Timer.
- Something to learn or remember: Flashcards, or a question whose options are Buttons that reveal the explanation.
- A result that depends on the reader's situation: a Slider, Input or picker that drives Stats or a Chart.
- A likely next request: a Button that sends it.

An answer rarely has a single shape, so a good block usually combines a few of these. When a draft holds only a Table or a Chart, look again for the takeaway, sequence or parallel items beside the numbers and give them their own component. Leave out anything that only decorates, since each element costs the reader attention.`;

/**
 * OpenUI's own one-line advice on choosing components. It names only tables,
 * charts and forms, which models take literally; Pine's section replaces it.
 */
const UPSTREAM_CHOICE_RULE =
  "## Important Rules\n- Choose components that best represent the content (tables for comparisons, charts for trends, forms for input, etc.)\n\n";

let cachedSystemPrompt: string | undefined;

/**
 * The system prompt section that teaches the agent to write blocks. The
 * library's own prompt assumes the whole reply is OpenUI Lang, so Pine's
 * preamble replaces its opening line and its headings nest under ours.
 */
export function intelligentUiSystemPrompt(): string {
  if (cachedSystemPrompt !== undefined) return cachedSystemPrompt;
  const generated = createIntelligentUiLibrary().prompt({
    preamble: "",
    additionalRules: promptRules,
    examples: [exampleChecklist, exampleCalculator, exampleForm, exampleGuide],
    bindings: true,
  });
  const nested = generated
    .replace(UPSTREAM_CHOICE_RULE, "")
    .trim()
    .replace(/^## /gm, "### ");
  cachedSystemPrompt = `${PREAMBLE}\n\n${nested}\n\n${CHOOSING_COMPONENTS}`;
  return cachedSystemPrompt;
}
