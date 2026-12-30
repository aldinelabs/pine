import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { AgentDefaultOffer } from "@/shared/agentDefaults";
import type { AldineAccountStatus } from "@/shared/aldineAccount";
import type { OctavoChangeNote } from "@/shared/octavoContent";
import { OCTAVO_LINEUP_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useOctavoLineupStore } from "@/stores/octavoLineup";
import OctavoLineupDialog from "../OctavoLineupDialog.vue";

const providerId = "octavo-account";
const model = (id: string, name: string, extra: object = {}) => ({
  id,
  name,
  providerId,
  supportedThinkingLevels: [],
  ...extra,
});
const small = (id: string, name: string) =>
  model(id, name, { recommendedFor: ["title"], specialized: true });

let catalog: Record<string, unknown>;
let followed: Record<string, unknown> | null;
let offers: AgentDefaultOffer[];
let notes: OctavoChangeNote[];
let status: AldineAccountStatus;
let listeners: ((key: string, value: string | null) => void)[];
let saved: Record<string, string>;
const originalPine = window.pine;
let wrapper: VueWrapper | undefined;

/** A window that opens now, with what is saved. */
async function start(): Promise<void> {
  wrapper?.unmount();
  const pinia = createPinia();
  setActivePinia(pinia);
  listeners = [];
  window.pine = {
    preferences: {
      snapshot: { ...saved },
      set: (key: string, value: string) => (saved[key] = value),
      remove: vi.fn(),
      onChange: (listener: (typeof listeners)[number]) => {
        listeners.push(listener);
        return () => {};
      },
    },
    aldineAccount: {
      status: () => Promise.resolve(status),
      onChanged: () => () => {},
      content: () => Promise.resolve({ changeNotes: notes }),
    },
    agentDefaults: {
      offers: () => Promise.resolve(offers),
      followed: () => Promise.resolve(followed),
    },
    getModelCatalog: () => Promise.resolve(structuredClone(catalog)),
    discoverOctavoModels: () => Promise.resolve({ connected: true }),
    getAutoApprovalSettings: () => Promise.resolve({ strategy: "model" }),
  } as unknown as typeof window.pine;
  wrapper = mount(OctavoLineupDialog, {
    attachTo: document.body,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  await flushPromises();
}
const dialog = () =>
  document.querySelector('[data-testid="octavo-lineup"][data-state="open"]');
const texts = (name: string) =>
  [...document.querySelectorAll(`[data-testid="octavo-lineup-${name}"]`)].map(
    (element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const words: string[] = [];
      while (walker.nextNode())
        words.push(walker.currentNode.textContent?.trim() ?? "");
      return words.filter(Boolean).join(" ");
    },
  );

beforeEach(async () => {
  saved = {};
  offers = [];
  notes = [];
  followed = { approvalStrategy: "model" };
  status = { state: "signed-in" };
  catalog = {
    providers: [{ id: providerId, configured: true }],
    models: [model("oak", "Oak 1"), small("fir", "Fir 1")],
    selection: { providerId, modelId: "oak", thinkingLevel: "off" },
    utilitySelection: { providerId, modelId: "fir" },
  };
  await start();
});
afterEach(() => {
  wrapper?.unmount();
  window.pine = originalPine;
});

it("only remembers the first line-up", async () => {
  expect(dialog()).toBeNull();
  expect(saved[OCTAVO_LINEUP_PREFERENCE_KEY]).toContain("Oak 1");
  await start();
  expect(dialog()).toBeNull();
});

it("shows who comes on and goes off, why, and what stays", async () => {
  catalog = {
    ...catalog,
    models: [
      model("elm", "Elm 2"),
      model("oak", "Oak 1"),
      model("ash", "Ash 1"),
      small("yew", "Yew 1"),
    ],
    utilitySelection: { providerId, modelId: "yew" },
  };
  notes = [{ subject: "title", to: "yew", text: "Shorter titles." }];
  await start();
  expect(dialog()).not.toBeNull();
  const [chat, title] = texts("swap");
  expect(chat).toBe("Chat model Elm 2 In Oak 1 Out You still use Oak 1");
  expect(title).toBe(
    "Title generation model Yew 1 In Fir 1 Retired Shorter titles.",
  );
  expect(texts("joined")).toEqual(["New in the squad Ash 1"]);
  expect(texts("left")).toEqual([]);
});

it("is shown again until it is closed, and then for the next change", async () => {
  catalog = { ...catalog, models: [model("elm", "Elm 2")] };
  await start();
  await start();
  expect(dialog()).not.toBeNull();
  document
    .querySelector<HTMLElement>('[data-testid="octavo-lineup-close"]')
    ?.click();
  await flushPromises();
  expect(dialog()).toBeNull();
  await start();
  expect(dialog()).toBeNull();
});

it("tells of a default that the person's settings follow", async () => {
  followed = { approvalStrategy: "decisions" };
  await start();
  // Octavo has no model for it yet, so nothing changed.
  expect(dialog()).toBeNull();
  catalog = { ...catalog, decisionsModels: [model("judge", "Judge 1")] };
  await start();
  expect(texts("swap")).toEqual([
    "Automatic approval path Decision model (Beta) In Model review Out",
  ]);
});

it("waits for a question about defaults, and closes with other windows", async () => {
  catalog = { ...catalog, models: [model("elm", "Elm 2")] };
  offers = [{ id: "memoryEnabled", own: false, offered: true }];
  await start();
  expect(useOctavoLineupStore().changes).toHaveLength(2);
  expect(dialog()).toBeNull();
  offers = [];
  await start();
  expect(dialog()).not.toBeNull();
  for (const changed of listeners) changed(OCTAVO_LINEUP_PREFERENCE_KEY, "{}");
  await flushPromises();
  expect(dialog()).toBeNull();
});

it("shows nothing while signed out or without Octavo's models", async () => {
  const models = catalog.models;
  catalog = { ...catalog, models: [] };
  await start();
  expect(dialog()).toBeNull();
  expect(saved[OCTAVO_LINEUP_PREFERENCE_KEY]).toContain("Oak 1");
  catalog = { ...catalog, models: [model("elm", "Elm 2")] };
  status = { state: "signed-out" };
  await start();
  expect(dialog()).toBeNull();
  catalog = { ...catalog, models };
});
