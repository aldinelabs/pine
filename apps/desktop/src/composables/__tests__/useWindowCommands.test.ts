import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h, nextTick, ref } from "vue";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { useAutomationsStore } from "@/stores/automations";
import { useWindowCommands } from "../useWindowCommands";

const api = {
  listSkills: vi.fn(({ scope }: { scope: string }) =>
    Promise.resolve({
      skills:
        scope === "global"
          ? [{ name: "packing-list", scope, managedBy: "pi" }]
          : [{ name: "packing-list", scope }],
    }),
  ),
  listMcpServers: vi.fn(() =>
    Promise.resolve({ servers: [{ name: "maps", scope: "global" }] }),
  ),
  listMemories: vi.fn(() =>
    Promise.resolve({
      memories: [
        { name: "tea", scope: "project", description: "Prefers hojicha" },
      ],
    }),
  ),
  automations: {
    list: vi.fn(() =>
      Promise.resolve([
        { id: "a1", name: "Weather", projectId: "p2", projectName: "Trip" },
      ]),
    ),
  },
};

function setup() {
  const dialogs = {
    mcp: ref(false),
    memory: ref(false),
    search: ref(false),
    skills: ref(false),
    usage: ref(false),
  };
  const projectId = ref<string | undefined>("p1");
  const openSettings = vi.fn();
  let result!: ReturnType<typeof useWindowCommands>;
  mount(
    defineComponent(() => {
      result = useWindowCommands({
        projectId: () => projectId.value,
        dialogs,
        settings: () => ({
          open: openSettings,
          sections: [{ icon: () => null, id: "models", label: "Models" }],
        }),
      });
      return () => h("div");
    }),
    { global: { plugins: [createAppI18n("en-US")] } },
  );
  return { ...result, dialogs, openSettings, projectId };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  Object.defineProperty(window, "pine", { configurable: true, value: api });
});

it("lists what is there once the name is typed and opens the one chosen", async () => {
  const { commands, dialogs, targets } = setup();
  const { options, prepare, run } = commands.skills;
  prepare!();
  expect(options!().isLoading).toBe(true);
  await flushPromises();
  const { isLoading, items } = options!();
  expect(isLoading).toBe(false);
  // The same name in both places stays two things.
  expect(items.map(({ label, description }) => [label, description])).toEqual([
    ["packing-list", "Project"],
    ["packing-list", "Global"],
  ]);
  run(items[1].value);
  expect(dialogs.skills.value).toBe(true);
  expect(targets.skills).toEqual({
    managedBy: "pi",
    name: "packing-list",
    scope: "global",
  });

  await nextTick();
  // Closed and opened without one, it starts as always.
  dialogs.skills.value = false;
  await nextTick();
  expect(targets.skills).toBeUndefined();
  run("");
  expect(dialogs.skills.value).toBe(true);
  expect(targets.skills).toBeUndefined();
});

it("does the same for servers, notes and automations", async () => {
  const { commands, targets } = setup();
  for (const name of ["mcp", "memory", "automations"] as const) {
    commands[name].prepare!();
    await flushPromises();
    commands[name].run(commands[name].options!().items[0].value);
  }
  expect(targets.mcp).toEqual({ name: "maps", scope: "global" });
  expect(targets.memory).toEqual({ name: "tea", scope: "project" });
  expect(useAutomationsStore().reveal).toEqual({
    projectId: "p2",
    automationId: "a1",
  });
});

it("drops another project's list and survives one that cannot be read", async () => {
  const { commands, dialogs, projectId } = setup();
  const { options, prepare, run } = commands.mcp;
  prepare!();
  await flushPromises();
  expect(options!().items).toHaveLength(1);
  projectId.value = "p2";
  api.listMcpServers.mockRejectedValueOnce(new Error("broken"));
  prepare!();
  expect(options!().items).toEqual([]);
  await flushPromises();
  expect(options!()).toEqual({ items: [], isLoading: false });
  run("");
  expect(dialogs.mcp.value).toBe(true);
});

it("goes to a settings section, a usage range and a search", () => {
  const { commands, dialogs, openSettings, targets } = setup();
  expect(commands.settings.options!().items[0]).toMatchObject({
    value: "models",
    label: "Models",
  });
  commands.settings.run("models");
  expect(openSettings).toHaveBeenLastCalledWith("models");
  commands.settings.run("");
  expect(openSettings).toHaveBeenLastCalledWith(undefined);

  expect(commands.usage.options!().items.map((item) => item.label)).toEqual([
    "7 days",
    "30 days",
    "90 days",
    "All time",
  ]);
  commands.usage.run("7");
  expect(targets.usage).toBe("7");
  commands.search.run("kyoto");
  expect(targets.search).toBe("kyoto");
  expect(dialogs.search.value).toBe(true);
});
