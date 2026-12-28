import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { SyncIndicator } from "@/shared/accountSync";
import { useAccountSyncStore } from "@/stores/accountSync";
import SidebarSync from "../SidebarSync.vue";
import { syncStatus } from "./syncTesting";

const slot = { template: "<div><slot /></div>" };

it.each<[SyncIndicator, string]>([
  [{ kind: "conflict", count: 2, projectId: "p1" }, "Files in conflict: 2"],
  [{ kind: "error", message: "folder-missing" }, "Project folder not found"],
  [{ kind: "error", message: "HTTP 500" }, "Sync ran into a problem"],
  [{ kind: "full", usage: { bytes: 1, limit: 1 } }, "Cloud storage is full"],
  [{ kind: "locked" }, "Unlock to sync"],
  [{ kind: "syncing", percent: 40 }, "Syncing40%"],
  [{ kind: "syncing" }, "Syncing"],
])("says what matters most: %j", (indicator, text) => {
  setActivePinia(createPinia());
  const store = useAccountSyncStore();
  store.status = syncStatus({ indicator });
  expect(store.isInSidebar).toBe(true);
  const wrapper = mount(SidebarSync, {
    global: {
      plugins: [createAppI18n("en-US")],
      stubs: {
        SidebarMenu: slot,
        SidebarMenuItem: slot,
        SidebarMenuButton: { template: "<button><slot /></button>" },
      },
    },
  });
  expect(wrapper.text().replace(/\s+/g, " ")).toBe(text);
});

it("stays away while there is nothing to say or no sync service", () => {
  setActivePinia(createPinia());
  const store = useAccountSyncStore();
  store.status = syncStatus();
  expect(store.isInSidebar).toBe(false);
  store.status = syncStatus({
    isAvailable: false,
    indicator: { kind: "locked" },
  });
  expect(store.isInSidebar).toBe(false);
});
