import type { CommandOptions } from "@/composables/useComposerCommands";

/**
 * The composer's slash commands: what they are called, how typed text turns
 * into one, and which of them a query finds. Pure; the composer and the
 * session view run them.
 */
export type ComposerCommandGroup = "session" | "message" | "pine";

export interface ComposerCommandSpec {
  name: string;
  /** Other names people may know it by, shown after what it does. */
  aliases: readonly string[];
  group: ComposerCommandGroup;
  /**
   * What may follow the name: `options` are picked from a second list, `text`
   * is taken as typed. Without one, text after the name makes it a message.
   */
  argument?: "options" | "text";
  /** The command also runs without a choice, so Enter does not wait for one. */
  runsAlone?: boolean;
}

const COMMANDS = [
  {
    name: "compact",
    aliases: ["compress"],
    group: "session",
    argument: "text",
  },
  { name: "stop", aliases: ["abort"], group: "session" },
  { name: "rename", aliases: ["title"], group: "session", argument: "text" },
  { name: "export", aliases: ["save"], group: "session" },
  {
    name: "side",
    aliases: ["btw", "aside"],
    group: "session",
    argument: "text",
  },
  { name: "model", aliases: [], group: "message", argument: "options" },
  {
    name: "effort",
    aliases: ["reasoning", "thinking"],
    group: "message",
    argument: "options",
  },
  {
    name: "mode",
    aliases: ["approval", "permissions"],
    group: "message",
    argument: "options",
  },
  {
    name: "attach",
    aliases: ["add", "file"],
    group: "message",
    argument: "options",
  },
  { name: "new", aliases: ["clear"], group: "pine", argument: "text" },
  {
    name: "search",
    aliases: ["resume", "sessions"],
    group: "pine",
    argument: "text",
  },
  { name: "orchestrator", aliases: ["home"], group: "pine", argument: "text" },
  {
    name: "automations",
    aliases: ["schedule"],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
  {
    name: "skills",
    aliases: [],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
  {
    name: "mcp",
    aliases: [],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
  {
    name: "memory",
    aliases: ["notes"],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
  {
    name: "usage",
    aliases: ["cost"],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
  {
    name: "help",
    aliases: ["guides"],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
  {
    name: "settings",
    aliases: ["config", "preferences"],
    group: "pine",
    argument: "options",
    runsAlone: true,
  },
] as const satisfies readonly ComposerCommandSpec[];

export type ComposerCommandName = (typeof COMMANDS)[number]["name"];
export interface ComposerCommand extends ComposerCommandSpec {
  name: ComposerCommandName;
}
export const COMPOSER_COMMANDS: readonly ComposerCommand[] = COMMANDS;

/** Commands the composer runs itself, wherever it is shown. */
export const COMPOSER_OWN_COMMANDS = [
  "model",
  "effort",
  "mode",
  "attach",
] as const satisfies readonly ComposerCommandName[];

/** Commands the composer hands to the view around it. */
export type ComposerHostCommandName = Exclude<
  ComposerCommandName,
  (typeof COMPOSER_OWN_COMMANDS)[number]
>;

/** A command the view around the composer can run. */
export interface ComposerHostCommand {
  name: ComposerHostCommandName;
  /** Why it cannot run now; left out when it can. */
  unavailable?: string;
  /** What it offers after its name, when it takes options. */
  options?: () => CommandOptions;
  /** Its name was typed: gets the options ready. */
  prepare?: () => void;
}

export interface CommandInput {
  /** What follows the slash, up to the first space; lower case. */
  query: string;
  /** What follows the name, or undefined while the name is being typed. */
  argument?: string;
}

/**
 * Reads a message as a command. Chinese input methods type "、" or "／" with
 * the slash key, so both count. A second slash is a path and a second line is
 * prose, so neither is a command. Sending trims the message, so space before
 * it and empty lines after it do not make a command prose.
 */
export function parseCommandInput(text: string): CommandInput | undefined {
  const match = /^[/／、]([^\s/／、]*)(?:[^\S\n]+(.*))?$/.exec(
    text.trimStart().replace(/\s*\n\s*$/, ""),
  );
  if (!match) return undefined;
  const query = match[1].toLocaleLowerCase();
  if (match[2] === undefined) return { query };
  // "/ text" names no command.
  return query ? { query, argument: match[2].trim() } : undefined;
}

export function findCommand(
  commands: readonly ComposerCommand[],
  query: string,
): ComposerCommand | undefined {
  return (
    commands.find((command) => command.name === query) ??
    commands.find((command) => command.aliases.includes(query))
  );
}

/**
 * Whether a label answers a query: anywhere in it for scripts written without
 * spaces, else only where a word starts, or one letter would find everything.
 */
export function labelMatches(label: string, query: string): boolean {
  const text = label.toLocaleLowerCase();
  if (/[^\p{ASCII}]/u.test(query)) return text.includes(query);
  for (
    let at = text.indexOf(query);
    at >= 0;
    at = text.indexOf(query, at + 1)
  ) {
    if (at === 0 || /[^\p{L}\p{N}]/u.test(text[at - 1])) return true;
  }
  return false;
}

/**
 * Commands a query finds: the one it names in full, then by the start of the
 * name, then by other names and labels.
 */
export function matchCommands(
  commands: readonly ComposerCommand[],
  query: string,
  labelOf: (command: ComposerCommand) => string,
): ComposerCommand[] {
  if (!query) return [...commands];
  // "/mode" is not the start of "/model" once it is typed in full.
  const exact = findCommand(commands, query);
  const byName = [
    ...(exact ? [exact] : []),
    ...commands.filter(
      (command) => command !== exact && command.name.startsWith(query),
    ),
  ];
  const others = commands.filter(
    (command) =>
      !byName.includes(command) &&
      (command.aliases.some((alias) => alias.startsWith(query)) ||
        labelMatches(labelOf(command), query)),
  );
  return [...byName, ...others];
}
