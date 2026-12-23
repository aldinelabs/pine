import { shallowReactive, watch, type Component, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import type { PreferenceSection } from "@/components/preferences/settingsIndex";
import type { CommandMenuItem } from "@/components/project/ProjectCommandMenu.vue";
import type { CommandOptions } from "@/composables/useComposerCommands";
import type {
  WindowCommand,
  WindowCommandName,
} from "@/composables/useSessionCommands";
import { USAGE_RANGES, type UsageRange } from "@/lib/usageSummary";
import type { PineMcpScope } from "@/shared/mcp";
import type { PineMemoryScope } from "@/shared/memory";
import type { PineSkillScope } from "@/shared/skills";
import { useAutomationsStore } from "@/stores/automations";

/** What a dialog shows first when a command opened it for one thing. */
export interface WindowCommandTargets {
  mcp?: { name: string; scope: PineMcpScope };
  memory?: { name: string; scope: PineMemoryScope };
  search?: string;
  skills?: { managedBy: "pine" | "pi"; name: string; scope: PineSkillScope };
  usage?: UsageRange;
}
type TargetedDialog = keyof WindowCommandTargets;

/** An option and what choosing it does. */
interface Choice {
  item: CommandMenuItem;
  open: () => void;
}

const SKILL_SCOPES = ["project", "global"] as const;

/**
 * The slash commands for the window's own dialogs: each opens its dialog, or
 * goes straight to the one thing chosen after its name.
 */
export function useWindowCommands(options: {
  /** The project the dialogs are about. */
  projectId: () => string | undefined;
  dialogs: Record<TargetedDialog, Ref<boolean>>;
  settings: () =>
    | {
        open: (section?: PreferenceSection) => void;
        sections: readonly {
          icon: Component;
          id: PreferenceSection;
          label: string;
        }[];
      }
    | null
    | undefined;
}) {
  const { t } = useI18n();
  const automations = useAutomationsStore();

  const targets = shallowReactive<WindowCommandTargets>({});
  for (const name of Object.keys(options.dialogs) as TargetedDialog[])
    watch(options.dialogs[name], (isOpen) => {
      // Opened some other way next time, it starts as it always does.
      if (!isOpen) targets[name] = undefined;
    });

  function show<Name extends TargetedDialog>(
    name: Name,
    target?: WindowCommandTargets[Name],
  ): void {
    targets[name] = target;
    options.dialogs[name].value = true;
  }

  /** A command whose options are read each time its name is typed. */
  function listing(
    open: () => void,
    read: (projectId: string) => Promise<Choice[]>,
  ): WindowCommand {
    const state = shallowReactive<{
      choices: Choice[];
      isLoading: boolean;
      projectId?: string;
    }>({ choices: [], isLoading: false });
    let latest = 0;
    async function prepare(): Promise<void> {
      const projectId = options.projectId();
      if (!projectId) return;
      const request = ++latest;
      // Another project's are not offered while this one's load.
      if (state.projectId !== projectId) state.choices = [];
      state.projectId = projectId;
      state.isLoading = true;
      // The dialog itself says what went wrong; the command still opens it.
      const choices = await read(projectId).catch(() => []);
      if (request !== latest) return;
      state.choices = choices;
      state.isLoading = false;
    }
    return {
      options: (): CommandOptions => ({
        items: state.choices.map((choice) => choice.item),
        isLoading: state.isLoading,
      }),
      prepare: () => void prepare(),
      run: (argument) => {
        const choice = state.choices.find(
          ({ item }) => item.value === argument,
        );
        if (choice) choice.open();
        else open();
      },
    };
  }

  const commands: Record<WindowCommandName, WindowCommand> = {
    search: { run: (query) => show("search", query || undefined) },
    settings: {
      options: () => ({
        items: (options.settings()?.sections ?? []).map(
          ({ icon, id, label }) => ({ value: id, label, icon }),
        ),
      }),
      run: (argument) => {
        const settings = options.settings();
        settings?.open(settings.sections.find(({ id }) => id === argument)?.id);
      },
    },
    usage: {
      options: () => ({
        items: USAGE_RANGES.map((range) => ({
          value: range,
          label: t(`usage.ranges.${range}`),
        })),
      }),
      run: (argument) =>
        show(
          "usage",
          USAGE_RANGES.find((range) => range === argument),
        ),
    },
    skills: listing(
      () => show("skills"),
      async (projectId) => {
        const lists = await Promise.all(
          SKILL_SCOPES.map((scope) =>
            window.pine.listSkills({ projectId, scope }),
          ),
        );
        return lists
          .flatMap(({ skills }) => skills)
          .map(({ managedBy = "pine", name, scope }) => ({
            item: {
              value: `${name}@${scope}@${managedBy}`,
              label: name,
              description: t(`skills.scope.${scope}`),
            },
            open: () => show("skills", { managedBy, name, scope }),
          }));
      },
    ),
    mcp: listing(
      () => show("mcp"),
      async (projectId) =>
        (await window.pine.listMcpServers({ projectId })).servers.map(
          ({ name, scope }) => ({
            item: {
              value: `${name}@${scope}`,
              label: name,
              description: t(`mcp.${scope}`),
            },
            open: () => show("mcp", { name, scope }),
          }),
        ),
    ),
    memory: listing(
      () => show("memory"),
      async (projectId) =>
        (await window.pine.listMemories({ projectId })).memories.map(
          ({ description, name, scope }) => ({
            item: { value: `${name}@${scope}`, label: name, description },
            open: () => show("memory", { name, scope }),
          }),
        ),
    ),
    automations: listing(
      () => automations.open(),
      async () =>
        (await window.pine.automations.list()).map(
          ({ id, name, projectId, projectName }) => ({
            item: { value: id, label: name, description: projectName },
            open: () => automations.open({ projectId, automationId: id }),
          }),
        ),
    ),
  };

  return { commands, targets };
}
