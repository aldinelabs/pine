import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { SidebarProvider } from "@/components/ui/sidebar";
import type {
  DeviceConversation,
  DeviceConversations,
} from "@/shared/deviceConversations";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import DeviceSessionGroups from "../DeviceSessionGroups.vue";

enableAutoUnmount(afterEach);

const conversation = (
  sessionId: string,
  more: Partial<DeviceConversation> = {},
): DeviceConversation => ({
  sessionId,
  projectId: "p",
  projectName: "Website",
  title: `Title ${sessionId}`,
  updatedAt: "2026-12-01T00:00:00.000Z",
  status: "idle",
  ...more,
});
const device = (
  deviceId: string,
  more: Partial<DeviceConversations> = {},
): DeviceConversations => ({
  deviceId,
  name: deviceId,
  kind: "desktop",
  origin: `pine-device://${deviceId}`,
  connection: { state: "connected" },
  canEmbed: "yes",
  conversations: [conversation(`${deviceId}-1`)],
  ...more,
});

let devices: DeviceConversations[];
let announce: (next: DeviceConversations[]) => void;
const list = vi.fn(() => Promise.resolve(devices));

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  list.mockClear();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      deviceConversations: {
        list,
        onChanged: (listener: typeof announce) => {
          announce = listener;
        },
      },
    },
  });
});

async function show() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });
  const wrapper = mount(
    {
      components: { SidebarProvider, DeviceSessionGroups },
      template: "<SidebarProvider><DeviceSessionGroups /></SidebarProvider>",
    },
    {
      attachTo: document.body,
      global: { plugins: [pinia, router, createAppI18n("en-US")] },
    },
  );
  await flushPromises();
  return wrapper;
}

it("lists each device with what its conversations do", async () => {
  devices = [
    device("Studio", {
      conversations: [
        conversation("1", { status: "approval" }),
        conversation("2", { title: "", status: "running" }),
        conversation("3", { parentSessionId: "1", status: "unread" }),
      ],
    }),
    device("cloud-1", { kind: "cloud" }),
    device("Old", {
      connection: { state: "failed", problem: "offline" },
    }),
    device("Empty", { conversations: [] }),
  ];
  const wrapper = await show();
  const groups = wrapper.findAll("[data-device-group]");
  expect(groups.map((group) => group.get("button").text())).toEqual([
    "Studio",
    "Pine Cloud",
    "OldOffline",
  ]);
  const rows = groups[0].findAll("[data-device-session]");
  expect(rows.map((row) => row.attributes("data-device-session"))).toEqual([
    "1",
    "3",
    "2",
  ]);
  expect(rows[2].text()).toContain("New");
  expect(rows[0].attributes("title")).toBe("Title 1 · Website · Studio");
  expect(
    groups[0]
      .findAll('[data-slot="session-status"]')
      .map((mark) => mark.attributes("data-status")),
  ).toEqual(["approval", "unread", "running"]);
  announce([device("Studio")]);
  await flushPromises();
  expect(wrapper.findAll("[data-device-session]")).toHaveLength(1);
});

it("says why nothing goes on in Pine Cloud", async () => {
  const label = () =>
    wrapper.find('[data-slot="device-state"]').exists()
      ? wrapper.get('[data-slot="device-state"]').text()
      : undefined;
  const cloud = (more: Partial<DeviceConversations>) =>
    device("pine-cloud", { kind: "cloud", ...more });
  devices = [cloud({ cloud: { state: "awake" } })];
  const wrapper = await show();
  expect(label()).toBeUndefined();
  for (const [more, text] of [
    [{ cloud: { state: "asleep" } }, "Asleep"],
    [{ cloud: { state: "stopping" } }, "Asleep"],
    [{ cloud: { state: "waking", isLocked: true } }, "Waking up…"],
    [{ cloud: { state: "asleep", isLocked: true } }, "Needs permission"],
    [{ cloud: { state: "empty" } }, "Allowance used up"],
    [{ cloud: { state: "failed" } }, "Didn’t start"],
    [
      {
        cloud: { state: "awake" },
        connection: { state: "failed", problem: "network" },
      },
      "Offline",
    ],
  ] satisfies [Partial<DeviceConversations>, string][]) {
    announce([cloud(more)]);
    await flushPromises();
    expect(label()).toBe(text);
  }
});

it("opens a conversation in a tab and marks it", async () => {
  devices = [device("Studio")];
  const wrapper = await show();
  await wrapper.get("[data-device-session]").trigger("click");
  await flushPromises();
  expect(useContentTabsStore().tabs.at(-1)).toMatchObject({
    kind: "device",
    device: { id: "Studio" },
    sessionId: "Studio-1",
    deviceProjectId: "p",
    label: "Title Studio-1",
  });
  expect(wrapper.get("[data-device-session]").attributes("data-active")).toBe(
    "true",
  );
});

it("shows five at first and looks again when the window is used", async () => {
  devices = [
    device("Studio", {
      conversations: Array.from({ length: 7 }, (_, index) =>
        conversation(String(index)),
      ),
    }),
  ];
  const wrapper = await show();
  expect(wrapper.findAll("[data-device-session]")).toHaveLength(5);
  await wrapper.get("[data-device-show-more]").trigger("click");
  expect(wrapper.findAll("[data-device-session]")).toHaveLength(7);
  window.dispatchEvent(new Event("focus"));
  expect(list).toHaveBeenCalledTimes(2);
});

it("has nothing in a browser", async () => {
  Object.defineProperty(window, "pine", { configurable: true, value: {} });
  const wrapper = await show();
  expect(wrapper.find("[data-device-group]").exists()).toBe(false);
});

it("leaves out what is listed in a project here", async () => {
  devices = [
    device("Studio", { conversations: [conversation("1"), conversation("2")] }),
    device("Laptop", { conversations: [conversation("3")] }),
  ];
  const away = { phase: "away", device: { id: "x", name: "X" } } as const;
  Object.assign(window.pine, {
    sessionMoves: {
      list: () =>
        Promise.resolve({
          moves: { "1": away, "3": away },
          syncsConversations: true,
        }),
      onChanged: () => () => undefined,
    },
  });
  const wrapper = await show();
  await useSessionMovesStore().load("p");
  await flushPromises();
  expect(wrapper.find('[data-device-group="Laptop"]').exists()).toBe(false);
  expect(wrapper.find('[data-device-session="1"]').exists()).toBe(false);
  expect(wrapper.find('[data-device-session="2"]').exists()).toBe(true);
  useSessionMovesStore().syncsConversations = false;
  await flushPromises();
  expect(wrapper.find('[data-device-session="1"]').exists()).toBe(true);
});
