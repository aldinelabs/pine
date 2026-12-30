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
import type { OctavoServedContent } from "@/shared/octavoContent";
import type { PineModelCatalog } from "@/shared/models";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useCurrencyStore } from "@/stores/currency";
import { useModelsStore } from "@/stores/models";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

const client = vi.hoisted(() => ({ isDesktop: true }));
vi.mock("@/lib/clientRuntime", async (original) => ({
  ...(await original<object>()),
  isDesktopClient: () => client.isDesktop,
}));

const FREE: OctavoPlanUsage = {
  plan: "free",
  windows: [
    { id: "week", usedPercent: 42.4, resetsAt: "2026-12-28T00:00:00.000Z" },
    { id: "5h", usedPercent: 100, resetsAt: "2026-12-21T00:00:00.000Z" },
  ],
  subscription: null,
};
const PRO: OctavoPlanUsage = {
  ...FREE,
  plan: "pro",
  subscription: {
    status: "active",
    renewsAt: "2027-01-15T12:00:00.000Z",
    endsAt: null,
    nextPlan: null,
  },
};
const PLUS: OctavoPlanUsage = { ...PRO, plan: "plus" };
const CONTENT: OctavoServedContent = {
  plans: [
    { id: "free" },
    { id: "plus", prices: { USD: "499", CAD: "699", CNY: "3500" } },
    { id: "pro", prices: { USD: "999", CAD: "1399", CNY: "6900" } },
  ],
};
const CURRENCY = /[$¥€£₽₩]/;

const api = {
  status: vi.fn<AldineAccountApi["status"]>(),
  usage: vi.fn<AldineAccountApi["usage"]>(),
  signIn: vi.fn<AldineAccountApi["signIn"]>(),
  cancelSignIn: vi.fn<AldineAccountApi["cancelSignIn"]>(),
  signOut: vi.fn<AldineAccountApi["signOut"]>(),
  openPage: vi.fn<AldineAccountApi["openPage"]>(),
  content: vi.fn<AldineAccountApi["content"]>(),
  checkout: vi.fn<AldineAccountApi["checkout"]>(),
  previewPlan: vi.fn<AldineAccountApi["previewPlan"]>(),
  planDiscounts: vi.fn<AldineAccountApi["planDiscounts"]>(),
  changePlan: vi.fn<AldineAccountApi["changePlan"]>(),
  creditPacks: vi.fn<AldineAccountApi["creditPacks"]>(),
  buyCredits: vi.fn<AldineAccountApi["buyCredits"]>(),
  onChanged: vi.fn<AldineAccountApi["onChanged"]>(() => () => undefined),
};
const mounted: { unmount: () => void }[] = [];

