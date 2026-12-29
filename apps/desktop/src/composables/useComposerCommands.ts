import {
  BlocksIcon,
  BookOpenIcon,
  BoxIcon,
  BrainIcon,
  ChartColumnIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  FolderPlusIcon,
  GaugeIcon,
  HistoryIcon,
  LibraryIcon,
  MessagesSquareIcon,
  PaperclipIcon,
  PencilIcon,
  SearchIcon,
  Settings2Icon,
  ShieldCheckIcon,
  ShrinkIcon,
  SquareIcon,
  SquarePenIcon,
  WorkflowIcon,
} from "@lucide/vue";
import {
  computed,
  nextTick,
  ref,
  shallowRef,
  watch,
  type Component,
  type Ref,
} from "vue";
import { useI18n } from "vue-i18n";
import OrchestratorIcon from "@/components/assistant/OrchestratorIcon.vue";
import type {
  CommandMenuGroup,
  CommandMenuItem,
} from "@/components/project/ProjectCommandMenu.vue";
import {
  COMPOSER_COMMANDS,
  COMPOSER_OWN_COMMANDS,
  findCommand,
  labelMatches,
  matchCommands,
  parseCommandInput,
  type ComposerCommand,
  type ComposerCommandGroup,
  type ComposerCommandName,
  type ComposerHostCommand,
} from "@/lib/composerCommands";

/** Each command shows the name its place in the interface has. */
const PRESENTATION: Record<
  ComposerCommandName,
  { label: string; icon: Component }
> = {
  compact: {
    label: "project.composer.contextUsage.compactNow",
    icon: ShrinkIcon,
  },
  stop: { label: "project.composer.stop", icon: SquareIcon },
  rename: { label: "sessions.renameAction", icon: PencilIcon },
  export: { label: "sessions.exportAction", icon: DownloadIcon },
  side: { label: "project.sideChat.title", icon: MessagesSquareIcon },
  model: { label: "project.composer.selectModel", icon: BoxIcon },
  effort: { label: "project.composer.reasoningEffort", icon: GaugeIcon },
  mode: { label: "project.composer.commands.mode", icon: ShieldCheckIcon },
  attach: { label: "project.composer.addAttachment", icon: PaperclipIcon },
  new: { label: "sessions.newSession", icon: SquarePenIcon },
  search: { label: "sessions.searchAction", icon: SearchIcon },
  orchestrator: { label: "assistant.name", icon: OrchestratorIcon },
  automations: { label: "automations.title", icon: WorkflowIcon },
  skills: { label: "project.skills", icon: LibraryIcon },
  mcp: { label: "mcp.title", icon: BlocksIcon },
  memory: { label: "preferences.memory.managerTitle", icon: BrainIcon },
  usage: { label: "usage.title", icon: ChartColumnIcon },
  help: { label: "help.guides", icon: BookOpenIcon },
  settings: { label: "preferences.title", icon: Settings2Icon },
};

/** What the text after a command is for, shown while it is typed. */
const TEXT_HINTS: Partial<Record<ComposerCommandName, string>> = {
  compact: "project.composer.commands.text.compact",
  rename: "project.composer.commands.text.rename",
  side: "project.composer.commands.text.side",
  new: "project.composer.commands.text.new",
  search: "project.composer.commands.text.search",
  orchestrator: "project.composer.commands.text.orchestrator",
};

const GROUPS: readonly ComposerCommandGroup[] = ["session", "message", "pine"];

export const ATTACH_OPTION_ICONS = {
  file: FileIcon,
  folder: FolderIcon,
  session: HistoryIcon,
  project: FolderPlusIcon,
} as const;

/** The choices of a command that has some. */
export interface CommandOptions {
  items: readonly CommandMenuItem[];
  /** Items to search instead once something is typed, when there are more. */
  searchable?: readonly CommandMenuItem[];
  /** Always listed last, whatever is typed. */
  last?: CommandMenuItem;
  /** The items are still on their way. */
  isLoading?: boolean;
}

/** How many options a search lists; a provider can have hundreds of models. */
const MAX_SEARCH_RESULTS = 30;

