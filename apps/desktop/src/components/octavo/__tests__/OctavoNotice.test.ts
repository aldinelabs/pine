import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, disposePinia, setActivePinia, type Pinia } from "pinia";
import { afterEach, beforeEach, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import type { AppLocale } from "@/app/i18n";
import { createAppI18n } from "@/app/i18n";
import type { OctavoNotice } from "@/shared/aldineAccount";
import { OCTAVO_NOTICE_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import OctavoNoticeDialog from "../OctavoNoticeDialog.vue";
import OctavoNoticeHint from "../OctavoNoticeHint.vue";

const notice = (fields: Partial<OctavoNotice> = {}): OctavoNotice => ({
  id: "n1",
  type: "banner",
  level: "warning",
  title: { "en-US": "Maintenance", "zh-CN": "维护" },
  text: { "en-US": "Back at 03:00.", "zh-CN": "凌晨 3 点恢复。" },
  ...fields,
});

const active = ref(true);
let wrapper: VueWrapper;
let pinia: Pinia;

/** Both forms at once, as in Pine's window. */
function start(locale: AppLocale = "en-US") {
  pinia = createPinia();
  setActivePinia(pinia);
  wrapper = mount(
    defineComponent(() => () => [
      h(OctavoNoticeHint, { active: active.value }),
      h(OctavoNoticeDialog),
    ]),
    {
      attachTo: document.body,
      global: { plugins: [pinia, createAppI18n(locale)] },
    },
  );
}
async function say(current?: OctavoNotice) {
  useAldineAccountStore().status = {
    state: "signed-in",
    ...(current ? { notice: current } : {}),
  };
  await flushPromises();
}
const find = (selector: string) =>
  document.querySelector<HTMLElement>(selector);
const banner = () => find('[data-slot="octavo-notice-hint"]');
const dialog = () => find('[data-testid="octavo-notice-dialog"]');

beforeEach(() => {
  active.value = true;
  localStorage.removeItem(OCTAVO_NOTICE_PREFERENCE_KEY);
});
afterEach(() => {
  wrapper.unmount();
  disposePinia(pinia);
});

it("shows a banner beside conversations on Octavo's models only", async () => {
  start();
  expect(banner()).toBeNull();
  await say(notice());
  expect(banner()?.textContent).toContain("Maintenance");
  expect(banner()?.textContent).toContain("Back at 03:00.");
  expect(banner()?.dataset.level).toBe("warning");
  expect(dialog()).toBeNull();
  active.value = false;
  await flushPromises();
  expect(banner()).toBeNull();
});

it("goes once Octavo no longer says it", async () => {
  start();
  await say(notice());
  await say();
  expect(banner()).toBeNull();
});

it("stays closed after a restart, until there is another notice", async () => {
  start();
  await say(notice());
  find('[data-testid="octavo-notice-dismiss"]')?.click();
  await flushPromises();
  expect(banner()).toBeNull();
  wrapper.unmount();
  disposePinia(pinia);
  start();
  await say(notice());
  expect(banner()).toBeNull();
  await say(notice({ id: "n2" }));
  expect(banner()).not.toBeNull();
});

it("asks for attention with a dialog, whatever the conversation", async () => {
  active.value = false;
  start("zh-CN");
  await say(notice({ type: "dialog", level: "error" }));
  expect(banner()).toBeNull();
  expect(dialog()?.dataset.level).toBe("error");
  expect(dialog()?.textContent).toContain("维护");
  expect(dialog()?.textContent).toContain("凌晨 3 点恢复。");
  find('[data-testid="octavo-notice-close"]')?.click();
  await flushPromises();
  expect(localStorage.getItem(OCTAVO_NOTICE_PREFERENCE_KEY)).toBe("n1");
});

it("uses the closest language, and Octavo's name without a title", async () => {
  start("zh-TW");
  await say(notice({ type: "dialog", title: undefined }));
  expect(dialog()?.textContent).toContain("Octavo");
  expect(dialog()?.textContent).toContain("凌晨 3 点恢复。");
  await say(notice({ id: "n2", type: "dialog", text: { "en-US": "Hi." } }));
  expect(dialog()?.textContent).toContain("Hi.");
});
