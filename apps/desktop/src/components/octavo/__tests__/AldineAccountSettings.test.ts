import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, disposePinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import OctavoSettings from "@/components/preferences/OctavoSettings.vue";
import type {
  AldineAccountApi,
  AldineAccountStatus,
  OctavoPlanUsage,
} from "@/shared/aldineAccount";
import type { PineModelCatalog } from "@/shared/models";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

const client = vi.hoisted(() => ({ isDesktop: true }));
vi.mock("@/lib/clientRuntime", async (original) => ({
  ...(await original<object>()),
  isDesktopClient: () => client.isDesktop,
}));

const FREE: OctavoPlanUsage = {
  plan: "free",
  windows: [
    { id: "month", usedPercent: 42.4, resetsAt: "2027-01-01T00:00:00.000Z" },
    { id: "week", usedPercent: 100, resetsAt: "2026-12-28T00:00:00.000Z" },
  ],
  search: { usedPercent: 8, resetsAt: null },
  subscription: null,
};
const PRO: OctavoPlanUsage = {
  ...FREE,
  plan: "pro",
  subscription: {
    status: "active",
    renewsAt: "2027-01-15T12:00:00.000Z",
    endsAt: null,
  },
};
const CURRENCY = /[$¥€£₽₩]/;

const api = {
  status: vi.fn<AldineAccountApi["status"]>(),
  usage: vi.fn<AldineAccountApi["usage"]>(),
  signIn: vi.fn<AldineAccountApi["signIn"]>(),
  cancelSignIn: vi.fn<AldineAccountApi["cancelSignIn"]>(),
  signOut: vi.fn<AldineAccountApi["signOut"]>(),
  openPage: vi.fn<AldineAccountApi["openPage"]>(),
  onChanged: vi.fn<AldineAccountApi["onChanged"]>(() => () => undefined),
};
const mounted: { unmount: () => void }[] = [];

async function mountSettings(status: AldineAccountStatus) {
  api.status.mockResolvedValue(status);
  const pinia = createPinia();
  setActivePinia(pinia);
  useModelsStore().catalog = {
    providers: [
      {
        id: "octavo",
        name: "Octavo",
        configured: false,
        isCustom: false,
        modelCount: 0,
        authMethods: [{ type: "api_key", label: "Octavo API key" }],
      },
    ],
    models: [
      { id: "m1", name: "Account model", providerId: "octavo-account" },
      { id: "m2", name: "Key model", providerId: "octavo" },
    ],
  } as unknown as PineModelCatalog;
  await useAldineAccountStore().connect();
  const wrapper = mount(OctavoSettings, {
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      stubs: { ProviderAuthDialog: true, AlertDialog: true },
    },
  });
  mounted.push(wrapper, { unmount: () => disposePinia(pinia) });
  return wrapper;
}