interface CommandMenu {
  groups: CommandMenuGroup[];
  start?: string;
  /** The items are command names, which Tab fills in. */
  completes?: boolean;
}

/**
 * Slash commands in the composer: a message that starts with "/" lists them,
 * and choosing one runs it in place of sending the message. Escape leaves the
 * text as an ordinary message until the name after the slash changes.
 */
export function useComposerCommands(options: {
  message: Ref<string>;
  /** False while the text box is used for something else. */
  enabled: () => boolean;
  hostCommands: () => readonly ComposerHostCommand[];
  /** Why one of the composer's own commands cannot run now. */
  unavailable: (name: ComposerCommandName) => string | undefined;
  optionsFor: (name: ComposerCommandName) => CommandOptions;
  /** `argument` is the chosen option's value, or the text after the name. */
  run: (name: ComposerCommandName, argument: string) => void;
}) {
  const { t } = useI18n();
  const { message } = options;

  /** Escape was pressed: this name is a message, not a command. */
  const isDismissed = ref(false);
  const input = computed(() => parseCommandInput(message.value));
  // Escape also cancels an input method's composition, so one press too many
  // must not turn the name typed after it into a message.
  watch(
    () => input.value?.query,
    () => {
      isDismissed.value = false;
    },
    { flush: "sync" },
  );

  const hostCommands = computed<
    ReadonlyMap<ComposerCommandName, ComposerHostCommand>
  >(() => new Map(options.hostCommands().map((item) => [item.name, item])));
  const ownNames: readonly ComposerCommandName[] = COMPOSER_OWN_COMMANDS;
  const commands = computed(() =>
    COMPOSER_COMMANDS.filter(
      ({ name }) => ownNames.includes(name) || hostCommands.value.has(name),
    ),
  );
  function whyUnavailable(name: ComposerCommandName): string | undefined {
    return ownNames.includes(name)
      ? options.unavailable(name)
      : hostCommands.value.get(name)?.unavailable;
  }
  const labelOf = (command: ComposerCommand) =>
    t(PRESENTATION[command.name].label);

  function commandItem(command: ComposerCommand): CommandMenuItem {
    const reason = whyUnavailable(command.name);
    return {
      value: command.name,
      label: `/${command.name}`,
      description: reason
        ? `${labelOf(command)} · ${reason}`
        : labelOf(command),
      icon: PRESENTATION[command.name].icon,
      mono: true,
      aliases: command.aliases.map((alias) => `/${alias}`).join(" "),
      disabled: reason !== undefined,
    };
  }

  /** The named command whose argument is being typed. */
  const argumentCommand = computed(() => {
    const typed = input.value;
    if (typed?.argument === undefined) return undefined;
    const command = findCommand(commands.value, typed.query);
    // A command that takes nothing allows a space after it, not text.
    return command && (command.argument || !typed.argument)
      ? command
      : undefined;
  });

  /** The command with its options, or with what its text is for. */
  function argumentItem(command: ComposerCommand): CommandMenuItem {
    const item = commandItem(command);
    const hint = TEXT_HINTS[command.name];
    return hint && !item.disabled
      ? { ...item, aliases: undefined, description: t(hint) }
      : item;
  }

  // Typing the name in full gets the options ready before they are listed.
  watch(
    () =>
      input.value && options.enabled()
        ? findCommand(commands.value, input.value.query)?.name
        : undefined,
    (name) => {
      if (name) hostCommands.value.get(name)?.prepare?.();
    },
  );

  function optionsOf(name: ComposerCommandName): CommandOptions {
    return ownNames.includes(name)
      ? options.optionsFor(name)
      : (hostCommands.value.get(name)?.options?.() ?? { items: [] });
  }

  function optionItems(name: ComposerCommandName, query: string) {
    const { items, searchable = items, last } = optionsOf(name);
    const matches = query
      ? searchable
          .filter(
            (item) =>
              item.value.toLocaleLowerCase().startsWith(query) ||
              query
                .split(/\s+/)
                .every((word) => labelMatches(item.label, word)),
          )
          .slice(0, MAX_SEARCH_RESULTS)
      : items;
    return last ? [...matches, last] : [...matches];
  }

  const menu = computed<CommandMenu | undefined>(() => {
    const typed = input.value;
    if (!typed || isDismissed.value || !options.enabled()) return undefined;
    if (typed.argument !== undefined) {
      const command = argumentCommand.value;
      if (!command) return undefined;
      if (command.argument !== "options" || whyUnavailable(command.name))
        return { groups: [{ id: "command", items: [argumentItem(command)] }] };
      const query = typed.argument.toLocaleLowerCase();
      const items = optionItems(command.name, query);
      if (
        command.runsAlone &&
        (!query || (items.length === 0 && optionsOf(command.name).isLoading))
      )
        // The command itself comes first, so Enter still just opens it.
        return {
          groups: [
            { id: "command", items: [commandItem(command)] },
            ...(items.length ? [{ id: command.name, items }] : []),
          ],
        };
      return {
        groups: items.length
          ? [{ id: command.name, heading: labelOf(command), items }]
          : [],
        start: query ? undefined : items.find((item) => item.checked)?.value,
      };
    }
    // The whole list holds what can be done now; a search also finds the
    // rest, to say why it cannot.
    const matches = matchCommands(commands.value, typed.query, labelOf).filter(
      (command) => typed.query || !whyUnavailable(command.name),
    );
    if (matches.length === 0) return undefined;
    if (typed.query)
      return {
        groups: [{ id: "matches", items: matches.map(commandItem) }],
        completes: true,
      };
    return {
      completes: true,
      groups: GROUPS.map((id) => ({
        id,
        heading: t(`project.composer.commands.groups.${id}`),
        items: matches
          .filter((command) => command.group === id)
          .map(commandItem),
      })).filter((group) => group.items.length > 0),
    };
  });

  /** What the menu shows, kept while it closes. */
  const shownMenu = shallowRef<CommandMenu>({ groups: [] });
  watch(
    menu,
    (next) => {
      if (next) shownMenu.value = next;
    },
    { immediate: true },
  );

  function fill(command: ComposerCommand): void {
    message.value = `/${command.name}${command.argument ? " " : ""}`;
  }

  function execute(command: ComposerCommand, argument: string): void {
    if (whyUnavailable(command.name)) return;
    message.value = "";
    // Dialogs opened by it return the focus to an already empty text box.
    void nextTick(() => options.run(command.name, argument));
  }

  /** Runs what a menu item stands for, or opens its options. */
  function choose(value: string): void {
    const command = argumentCommand.value;
    if (command) {
      if (command.argument !== "options")
        execute(command, input.value?.argument ?? "");
      else
        execute(
          command,
          command.runsAlone && value === command.name ? "" : value,
        );
      return;
    }
    const chosen = findCommand(commands.value, value);
    if (!chosen) return;
    if (chosen.argument === "options" && !chosen.runsAlone) fill(chosen);
    else execute(chosen, "");
  }

  /** Tab: puts the highlighted item's name in the text box. */
  function complete(value: string): void {
    if (argumentCommand.value) return;
    const command = findCommand(commands.value, value);
    if (command) fill(command);
  }

  /**
   * Takes a message sent with a button when it is a command, so none goes to
   * the agent by mistake. Returns false for an ordinary message.
   */
  function takeSubmit(): boolean {
    const typed = input.value;
    if (!typed || !menu.value) return false;
    const command = findCommand(commands.value, typed.query);
    if (!command) return false;
    if (
      command.argument !== "options" ||
      (command.runsAlone && !typed.argument)
    ) {
      execute(command, typed.argument ?? "");
      return true;
    }
    const only = typed.argument
      ? optionItems(command.name, typed.argument.toLocaleLowerCase())[0]
      : undefined;
    if (only) execute(command, only.value);
    else fill(command);
    return true;
  }

  function dismiss(): void {
    isDismissed.value = true;
  }

  return { menu, shownMenu, choose, complete, dismiss, takeSubmit };
}
