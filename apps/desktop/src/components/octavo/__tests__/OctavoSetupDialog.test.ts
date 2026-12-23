import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineModelCatalog } from "@/shared/models";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useSessionStore } from "@/stores/session";
import OctavoSetupDialog from "../OctavoSetupDialog.vue";

vi.mock("@/app/errors/errorHandler", () => ({ handleError: vi.fn() }));

const ACCOUNT = { providerId: "octavo-account", providerName: "Octavo" };
const chat = (id: string, more = {}) => ({
  api: "openai-completions",
  contextWindow: 1,
  id,
  input: ["text"],
  maxTokens: 1,
  name: id.toUpperCase(),
  reasoning: true,
  supportedThinkingLevels: ["off", "high"],
  ...ACCOUNT,
  ...more,
});
const catalog = {
  providers: [
    { id: "octavo-account", name: "Octavo", configured: true, authMethods: [] },
  ],
  models: [
    chat("other", { providerId: "maker" }),
    chat("small", {
      recommendedFor: ["title", "unheard-of"],
      specialized: true,
    }),
    chat("next", { isTest: true }),
    chat("deep"),
    chat("strict", { recommendedFor: ["approval", "prompt"] }),
  ],
  imageModels: [
    { id: "next-image", name: "Next", isTest: true, ...ACCOUNT },
    { id: "dream", name: "Dream", notices: ["retains_data"], ...ACCOUNT },
  ],
  decisionsModels: [
    { id: "next-d", name: "Next", isTest: true, ...ACCOUNT },
    { id: "d1", name: "D1", ...ACCOUNT },
  ],
  defaultSelection: { providerId: "maker", modelId: "other" },
} as unknown as PineModelCatalog;

const picks: [string, unknown][] = [];
const pick = (name: string) =>
  vi.fn((request: unknown) => {
    picks.push([name, request]);
    return Promise.resolve(request);
  });
let read: PineModelCatalog;
let wrapper: VueWrapper | undefined;
const page = { title: "", description: "" };
const originalPine = window.pine;
const dialog = () => document.querySelector('[data-testid="octavo-setup"]');
const button = (text: string) =>
  [...(dialog()?.querySelectorAll("button") ?? [])].find((candidate) =>
    candidate.textContent.includes(text),
  );

beforeEach(() => {
  picks.length = 0;
  read = catalog;
  window.pine = {
    aldineAccount: { signIn: () => Promise.resolve({ ok: true }) },
    getModelCatalog: () => Promise.resolve(read),
    discoverOctavoModels: () => Promise.resolve({ connected: true }),
    selectUtilityModel: pick("title"),
    selectApprovalModel: pick("approval"),
    selectPromptRewriteModel: pick("prompt"),
    selectLiveTranslationModel: pick("translation"),
    selectImageModel: pick("image"),
    selectDefaultModel: pick("default"),
    selectModel: pick("current"),
    getAutoApprovalSettings: () =>
      Promise.resolve({ strategy: "model", decisionsModel: "jev" }),
    setAutoApprovalSettings: pick("decisions"),
  } as unknown as typeof window.pine;
  const pinia = createPinia();
  setActivePinia(pinia);
  wrapper = mount(OctavoSetupDialog, {
    attachTo: document.body,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
});
afterEach(() => {
  wrapper?.unmount();
  window.pine = originalPine;
});

const signIn = async () => {
  await useAldineAccountStore().signIn({
    pages: { success: page, failure: page },
  });
  await flushPromises();
};

it("picks every model of Octavo's setup only once it is accepted", async () => {
  expect(dialog()).toBeNull();
  await signIn();
  const rows = [
    ...(dialog()?.querySelectorAll('[data-testid="octavo-setup-row"]') ?? []),
  ].map((row) => row.textContent);
  expect(rows).toHaveLength(6);
  expect(rows[0]).toContain("DEEP");
  expect(rows[4]).toContain("keeps prompts");
  expect(picks).toEqual([]);

  Object.assign(useSessionStore(), { activeSession: { id: "s1" } });
  button("Use setup")?.click();
  await flushPromises();
  const of = (modelId: string) => ({ providerId: "octavo-account", modelId });
  expect(picks).toEqual([
    ["title", of("small")],
    ["approval", of("strict")],
    ["prompt", of("strict")],
    ["image", of("dream")],
    [
      "decisions",
      {
        strategy: "model",
        decisionsModel: "d1",
        decisionsProviderId: "octavo-account",
        followsOctavo: true,
      },
    ],
    ["default", { selection: of("deep") }],
    ["current", expect.objectContaining(of("deep"))],
  ]);
  expect(dialog()).toBeNull();
});

it("changes nothing when it is declined", async () => {
  await signIn();
  button("Not now")?.click();
  await flushPromises();
  expect(dialog()).toBeNull();
  expect(picks).toEqual([]);
});

it("does not ask while Octavo has no models to offer", async () => {
  read = { ...catalog, models: [catalog.models[0]] };
  await signIn();
  expect(dialog()).toBeNull();
});
