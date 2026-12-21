import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type {
  AldineAccountStatus,
  OctavoPlanUsage,
} from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";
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
        SidebarMenu: slot,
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
  });
  const row = wrapper.get(ROW);
  expect(row.text()).toContain("Ada");
  expect(row.text()).toContain("Octavo Plus");
  expect(row.text()).toContain("42%");
  expect(row.get('[role="progressbar"]').attributes("aria-valuenow")).toBe(
    "42",
  );
  await row.trigger("click");
  expect(wrapper.emitted("openOctavo")).toHaveLength(1);
  expect(dialog()).toBeNull();
});

it("does not call an allowance used up that credits go on from", async () => {
  const windows = [{ id: "week", usedPercent: 100, resetsAt: null }];
  const status = { state: "signed-in", name: "Ada" } as const;
  const out = await mountAccount(status, { windows });
  expect(out.find(".text-destructive").text()).toBe("100%");
  const paid = await mountAccount(status, { windows, credits: 5 });
  expect(paid.text()).toContain("Using credits");
  expect(paid.find(".text-destructive").exists()).toBe(false);
  expect(paid.find('[role="progressbar"]').exists()).toBe(false);
});

it("asks before it goes to the browser to sign in", async () => {
  const wrapper = await mountAccount({ state: "signed-out" });
  expect(wrapper.get(ROW).text()).toBe("Not signed in");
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
