import { CoinsIcon } from "@lucide/vue";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type {
  AldineAccountStatus,
  OctavoPlanUsage,
} from "@/shared/aldineAccount";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { accountFlagValues } from "@/shared/accountFlags";
import SidebarAccount from "../SidebarAccount.vue";

const client = vi.hoisted(() => ({ isDesktop: true }));
vi.mock("@/lib/clientRuntime", async (original) => ({
  ...(await original<object>()),
  isDesktopClient: () => client.isDesktop,
}));

const usage = vi.fn();
const signIn = vi.fn();
const mounted: { unmount: () => void }[] = [];
const ROW = '[data-testid="sidebar-account"]';
const dialog = () => document.querySelector('[role="alertdialog"]');

async function mountAccount(
  status: AldineAccountStatus,
  change: Partial<OctavoPlanUsage> = {},
  deviceLinks?: object,
  hasCloudFeatures = deviceLinks !== undefined,
) {
  usage.mockResolvedValue({
    status: "ready",
    usage: {
      plan: "plus",
      windows: [{ id: "week", usedPercent: 42, resetsAt: null }],
      subscription: null,
      ...change,
    },
  });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      deviceLinks,
      accountFlags: {
        get: () =>
          Promise.resolve(accountFlagValues({ cloud: hasCloudFeatures })),
        onChanged: () => () => undefined,
      },
      aldineAccount: {
        status: () => Promise.resolve(status),
        usage,
        signIn,
        onChanged: () => () => undefined,
      },
    },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  await useAldineAccountStore().connect();
  const slot = { template: "<div><slot /></div>" };
  const wrapper = mount(SidebarAccount, {
    attachTo: document.body,
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      stubs: {
        // The sidebar around it provides for tooltips.
        SidebarMenu: TooltipProvider,
        SidebarMenuItem: slot,
        SidebarMenuButton: { template: "<button><slot /></button>" },
      },
    },
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  client.isDesktop = true;
  usage.mockClear();
  signIn.mockReset().mockResolvedValue({ ok: false, problem: "cancelled" });
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  Reflect.deleteProperty(window, "pine");
});

it("shows who is signed in, the plan and its use, and opens the settings", async () => {
  const wrapper = await mountAccount({
    state: "signed-in",
    name: "Ada",
    email: "ada@example.test",
    picture: "https://account.example/avatars/1",
  });
  expect(wrapper.get("img").attributes("src")).toBe(
    "https://account.example/avatars/1",
  );
  const row = wrapper.get(ROW);
  expect(row.text()).toContain("Ada");
  expect(row.text()).toContain("Plus");
  expect(row.text()).not.toContain("Octavo");
  expect(row.text()).toContain("42% used");
  expect(row.find('[data-slot="usage-ring"]').exists()).toBe(true);
  await row.trigger("click");
  expect(wrapper.emitted("openOctavo")).toHaveLength(1);
  expect(dialog()).toBeNull();
});

it("offers the settings and the account's devices where it can open them", async () => {
  const wrapper = await mountAccount(
    { state: "signed-in", name: "Ada" },
    {},
    { devices: () => Promise.resolve({ status: "ready", devices: [] }) },
  );
  const pick = async (item: string) => {
    wrapper
      .get(ROW)
      .element.dispatchEvent(
        new MouseEvent("click", { bubbles: true, button: 0 }),
      );
    await flushPromises();
    document.querySelector<HTMLElement>(`[data-testid="${item}"]`)?.click();
    await flushPromises();
  };
  await pick("sidebar-account-usage");
  expect(wrapper.emitted("openOctavo")).toHaveLength(1);
  await pick("sidebar-account-devices");
  expect(
    document.querySelector('[data-testid="account-devices"]'),
  ).not.toBeNull();
});

it("opens the settings at once without the cloud features", async () => {
  const wrapper = await mountAccount(
    { state: "signed-in", name: "Ada" },
    {},
    { devices: vi.fn() },
    false,
  );
  await wrapper.get(ROW).trigger("click");
  expect(wrapper.emitted("openOctavo")).toHaveLength(1);
  expect(
    document.querySelector('[data-testid="sidebar-account-devices"]'),
  ).toBeNull();
});

