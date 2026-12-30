import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { AgentDefaultOffer } from "@/shared/agentDefaults";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useModelsStore } from "@/stores/models";
import AgentDefaultsDialog from "../AgentDefaultsDialog.vue";

vi.mock("@/app/errors/errorHandler", () => ({ handleError: vi.fn() }));

const approval: AgentDefaultOffer = {
  id: "approvalStrategy",
  own: "model",
  offered: "decisions",
};
const media: AgentDefaultOffer = {
  id: "tools.media",
  own: true,
  offered: false,
};
let open: AgentDefaultOffer[];
let decisionsModels: unknown[];
const answer = vi.fn();
const originalPine = window.pine;
let wrapper: VueWrapper | undefined;

async function start(): Promise<void> {
  const pinia = createPinia();
  setActivePinia(pinia);
  await useModelsStore().load();
  wrapper = mount(AgentDefaultsDialog, {
    attachTo: document.body,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  await flushPromises();
}
const rows = () =>
  [...document.querySelectorAll('[data-testid="agent-defaults-row"]')].map(
    (row) => row.textContent.replace(/\s+/g, " ").trim(),
  );
const dialog = () =>
  document.querySelector('[data-testid="agent-defaults"][data-state="open"]');

beforeEach(() => {
  open = [approval, media];
  decisionsModels = [{ id: "d1.3", name: "D1", providerId: "octavo-account" }];
  answer.mockReset().mockResolvedValue([]);
  window.pine = {
    agentDefaults: { offers: () => Promise.resolve(open), answer },
    getModelCatalog: () =>
      Promise.resolve({ models: [], providers: [], decisionsModels }),
    getAutoApprovalSettings: () => Promise.resolve({}),
  } as unknown as typeof window.pine;
});
afterEach(() => {
  wrapper?.unmount();
  window.pine = originalPine;
});

it.each([
  ["use", true],
  ["keep", false],
])("shows both values, and %s answers for all of them", async (name, use) => {
  await start();
  expect(rows()).toHaveLength(2);
  expect(rows()[0]).toContain("Model review");
  expect(rows()[0]).toContain("Decision model (Beta)");
  expect(rows()[1]).toMatch(/On.*Off/);
  document
    .querySelector<HTMLElement>(`[data-testid="agent-defaults-${name}"]`)
    ?.click();
  await flushPromises();
  expect(answer).toHaveBeenCalledWith({
    use,
    offers: [
      { id: "approvalStrategy", offered: "decisions" },
      { id: "tools.media", offered: false },
    ],
  });
  expect(dialog()).toBeNull();
});

it("does not offer screening while Octavo has no model for it", async () => {
  decisionsModels = [];
  open = [approval];
  await start();
  expect(dialog()).toBeNull();
});

it("goes away when another window or device answered", async () => {
  await start();
  expect(dialog()).not.toBeNull();
  open = [];
  useAccountSyncStore().appliedRevision += 1;
  await flushPromises();
  expect(dialog()).toBeNull();
});
