import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { createAppI18n } from "@/app/i18n";
import type { UpdatePhase } from "@/shared/updates";
import { useUpdaterStore } from "@/stores/updater";
import SidebarUpdate from "../SidebarUpdate.vue";

const slot = { template: "<div><slot /></div>" };

describe("sidebar update line", () => {
  beforeEach(() => setActivePinia(createPinia()));

  function render() {
    return mount(SidebarUpdate, {
      global: {
        plugins: [createAppI18n("en-US")],
        stubs: {
          SidebarMenu: slot,
          SidebarMenuItem: slot,
          SidebarMenuButton: { template: "<button><slot /></button>" },
        },
      },
    });
  }

  it.each<[UpdatePhase, number, string]>([
    ["available", 0, "New Pine version available"],
    ["downloading", 21.6, "Downloading update22%"],
    ["downloading", 100, "Preparing update"],
    ["ready", 100, "Update ready to install"],
  ])("says where the update is: %s at %d", async (phase, percent, text) => {
    useUpdaterStore().state = {
      automatic: true,
      phase,
      progress: { percent, totalBytes: 100, transferredBytes: percent },
    };
    const wrapper = render();
    await nextTick();
    expect(wrapper.text().replace(/\s+/g, " ")).toBe(text);
    expect(wrapper.find('[data-slot="usage-ring"]').exists()).toBe(
      phase === "downloading" && percent < 100,
    );
  });

  it("opens the update", async () => {
    const wrapper = render();
    await wrapper.get('[data-testid="sidebar-update"]').trigger("click");
    expect(wrapper.emitted("open")).toHaveLength(1);
  });
});