it("shows the use and its reset on hover, until clicked", async () => {
  const now = Date.now();
  const day = 24 * 3_600_000;
  const wrapper = await mountAccount(
    { state: "signed-in", name: "Ada" },
    {
      credits: 1_300,
      windows: [
        {
          id: "week",
          usedPercent: 42,
          startsAt: new Date(now - 3.5 * day).toISOString(),
          resetsAt: new Date(now + 3.5 * day).toISOString(),
        },
      ],
    },
  );
  const card = () =>
    document.querySelector('[data-testid="octavo-usage-card"]');
  expect(card()).toBeNull();
  await wrapper.get(ROW).trigger("pointermove", { pointerType: "mouse" });
  await vi.waitFor(() => expect(card()).not.toBeNull());
  const text = card()?.textContent ?? "";
  for (const part of [
    "42%",
    "Projected by now",
    "50%",
    "Next reset",
    "in 3 days",
    "Credits left: 1,300",
  ])
    expect(text).toContain(part);
  expect(
    card()?.querySelector('[data-slot="octavo-usage-projected"]'),
  ).not.toBeNull();
  // The days of the week.
  expect(
    card()?.querySelectorAll('[data-slot="octavo-usage-dot"]'),
  ).toHaveLength(6);
  await wrapper.get(ROW).trigger("click");
  await vi.waitFor(() => expect(card()).toBeNull());
});

it("names a plan that is not listed only as Octavo", async () => {
  const wrapper = await mountAccount(
    { state: "signed-in", name: "Ada" },
    { plan: "newer" },
  );
  expect(wrapper.get('[data-testid="sidebar-account-octavo"]').text()).toMatch(
    /^Octavo/,
  );
});

it("shows the credits left in place of a used up plan", async () => {
  const windows = [{ id: "week", usedPercent: 100, resetsAt: null }];
  const status = { state: "signed-in", name: "Ada" } as const;
  const paid = await mountAccount(status, { windows, credits: 1_300 });
  const octavo = paid.get('[data-testid="sidebar-account-octavo"]');
  expect(octavo.findComponent(CoinsIcon).exists()).toBe(true);
  expect(octavo.text()).toContain("1,300");
  expect(octavo.text()).toContain("Using credits");
  expect(octavo.text()).not.toContain("Plus");
  expect(octavo.find('[data-slot="usage-ring"]').exists()).toBe(false);
  expect(octavo.classes()).toContain("text-warning");
});

it.each([undefined, 0])(
  "keeps the plan of a used up allowance with %s credits",
  async (credits) => {
    const wrapper = await mountAccount(
      { state: "signed-in", name: "Ada" },
      {
        windows: [{ id: "week", usedPercent: 100, resetsAt: null }],
        ...(credits === undefined ? {} : { credits }),
      },
    );
    const octavo = wrapper.get('[data-testid="sidebar-account-octavo"]');
    expect(octavo.text()).toContain("Plus");
    expect(octavo.text()).toContain("100% used");
    expect(octavo.find('[data-slot="usage-ring"]').exists()).toBe(true);
    expect(octavo.findComponent(CoinsIcon).exists()).toBe(false);
    expect(octavo.classes()).toContain("text-destructive");
  },
);

it("asks before it goes to the browser to sign in", async () => {
  const wrapper = await mountAccount({ state: "signed-out" });
  expect(wrapper.get(ROW).text()).toMatch(/^Not signed in\s*BYOK$/);
  expect(usage).not.toHaveBeenCalled();
  await wrapper.get(ROW).trigger("click");
  await flushPromises();
  expect(dialog()?.textContent).toContain("Sign in to Aldine Account?");
  expect(signIn).not.toHaveBeenCalled();
  dialog()
    ?.querySelector<HTMLElement>('[data-testid="sidebar-account-confirm"]')
    ?.click();
  await flushPromises();
  expect(signIn).toHaveBeenCalledOnce();
  expect(wrapper.emitted("openOctavo")).toBeUndefined();
});

it("sends a browser to the computer that runs Pine", async () => {
  client.isDesktop = false;
  const wrapper = await mountAccount({ state: "signed-out" });
  await wrapper.get(ROW).trigger("click");
  await flushPromises();
  expect(dialog()?.textContent).toContain(
    "Sign in on the computer that runs Pine.",
  );
  expect(
    document.querySelector('[data-testid="sidebar-account-confirm"]'),
  ).toBeNull();
});

it.each([
  [74, undefined, "text-muted-foreground"],
  [75, undefined, "text-warning"],
  [90, undefined, "text-destructive"],
  [96, 300, "text-warning"],
])("colours the plan and ring at %i%% used", async (used, credits, tone) => {
  const wrapper = await mountAccount(
    { state: "signed-in", name: "Ada" },
    {
      windows: [{ id: "week", usedPercent: used, resetsAt: null }],
      ...(credits ? { credits } : {}),
    },
  );
  const octavo = wrapper.get('[data-testid="sidebar-account-octavo"]');
  expect(octavo.classes()).toContain(tone);
  expect(octavo.text()).toContain("Plus");
  expect(octavo.find('[data-slot="usage-ring"]').exists()).toBe(true);
});
