import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { useUpdaterStore } from "@/stores/updater";
import PineUpdatedDialog from "../PineUpdatedDialog.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

it("shows what the update brought until it is closed", async () => {
  setActivePinia(createPinia());
  const dismissUpdateNotes = vi.fn().mockResolvedValue(undefined);
  window.pine = { dismissUpdateNotes } as unknown as typeof window.pine;
  const updater = useUpdaterStore();
  const wrapper = mount(PineUpdatedDialog, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en-US")],
      stubs: {
        MarkdownContent: {
          props: ["source"],
          template: "<div>{{ source }}</div>",
        },
      },
    },
  });
  const dialog = () => document.querySelector('[data-testid="pine-updated"]');
  await flushPromises();
  expect(dialog()).toBeNull();

  updater.state = {
    automatic: true,
    phase: "idle",
    updatedNotes: { changelog: "- Quiet updates", version: "0.43.0" },
  };
  await flushPromises();
  expect(dialog()?.textContent).toContain("Pine is now version 0.43.0");
  expect(dialog()?.textContent).toContain("- Quiet updates");
  document
    .querySelector<HTMLElement>('[data-testid="pine-updated-close"]')!
    .click();
  expect(dismissUpdateNotes).toHaveBeenCalledOnce();
  // The main process answers, for every window.
  updater.state = { automatic: true, phase: "idle" };
  await flushPromises();
  expect(dialog()).toBeNull();
  wrapper.unmount();
});