async function mountSettings(status: AldineAccountStatus) {
  api.status.mockResolvedValue(status);
  const pinia = createPinia();
  setActivePinia(pinia);
  useModelsStore().catalog = {
    providers: [],
    models: [
      { id: "m1", name: "Account model", providerId: "octavo-account" },
      { id: "m2", name: "Other model", providerId: "openai" },
      {
        id: "m3",
        name: "Title model",
        providerId: "octavo-account",
        specialized: true,
      },
    ],
    imageModels: [
      { id: "i1", name: "Dream", providerId: "octavo-account" },
      { id: "i2", name: "Other", providerId: "openrouter" },
    ],
    decisionsModels: [{ id: "d1", name: "D1", providerId: "octavo-account" }],
  } as unknown as PineModelCatalog;
  await useAldineAccountStore().connect();
  const wrapper = mount(OctavoSettings, {
    global: {
      plugins: [pinia, createAppI18n("en-US")],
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
  api.checkout.mockResolvedValue({ ok: true });
  api.content.mockResolvedValue(CONTENT);
  api.planDiscounts.mockResolvedValue({});
  api.changePlan.mockResolvedValue({ ok: true });
  api.buyCredits.mockResolvedValue({ ok: true });
  api.creditPacks.mockResolvedValue({
    ok: true,
    packs: [
      {
        credits: 600,
        prices: { USD: "500", CNY: "3500" },
        multiplier: 1.2,
      },
      { credits: 1_300, prices: null },
    ],
  });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      aldineAccount: api,
    },
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

it("shows nothing when there is no account service", async () => {
  const wrapper = await mountSettings({ state: "unavailable" });
  await flushPromises();
  expect(wrapper.find('[data-testid="aldine-account"]').exists()).toBe(false);
  expect(wrapper.text()).toBe("");
});

it("signs in with browser pages in the app's language", async () => {
  const wrapper = await mountSettings({ state: "signed-out" });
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
  expect(text).toContain("Weekly allowance42% used");
  expect(text).toContain("Nothing is left of this allowance.");
  expect(text).toContain("Resets");
  expect(
    wrapper.get('[data-testid="aldine-account-usage"]').text(),
  ).not.toMatch(CURRENCY);
  const plans = wrapper.get('[data-testid="octavo-plans"]').text();
  expect(plans).toContain("Free $0 / monthBasic weekly usageCurrent plan");
  expect(plans).toContain("Plus $4.99 / month10x the usage of Free");
  expect(plans).toContain("Pro $9.99 / month20x the usage of Free");
  expect(
    wrapper
      .get('[data-testid="aldine-account-models"]')
      .findAll("dt, dd")
      .map((part) => part.text()),
  ).toEqual([
    "Conversations",
    "Account model",
    "Specialized models",
    "Title model",
    "Images",
    "Dream",
    "Decisions",
    "D1",
  ]);
});

it("asks before it applies Octavo's setup", async () => {
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  vi.spyOn(useModelsStore(), "loadWithOctavo").mockResolvedValue();
  const setup = useOctavoSetupStore();
  const apply = vi.spyOn(setup, "apply");
  await wrapper.get('[data-testid="aldine-account-setup"]').trigger("click");
  await flushPromises();
  expect(setup.isOpen).toBe(true);
  expect(apply).not.toHaveBeenCalled();
});

it("opens the checkout and reads the plan again on return", async () => {
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  window.dispatchEvent(new Event("focus"));
  expect(api.usage).toHaveBeenCalledOnce();
  await wrapper.get('[data-testid="octavo-plan-pro-action"]').trigger("click");
  await flushPromises();
  expect(api.checkout).toHaveBeenCalledWith("pro");
  api.usage.mockResolvedValue({ status: "ready", usage: PRO });
  window.dispatchEvent(new Event("focus"));
  await flushPromises();
  expect(wrapper.get('[data-testid="aldine-account-plan"]').text()).toBe(
    "Octavo Pro",
  );
  expect(wrapper.get('[data-testid="aldine-account-renewal"]').text()).toBe(
    "Renews on January 15, 2027.",
  );
  expect(wrapper.find('[data-testid="octavo-plan-pro-action"]').exists()).toBe(
    false,
  );
  await wrapper
    .get('[data-testid="aldine-account-subscription"]')
    .trigger("click");
  expect(api.openPage).toHaveBeenLastCalledWith("subscription");
});

it.each([
  ["active", "Your paid plan is not active right now."],
  ["past_due", "Your paid plan is not active right now."],
  ["paused", "The subscription is paused."],
] as const)(
  "leads to the subscription, not a checkout, on Free while it is %s",
  async (status, text) => {
    const subscription = {
      status,
      renewsAt: null,
      endsAt: null,
      nextPlan: null,
    };
    api.usage.mockResolvedValue({
      status: "ready",
      usage: { ...FREE, subscription },
    });
    const wrapper = await mountSettings({ state: "signed-in" });
    await flushPromises();
    expect(
      wrapper.find('[data-testid="octavo-plan-pro-action"]').exists(),
    ).toBe(false);
    expect(
      wrapper.find('[data-testid="aldine-account-subscription"]').exists(),
    ).toBe(true);
    expect(
      wrapper.get('[data-testid="aldine-account-renewal"]').text(),
    ).toContain(text);
  },
);

it("offers the paid plans, not used-up figures, while Free takes no new accounts", async () => {
  const none = { usedPercent: 100, resetsAt: null };
  api.usage.mockResolvedValue({
    status: "ready",
    usage: {
      ...FREE,
      closed: true,
      windows: [{ id: "week", ...none }],
    },
  });
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  expect(wrapper.get('[data-testid="aldine-account-renewal"]').text()).toBe(
    "Free is not open to new accounts right now. You can start with a paid plan or Usage Credits.",
  );
  expect(wrapper.find('[data-testid="octavo-plan-free"]').exists()).toBe(false);
  expect(wrapper.find('[data-testid="octavo-plan-plus-action"]').exists()).toBe(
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

async function mountPlan(usage: OctavoPlanUsage) {
  api.usage.mockResolvedValue({ status: "ready", usage });
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  const button = (plan: string) =>
    wrapper.find(`[data-testid="octavo-plan-${plan}-action"]`);
  const click = async (target: { trigger: (name: string) => unknown }) => {
    await target.trigger("click");
    await flushPromises();
  };
  const dialog = () => document.body.querySelector('[role="alertdialog"]');
  const confirm = async () => {
    dialog()
      ?.querySelector<HTMLElement>('[data-testid="octavo-plan-confirm"]')
      ?.click();
    await flushPromises();
  };
  return { wrapper, button, click, dialog, confirm };
}

it("asks before an upgrade with the exact charge, then waits for the plan", async () => {
  api.previewPlan.mockResolvedValue({
    ok: true,
    charge: { amount: "321", currency: "USD" },
  });
  const { wrapper, button, click, dialog, confirm } = await mountPlan(PLUS);
  expect(button("plus").exists()).toBe(false);
  await click(button("pro"));
  expect(dialog()?.textContent).toContain(
    "$3.21 is charged now to your saved payment method",
  );
  expect(api.changePlan).not.toHaveBeenCalled();

  await confirm();
  expect(api.changePlan).toHaveBeenCalledExactlyOnceWith("pro");
  // Octavo still tells of Plus, so nobody may pay a second time.
  const renewal = () =>
    wrapper.get('[data-testid="aldine-account-renewal"]').text();
  expect(renewal()).toContain("is being updated");
  expect(button("pro").attributes("disabled")).toBeDefined();
  api.usage.mockResolvedValue({ status: "ready", usage: PRO });
  window.dispatchEvent(new Event("focus"));
  await flushPromises();
  expect(renewal()).toBe("Renews on January 15, 2027.");
  expect(button("plus").attributes("disabled")).toBeUndefined();
});

it("reads a charge in a currency without cents", async () => {
  api.previewPlan.mockResolvedValue({
    ok: true,
    charge: { amount: "480", currency: "JPY" },
  });
  const { button, click, dialog } = await mountPlan(PLUS);
  await click(button("pro"));
  expect(dialog()?.textContent).toContain("¥480 is charged now");
});

it("plans a downgrade without a charge, and can take it back", async () => {
  api.previewPlan.mockResolvedValue({ ok: true, charge: null });
  const { wrapper, button, click, dialog, confirm } = await mountPlan(PRO);
  await click(button("plus"));
  expect(dialog()?.textContent).toContain("Nothing is charged now.");
  api.usage.mockResolvedValue({
    status: "ready",
    usage: {
      ...PRO,
      subscription: { ...PRO.subscription!, nextPlan: "plus" },
    },
  });
  await confirm();
  expect(wrapper.get('[data-testid="aldine-account-renewal"]').text()).toBe(
    "Changes to Plus on January 15, 2027.",
  );
  expect(button("plus").exists()).toBe(false);
  await click(button("pro"));
  expect(dialog()?.textContent).toContain("The change to Plus is cancelled");
  await confirm();
  expect(api.changePlan).toHaveBeenLastCalledWith("pro");
});

it.each([
  ["plan-change-unavailable", "cannot be changed right now", false],
  ["payment-failed", "The payment was declined", true],
  ["plan-change-unknown", "Pine cannot tell", true],
] as const)(
  "explains %s, and looks again only when the plan may have changed",
  async (problem, text, looks) => {
    api.previewPlan.mockResolvedValue({ ok: true, charge: null });
    api.changePlan.mockResolvedValue({ ok: false, problem });
    const { wrapper, button, click, confirm } = await mountPlan(PLUS);
    api.usage.mockClear();
    await click(button("pro"));
    await confirm();
    expect(wrapper.get('[data-testid="octavo-plan-problem"]').text()).toContain(
      text,
    );
    expect(api.usage).toHaveBeenCalledTimes(looks ? 1 : 0);
  },
);

it("offers no change while the subscription is paused or unpaid", async () => {
  for (const change of [
    { status: "paused" as const },
    { status: "past_due" as const },
  ]) {
    const { button } = await mountPlan({
      ...PLUS,
      subscription: { ...PLUS.subscription!, ...change },
    });
    expect(button("pro").exists()).toBe(false);
  }
});

it("marks even use from the first hours of a week of 7.75 days", async () => {
  const resetsAt = new Date(Date.now() + 185 * 3_600_000).toISOString();
  const { wrapper } = await mountPlan({
    ...PRO,
    windows: [{ id: "week", usedPercent: 1, resetsAt }],
  });
  expect(wrapper.find('[data-slot="octavo-usage-projected"]').exists()).toBe(
    true,
  );
});

it("sells the packs of credits Octavo lists, also on Free and without a price", async () => {
  const { wrapper, click } = await mountPlan({ ...FREE, credits: 1_250 });
  const section = wrapper.get('[data-testid="octavo-credits"]');
  expect(section.get('[data-testid="octavo-credits-left"]').text()).toBe(
    "1,250",
  );
  const pack = (credits: number) =>
    section.get(`[data-testid="octavo-credits-${credits}"]`);
  expect(pack(600).text()).toContain("600 credits");
  expect(pack(600).text()).toContain("$5");
  expect(pack(600).text()).toContain("1.2×");
  expect(pack(1_300).text()).not.toContain("×");
  expect(pack(1_300).text()).not.toMatch(CURRENCY);
  await click(pack(1_300).get("button"));
  expect(api.buyCredits).toHaveBeenCalledExactlyOnceWith(1_300);
});

it("reads the packs again when one cannot be bought or none came", async () => {
  api.creditPacks.mockResolvedValueOnce({ ok: false, problem: "unreachable" });
  const { wrapper, click } = await mountPlan({ ...FREE, credits: 0 });
  await click(wrapper.get('[data-testid="octavo-credits-retry"]'));
  expect(wrapper.find('[data-testid="octavo-credits-problem"]').exists()).toBe(
    false,
  );
  api.buyCredits.mockResolvedValue({ ok: false, problem: "failed" });
  api.creditPacks.mockResolvedValue({
    ok: true,
    packs: [{ credits: 700, prices: null }],
  });
  await click(wrapper.get('[data-testid="octavo-credits-600"] button'));
  expect(wrapper.find('[data-testid="octavo-credits-problem"]').exists()).toBe(
    true,
  );
  expect(wrapper.find('[data-testid="octavo-credits-700"]').exists()).toBe(
    true,
  );
});

it("says that credits are in use once the allowance is used up", async () => {
  const windows = [{ id: "week", usedPercent: 100, resetsAt: null }];
  const { wrapper } = await mountPlan({ ...FREE, windows, credits: 20 });
  const usage = wrapper.get('[data-testid="aldine-account-usage"]').text();
  expect(usage).toContain("Using credits now.");
  expect(usage).not.toContain("Nothing is left");
});

it("shows no credits where Octavo has none, and sells none remotely", async () => {
  const none = await mountPlan(FREE);
  expect(none.wrapper.find('[data-testid="octavo-credits"]').exists()).toBe(
    false,
  );
  client.isDesktop = false;
  api.creditPacks.mockClear();
  const { wrapper } = await mountPlan({ ...FREE, credits: 20 });
  const section = wrapper.get('[data-testid="octavo-credits"]');
  expect(section.text()).toContain("Credits left20");
  expect(section.find("button").exists()).toBe(false);
  expect(api.creditPacks).not.toHaveBeenCalled();
});

it("shows prices in the chosen currency, else in dollars, never converted", async () => {
  const { wrapper } = await mountPlan({ ...FREE, credits: 0 });
  const currency = useCurrencyStore();
  const shown = async (choice: "CNY" | "CAD" | "EUR") => {
    currency.setPreference(choice);
    await flushPromises();
    return ["octavo-plan-free", "octavo-plan-pro", "octavo-credits-600"].map(
      (id) =>
        /(CN|CA)?[$¥][\d.]+/.exec(
          wrapper.get(`[data-testid="${id}"]`).text(),
        )?.[0],
    );
  };
  try {
    expect(await shown("CNY")).toEqual(["CN¥0", "CN¥69", "CN¥35"]);
    // This pack has no price in Canadian dollars.
    expect(await shown("CAD")).toEqual(["CA$0", "CA$13.99", "$5"]);
    currency.rates = { base: "USD", date: "2026-12-21", rates: { EUR: 0.9 } };
    expect(await shown("EUR")).toEqual(["$0", "$9.99", "$5"]);
  } finally {
    currency.setPreference("auto");
  }
});

it("shows what this account pays beside the regular price", async () => {
  let answer: () => void = () => undefined;
  api.planDiscounts.mockReturnValue(
    new Promise((resolve) => {
      answer = () =>
        resolve({
          plus: { prices: { USD: "0", CNY: "0" }, payments: null },
          pro: { prices: { USD: "499" }, payments: 1 },
        });
    }),
  );
  api.usage.mockResolvedValue({
    status: "ready",
    usage: { ...FREE, credits: 0 },
  });
  api.creditPacks.mockResolvedValue({
    ok: true,
    packs: [
      {
        credits: 600,
        prices: { USD: "500", CNY: "3500" },
        discount: { prices: { USD: "250" } },
      },
    ],
  });
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  const price = (plan: string) =>
    wrapper.find(`[data-testid="octavo-plan-${plan}-price"]`);
  const struck = () => wrapper.findAll("del").map((each) => each.text());
  // The full price does not show first, to be lowered under one's eyes.
  expect(price("pro").exists()).toBe(false);
  answer();
  await flushPromises();
  expect(price("free").text()).toBe("$0 / month");
  expect(price("plus").text()).toContain("$0 / month");
  expect(price("plus").text()).toContain("Regular price $4.99");
  expect(price("pro").text()).toContain("$4.99 / month");
  expect(struck()).toEqual(["$4.99", "$9.99", "$5"]);
  const ends = '[data-testid$="-discount-ends"]';
  expect(wrapper.findAll(ends).map((each) => each.text())).toEqual([
    "First month only, then $9.99 / month",
  ]);
  expect(wrapper.get('[data-testid="octavo-credits-600"]').text()).toContain(
    "$2.50",
  );

  // A currency without a lower price keeps its own full one.
  useCurrencyStore().setPreference("CNY");
  await flushPromises();
  expect(struck()).toEqual(["CN¥35"]);
  expect(price("pro").text()).toBe("CN¥69 / month");
  expect(wrapper.find(ends).exists()).toBe(false);

  // Read again with the plan, which can end the discount.
  api.planDiscounts.mockResolvedValue({
    pro: { prices: { CNY: "3450" }, payments: 3 },
  });
  await useAldineAccountStore().loadUsage({ force: true });
  await flushPromises();
  expect(wrapper.get(ends).text()).toBe(
    "First 3 months only, then CN¥69 / month",
  );
  useCurrencyStore().setPreference("auto");
});

it("shows the regular prices when the discounts cannot be read", async () => {
  api.planDiscounts.mockRejectedValue(new Error("no such channel"));
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  expect(wrapper.get('[data-testid="octavo-plan-pro-price"]').text()).toBe(
    "$9.99 / month",
  );
  expect(wrapper.find("del").exists()).toBe(false);
});

it("divides the used part of the week's bar by what it was used for", async () => {
  const mountWith = async (
    breakdown?: OctavoPlanUsage["windows"][number]["breakdown"],
    usedPercent = 42,
  ) => {
    const window = { id: "week", usedPercent, resetsAt: null };
    const { wrapper } = await mountPlan({
      ...PLUS,
      windows: [breakdown ? { ...window, breakdown } : window],
    });
    return wrapper;
  };
  const breakdown = [
    { kind: "chat" as const, share: 82 },
    { kind: "search" as const, share: 17.6 },
    { kind: "extract" as const, share: 0.4 },
  ];
  const wrapper = await mountWith(breakdown);
  const segments = wrapper.findAll(
    '[data-testid="octavo-usage-breakdown"] > li',
  );
  expect(segments.map((segment) => segment.attributes("aria-label"))).toEqual([
    "Conversations 34.4%",
    "Web search 7.4%",
    "Reading web pages 0.2%",
  ]);
  expect(
    segments.map((segment) => (segment.element as HTMLElement).style.flexGrow),
  ).toEqual(["82", "17.6", "0.4"]);
  expect(
    wrapper.get('[data-slot="octavo-usage-fill"]').attributes("style"),
  ).toBe("width: 42%;");
  // Names show in tooltips alone.
  const usage = wrapper.get('[data-testid="aldine-account-usage"]');
  expect(usage.text()).not.toContain("Web search");
  await segments[1].trigger("focus");
  await flushPromises();
  expect(
    document.querySelector('[data-slot="tooltip-content"]')?.textContent,
  ).toContain("Web search7.4%");

  // A used-up week keeps its parts.
  const full = await mountWith(breakdown, 100);
  expect(
    full.findAll('[data-testid="octavo-usage-breakdown"] > li'),
  ).toHaveLength(3);

  // Too short to divide: plain, with one list for all of it.
  const short = await mountWith(breakdown, 9);
  expect(short.find('[data-testid="octavo-usage-breakdown"]').exists()).toBe(
    false,
  );
  const summary = short.get('[data-testid="octavo-usage-summary"]');
  expect(summary.classes()).toContain("bg-primary");
  await summary.trigger("focus");
  await flushPromises();
  const lists = [
    ...document.querySelectorAll('[data-slot="tooltip-content"] dl'),
  ];
  expect(lists.at(-1)?.textContent).toBe(
    "Conversations7.4%Web search1.6%Reading web pages<0.1%",
  );

  for (const none of [await mountWith([]), await mountWith()]) {
    expect(none.find('[data-slot="octavo-usage-fill"]').exists()).toBe(false);
    expect(none.find('[data-testid="octavo-usage-breakdown"]').exists()).toBe(
      false,
    );
  }
});

it("says which credits expire first", async () => {
  const id = '[data-testid="octavo-credits-expiring"]';
  const { wrapper } = await mountPlan({
    ...FREE,
    credits: 1_900,
    creditsExpiring: { credits: 1_300, at: "2027-12-21T12:00:00.000Z" },
  });
  expect(wrapper.get(id).text()).toBe(
    "Next to expire: 1,300 on December 21, 2027",
  );
  const none = await mountPlan({ ...FREE, credits: 1_900 });
  expect(none.wrapper.find(id).exists()).toBe(false);
});

const ending = (usage: OctavoPlanUsage): OctavoPlanUsage => ({
  ...usage,
  subscription: {
    ...usage.subscription!,
    renewsAt: null,
    endsAt: "2027-01-15T12:00:00.000Z",
  },
});

it("resumes a cancelled subscription without a charge", async () => {
  api.previewPlan.mockResolvedValue({ ok: true, charge: null });
  const { wrapper, button, click, dialog, confirm } = await mountPlan(
    ending(PLUS),
  );
  expect(button("plus").text()).toBe("Resume subscription");
  await click(button("plus"));
  expect(api.previewPlan).toHaveBeenCalledWith("plus");
  expect(dialog()?.textContent).toContain("Nothing is charged now.");
  expect(dialog()?.textContent).toContain("as Plus from January 15, 2027.");
  api.usage.mockResolvedValue({ status: "ready", usage: PLUS });
  await confirm();
  expect(api.changePlan).toHaveBeenCalledExactlyOnceWith("plus");
  expect(wrapper.get('[data-testid="aldine-account-renewal"]').text()).toBe(
    "Renews on January 15, 2027.",
  );
  expect(button("plus").exists()).toBe(false);
});

it("says that an upgrade resumes a cancelled subscription, and waits for both", async () => {
  api.previewPlan.mockResolvedValue({
    ok: true,
    charge: { amount: "321", currency: "USD" },
  });
  const { button, click, dialog, confirm } = await mountPlan(ending(PLUS));
  await click(button("pro"));
  expect(dialog()?.textContent).toContain("$3.21 is charged now");
  expect(dialog()?.textContent).toContain("as Pro from January 15, 2027.");
  // Resumed, but not upgraded yet: a second payment must not be possible.
  api.usage.mockResolvedValue({ status: "ready", usage: PLUS });
  await confirm();
  expect(button("pro").attributes("disabled")).toBeDefined();
  api.usage.mockResolvedValue({ status: "ready", usage: PRO });
  window.dispatchEvent(new Event("focus"));
  await flushPromises();
  expect(button("plus").attributes("disabled")).toBeUndefined();
});

it("offers a cancelled Pro only to go on as Pro", async () => {
  const { button } = await mountPlan(ending(PRO));
  expect(button("pro").text()).toBe("Resume subscription");
  expect(button("plus").exists()).toBe(false);
});

it("sets the plan apart that a reply linked to", async () => {
  const scrollIntoView = vi.fn();
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(
    scrollIntoView,
  );
  const wrapper = await mountSettings({
    state: "signed-in",
    name: "Ada",
    email: "ada@example.test",
  });
  await flushPromises();
  expect(wrapper.find("[data-highlighted]").exists()).toBe(false);

  useOctavoOfferStore().shown = "pro";
  await flushPromises();

  expect(wrapper.get("[data-highlighted]").attributes("data-testid")).toBe(
    "octavo-plan-pro",
  );
  expect(scrollIntoView).toHaveBeenCalledOnce();
});

it("sets the credits apart that a hint pointed to", async () => {
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(vi.fn());
  api.usage.mockResolvedValue({
    status: "ready",
    usage: { ...FREE, credits: 0 },
  });
  const wrapper = await mountSettings({ state: "signed-in" });
  useOctavoOfferStore().shown = "credits";
  await flushPromises();
  expect(wrapper.findAll("[data-highlighted]")).toHaveLength(1);
  expect(
    wrapper.get('[data-testid="octavo-credits"] [data-highlighted]').text(),
  ).toContain("600");
});

it("lists, words and sells the plans as Octavo describes them", async () => {
  api.content.mockResolvedValue({
    plans: [
      { id: "free", usage: "A little" },
      { id: "plus", name: "Plus 2", usage: null },
      ...CONTENT.plans!.slice(2),
      {
        id: "max",
        name: "Max",
        paid: true,
        usage: "Lots",
        prices: { USD: "4900" },
      },
    ],
    notes: { planValue: "Great value.", planPrice: null, credits: null },
  });
  api.previewPlan.mockResolvedValue({ ok: true, charge: null });
  const { wrapper, button, click, dialog, confirm } = await mountPlan(PRO);
  const rows = wrapper.get('[data-testid="octavo-plans"]').text();
  expect(rows).toContain("Free $0 / monthA little");
  expect(rows).toContain("Plus 2  Switch to Plus 2Pro");
  expect(rows).toContain("Max $49 / monthLots Upgrade to Max");
  expect(wrapper.get('[data-testid="octavo-plan-note"]').text()).toBe(
    "Great value.",
  );
  expect(wrapper.find('[data-testid="octavo-credits-note"]').exists()).toBe(
    false,
  );
  await click(button("plus"));
  expect(dialog()?.textContent).toContain(
    "You keep Pro until the next renewal. From then on, your plan is Plus 2.",
  );
  await confirm();
  expect(api.changePlan).toHaveBeenLastCalledWith("plus");
});

it("buys a plan that is newer than Pine", async () => {
  api.content.mockResolvedValue({
    plans: [...CONTENT.plans!, { id: "max", name: "Max", paid: true }],
  });
  const { button, click } = await mountPlan(FREE);
  await click(button("max"));
  expect(api.checkout).toHaveBeenCalledWith("max");
});

it("shows its own copy at once, then the last content, then Octavo's answer", async () => {
  const note = (planPrice: string): OctavoServedContent => ({
    ...CONTENT,
    notes: { planValue: null, planPrice, credits: null },
  });
  let answer: (content: OctavoServedContent) => void = () => undefined;
  let last: (content: OctavoServedContent) => void = () => undefined;
  api.content.mockImplementation(({ refresh }) =>
    refresh
      ? new Promise((resolve) => (answer = resolve))
      : new Promise((resolve) => (last = resolve)),
  );
  const { wrapper } = await mountPlan(FREE);
  const plans = () => wrapper.get('[data-testid="octavo-plans"]');
  const text = () => wrapper.get('[data-testid="octavo-plan-note"]').text();
  expect(text()).toContain("Paid plans renew every month");
  expect(plans().text()).toContain("10x the usage of Free");
  expect(plans().find('[data-slot="skeleton"]').exists()).toBe(true);
  last(note("Last."));
  await flushPromises();
  expect(text()).toBe("Last.");
  answer(note("New."));
  await flushPromises();
  expect(text()).toBe("New.");
});

it("shows no error and no placeholder when the content cannot be read", async () => {
  api.content.mockRejectedValue(new Error("No such channel"));
  const { wrapper, button, click } = await mountPlan(FREE);
  const plans = wrapper.get('[data-testid="octavo-plans"]');
  expect(plans.find('[data-slot="skeleton"]').exists()).toBe(false);
  expect(plans.text()).not.toMatch(CURRENCY);
  expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  await click(button("plus"));
  expect(api.checkout).toHaveBeenCalledWith("plus");
});

it("shows the limits of test models apart from the plan, also while Free is closed", async () => {
  const TEST_MODELS = '[data-testid="aldine-account-test-models"]';
  const plain = await mountSettings({ state: "signed-in" });
  await flushPromises();
  expect(plain.find(TEST_MODELS).exists()).toBe(false);

  api.usage.mockResolvedValue({
    status: "ready",
    usage: {
      ...FREE,
      closed: true,
      testModels: [
        {
          id: "next",
          kind: "chat",
          name: "Next",
          usedPercent: 12,
          resetsAt: null,
          once: true,
        },
      ],
    },
  });
  const wrapper = await mountSettings({ state: "signed-in" });
  await flushPromises();
  expect(wrapper.get(TEST_MODELS).text()).toContain("Next");
  expect(wrapper.get(TEST_MODELS).text()).toContain("12% used");
  expect(wrapper.get(TEST_MODELS).text()).toContain("never resets");
  expect(wrapper.get(TEST_MODELS).text()).not.toMatch(CURRENCY);
});
