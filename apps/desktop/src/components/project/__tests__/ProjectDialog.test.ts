import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineProject } from "@/shared/projects";
import { useProjectStore } from "@/stores/project";
import { useProjectIndexStore } from "@/stores/projectIndex";
import ProjectDialog from "../ProjectDialog.vue";

const project: PineProject = {
  schemaVersion: 1,
  createdAt: "",
  defaultFolderId: "f1",
  folders: [],
  id: "p1",
  name: "Notes",
  updatedAt: "",
};

async function save(existing: PineProject | null) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const projects = useProjectStore();
  vi.spyOn(projects, "createProject").mockResolvedValue(project);
  vi.spyOn(projects, "updateProject").mockResolvedValue(project);
  const wrapper = mount(ProjectDialog, {
    props: { open: true, project: existing },
    global: {
      plugins: [pinia, createAppI18n("zh-CN")],
      stubs: {
        Dialog: { template: "<div><slot /></div>" },
        DialogContent: { template: "<div><slot /></div>" },
        DialogDescription: true,
        DialogHeader: true,
        DialogTitle: true,
        ProjectDeleteDialog: true,
        ProjectEditor: {
          name: "ProjectEditor",
          emits: ["submit"],
          template: "<div />",
        },
      },
    },
  });
  wrapper.findComponent({ name: "ProjectEditor" }).vm.$emit("submit", {});
  await flushPromises();
  wrapper.unmount();
  return useProjectIndexStore();
}

describe("ProjectDialog", () => {
  it("offers to index a project it has created", async () => {
    expect((await save(null)).offeredProject).toEqual(project);
  });

  it("offers nothing for an edited project", async () => {
    expect((await save(project)).offeredProject).toBeNull();
  });
});