beforeEach(() => {
  vi.clearAllMocks();
  client.isDesktop = true;
  api.usage.mockResolvedValue({ status: "ready", usage: FREE });
  api.signIn.mockResolvedValue({ ok: true });
  api.signOut.mockResolvedValue({ revoked: true });
  api.openPage.mockResolvedValue({ ok: true });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      aldineAccount: api,
      getOctavoUsage: vi.fn().mockResolvedValue({ status: "not-connected" }),
    },
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

it("shows only the key settings when there is no account service", async () => {
  const wrapper = await mountSettings({ state: "unavailable" });
  await flushPromises();
  expect(wrapper.find('[data-testid="aldine-account"]').exists()).toBe(false);
  expect(wrapper.text()).not.toContain("Aldine Account");
  expect(wrapper.get('[data-testid="octavo-connect"]').text()).toBe("Add key");
});

it("signs in with browser pages in the app's language, beside the key", async () => {
  const wrapper = await mountSettings({ state: "signed-out" });
  expect(wrapper.find('[data-testid="octavo-connect"]').exists()).toBe(true);
  expect(wrapper.find('[data-testid="aldine-account-usage"]').exists()).toBe(
    false,
  );
  api.signIn.mockResolvedValue({ ok: false, problem: "timeout" });
  await wrapper.get('[data-testid="aldine-account-sign-in"]').trigger("click");
  await flushPromises();
  expect(api.signIn.mock.calls[0]?.[0].pages.success.title).toBe(
    "You are signed in",
  );
  expect(
    wrapper.get('[data-testid="aldine-account-problem"]').text(),
  ).toContain("not finished in time");
});

it("can cancel, and says nothing about a cancelled sign-in", async () => {
  const wrapper = await mountSettings({ state: "signed-out" });
  api.signIn.mockResolvedValue({ ok: false, problem: "cancelled" });
  await wrapper.get('[data-testid="aldine-account-sign-in"]').trigger("click");
  await flushPromises();
  expect(wrapper.find('[data-testid="aldine-account-problem"]').exists()).toBe(
    false,
  );
  useAldineAccountStore().status = { state: "signing-in" };
  await flushPromises();
  await wrapper.get('[data-testid="aldine-account-cancel"]').trigger("click");
  expect(api.cancelSignIn).toHaveBeenCalledOnce();
});

it("shows the plan and its use in shares, never in money", async () => {
  let answer: () => void = () => undefined;
  api.usage.mockReturnValue(
    new Promise((resolve) => {
      answer = () => resolve({ status: "ready", usage: FREE });
    }),
  );
  const wrapper = await mountSettings({
    state: "signed-in",
    name: "Ada",
    email: "ada@example.test",
  });
  const account = wrapper.get('[data-testid="aldine-account"]');
  expect(account.find('[data-slot="skeleton"]').exists()).toBe(true);
  answer();
  await flushPromises();
  expect(account.find('[data-slot="skeleton"]').exists()).toBe(false);
  const text = account.text();
  expect(text).toContain("ada@example.test");
  expect(text).toContain("Octavo Free");
  expect(text).toContain("42% used");
  expect(text).toContain("Nothing is left of this allowance.");
  expect(text).toContain("Web search");
  expect(text).toContain("Resets");
  expect(text).not.toMatch(CURRENCY);
  expect(wrapper.get('[data-testid="aldine-account-models"]').text()).toBe(
    "Account model",
  );
});

it("opens the upgrade and reads the plan again on return", async () => {
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  window.dispatchEvent(new Event("focus"));
  expect(api.usage).toHaveBeenCalledOnce();
  await wrapper.get('[data-testid="aldine-account-upgrade"]').trigger("click");
  await flushPromises();
  expect(api.openPage).toHaveBeenCalledWith("upgrade");
  api.usage.mockResolvedValue({ status: "ready", usage: PRO });
  window.dispatchEvent(new Event("focus"));
  await flushPromises();
  expect(wrapper.get('[data-testid="aldine-account-plan"]').text()).toBe(
    "Octavo Pro",
  );
  expect(wrapper.get('[data-testid="aldine-account-renewal"]').text()).toBe(
    "Renews on January 15, 2027.",
  );
  expect(wrapper.find('[data-testid="aldine-account-upgrade"]').exists()).toBe(
    false,
  );
  await wrapper
    .get('[data-testid="aldine-account-subscription"]')
    .trigger("click");
  expect(api.openPage).toHaveBeenLastCalledWith("subscription");
});

it.each([
  ["active", "Pro is not active right now."],
  ["past_due", "Pro is not active right now."],
  ["paused", "The subscription is paused."],
] as const)(
  "leads to the subscription, not a checkout, on Free while it is %s",
  async (status, text) => {
    const subscription = { status, renewsAt: null, endsAt: null };
    api.usage.mockResolvedValue({
      status: "ready",
      usage: { ...FREE, subscription },
    });
    const wrapper = await mountSettings({ state: "signed-in" });
    await flushPromises();
    expect(
      wrapper.find('[data-testid="aldine-account-upgrade"]').exists(),
    ).toBe(false);
    expect(
      wrapper.find('[data-testid="aldine-account-subscription"]').exists(),
    ).toBe(true);
    expect(
      wrapper.get('[data-testid="aldine-account-renewal"]').text(),
    ).toContain(text);
  },
);

it("offers Pro, not used-up figures, while Free takes no new accounts", async () => {
  const none = { usedPercent: 100, resetsAt: null };
  api.usage.mockResolvedValue({
    status: "ready",
    usage: {
      ...FREE,
      closed: true,
      windows: [{ id: "month", ...none }],
      search: none,
    },
  });
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  expect(wrapper.get('[data-testid="aldine-account-renewal"]').text()).toBe(
    "Free is not open to new accounts right now. You can start with Pro.",
  );
  expect(wrapper.find('[data-testid="aldine-account-upgrade"]').exists()).toBe(
    true,
  );
  expect(wrapper.find('[data-testid="aldine-account-usage"]').exists()).toBe(
    false,
  );
});

it("shows a failure in place of the figures", async () => {
  api.usage.mockResolvedValue({ status: "failed", problem: "unreachable" });
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  const account = wrapper.get('[data-testid="aldine-account"]');
  expect(account.find('[data-slot="skeleton"]').exists()).toBe(false);
  expect(
    wrapper.get('[data-testid="aldine-account-usage-problem"]').text(),
  ).toContain("could not be reached");
});

it("leaves signing in and paying to the computer that runs Pine", async () => {
  client.isDesktop = false;
  const wrapper = await mountSettings({ state: "signed-out" });
  expect(wrapper.get('[data-testid="aldine-account"]').text()).toContain(
    "Sign in on the computer that runs Pine.",
  );
  expect(
    wrapper.get('[data-testid="aldine-account"]').find("button").exists(),
  ).toBe(false);
});
