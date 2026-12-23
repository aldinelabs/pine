import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, disposePinia, setActivePinia, type Pinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { AldineAccountStatus } from "@/shared/aldineAccount";
import { OCTAVO_KEY_NOTICE_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";
import OctavoKeyNoticeDialog from "../OctavoKeyNoticeDialog.vue";

const client = vi.hoisted(() => ({ isDesktop: true }));
vi.mock("@/lib/clientRuntime", async (original) => ({
  ...(await original<object>()),
  isDesktopClient: () => client.isDesktop,
}));

const signIn = vi.fn();
let mounted: { wrapper: VueWrapper; pinia: Pinia } | undefined;
const dialog = () =>
  document.querySelector<HTMLElement>('[data-testid="octavo-key-notice"]');
const button = (text: string) =>
  [...(dialog()?.querySelectorAll("button") ?? [])].find(
    (candidate) => candidate.textContent.trim() === text,
  );

function close(): void {
  mounted?.wrapper.unmount();
  if (mounted) disposePinia(mounted.pinia);
  mounted = undefined;
}

/** Pine's window as it is after a start. */
async function start(state: AldineAccountStatus["state"], hasKey = true) {
  close();
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(OctavoKeyNoticeDialog, {
    attachTo: document.body,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  mounted = { wrapper, pinia };
  // Neither is known yet when the window opens.
  expect(dialog()).toBeNull();
  useModelsStore().catalog = {
    providers: [],
    models: [],
    ...(hasKey ? { hasRetiredOctavoKey: true } : {}),
  };
  useAldineAccountStore().status = { state };
  await flushPromises();
}

beforeEach(() => {
  client.isDesktop = true;
  localStorage.removeItem(OCTAVO_KEY_NOTICE_PREFERENCE_KEY);
  signIn.mockReset().mockResolvedValue({ ok: true });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { aldineAccount: { signIn } },
  });
});
afterEach(close);

it("tells someone with a saved key to move, once", async () => {
  await start("signed-out");
  expect(dialog()?.textContent).toContain(
    "Octavo now works with an Aldine Account",
  );
  button("Not now")?.click();
  await flushPromises();
  expect(dialog()).toBeNull();
  expect(signIn).not.toHaveBeenCalled();

  await start("signed-out");
  expect(dialog()).toBeNull();
});

it("signs in from the dialog and does not come back when that fails", async () => {
  signIn.mockResolvedValue({ ok: false, problem: "timeout" });
  await start("signed-out");
  button("Sign in")?.click();
  await flushPromises();
  expect(signIn).toHaveBeenCalledOnce();
  expect(dialog()).toBeNull();
  await start("signed-out");
  expect(dialog()).toBeNull();
});

it("says nothing to someone who has no key", async () => {
  await start("signed-out", false);
  expect(dialog()).toBeNull();
  expect(localStorage.getItem(OCTAVO_KEY_NOTICE_PREFERENCE_KEY)).toBeNull();
});

it("says nothing to someone already signed in, also after signing out", async () => {
  await start("signed-in");
  expect(dialog()).toBeNull();
  await start("signed-out");
  expect(dialog()).toBeNull();
});

it.each(["unavailable", "signing-in"] as const)(
  "stays away while the account is %s",
  async (state) => {
    await start(state);
    expect(dialog()).toBeNull();
  },
);

it("leaves it to Pine's own computer", async () => {
  client.isDesktop = false;
  await start("signed-out");
  expect(dialog()).toBeNull();
});
