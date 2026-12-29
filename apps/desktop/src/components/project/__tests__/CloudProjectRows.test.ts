import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { SidebarProvider } from "@/components/ui/sidebar";
import {
  mountSync,
  projectSync,
  syncStatus,
} from "@/components/sync/__tests__/syncTesting";
import CloudProjectRows from "../CloudProjectRows.vue";

const createSessionTab = vi.hoisted(() => vi.fn());
vi.mock("@/composables/useContentTabNavigation", () => ({
  useContentTabNavigation: () => ({ createSessionTab }),
}));

const Rows = defineComponent({
  render: () => h(SidebarProvider, () => h(CloudProjectRows)),
});
const workspace = (id: string, name: string) => ({
  id,
  name,
  folders: 1,
  bytes: 1,
  updatedAt: 1,
});
const api = () => ({
  addWorkspace: vi.fn().mockResolvedValue({ ok: true, projectId: "p2" }),
  cloudWorkspaces: vi.fn().mockResolvedValue({
    ok: true,
    workspaces: [workspace("w1", "Here"), workspace("w2", "Notes")],
  }),
});

afterEach(() => {
  createSessionTab.mockClear();
  document.body.innerHTML = "";
});

describe("projects the machine in the cloud has not downloaded", () => {
  it("lists them, and opens one with a click", async () => {
    const { accountSync, wrapper } = mountSync(Rows, {
      api: api(),
      status: syncStatus({ isCloud: true, projects: [projectSync()] }),
    });
    window.pine.listProjects = vi.fn().mockResolvedValue({ projects: [] });
    await flushPromises();
    const rows = wrapper.findAll('[data-testid="cloud-project"]');
    expect(rows.map((row) => row.text())).toEqual(["Notes"]);
    await rows[0].trigger("click");
    await flushPromises();
    expect(accountSync.addWorkspace).toHaveBeenCalledWith({
      workspaceId: "w2",
    });
    expect(createSessionTab).toHaveBeenCalledWith({ projectId: "p2" });
    wrapper.unmount();
  });

  it("shows and asks for nothing on any other device", async () => {
    const { accountSync, wrapper } = mountSync(Rows, { api: api() });
    await flushPromises();
    expect(accountSync.cloudWorkspaces).not.toHaveBeenCalled();
    expect(wrapper.find('[data-testid="cloud-project"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
