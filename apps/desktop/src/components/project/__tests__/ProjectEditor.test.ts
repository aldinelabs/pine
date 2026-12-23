import { createPinia } from "pinia";
import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineProject } from "@/shared/projects";
import ProjectEditor from "../ProjectEditor.vue";

const project: PineProject = {
  createdAt: "2026-08-19T12:00:00.000Z",
  defaultFolderId: "cde9a86c-7632-43ac-96d6-c41ddeddce0e",
  folders: [
    {
      access: "read-write",
      id: "cde9a86c-7632-43ac-96d6-c41ddeddce0e",
      isAvailable: true,
      name: "Downloads",
      path: "/Users/kw/Downloads",
    },
  ],
  id: "9ab0b15f-331f-4aa6-8056-cd2be3bf7414",
  name: "Pine",
  schemaVersion: 1,
  updatedAt: "2026-08-19T12:00:00.000Z",
};

function mountEditor(value: PineProject | null = project) {
  return mount(ProjectEditor, {
    props: { project: value },
    global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
  });
}

describe("ProjectEditor", () => {
  it("offers deletion only when editing an existing project", async () => {
    const wrapper = mountEditor();
    await wrapper.get('[data-action="delete-project"]').trigger("click");
    expect(wrapper.emitted("delete")).toHaveLength(1);

    expect(
      mountEditor(null).find('[data-action="delete-project"]').exists(),
    ).toBe(false);
  });

  it("renders the selected default folder without editable controls", async () => {
    const wrapper = mountEditor({
      ...project,
      folders: [{ ...project.folders[0], access: "read-only" }],
    });

    expect(wrapper.findAll('[data-testid="default-folder-row"]')).toHaveLength(
      1,
    );
    expect(wrapper.get('[data-testid="default-folder-row"]').text()).toContain(
      project.folders[0].path,
    );
    expect(
      wrapper
        .get('[data-testid="default-folder-row"]')
        .find('[role="radiogroup"]')
        .exists(),
    ).toBe(false);
    expect(
      wrapper
        .get('[data-testid="default-folder-row"]')
        .find('[role="combobox"]')
        .exists(),
    ).toBe(false);
    expect(wrapper.text()).not.toContain("项目元数据");

    expect(
      wrapper
        .get('[data-testid="default-folder-row"]')
        .find('[data-testid="folder-name-input"]')
        .exists(),
    ).toBe(false);
    await wrapper.get("form").trigger("submit");

    expect(wrapper.emitted("submit")?.[0]).toEqual([
      {
        defaultFolderId: project.defaultFolderId,
        folders: [
          {
            access: "read-write",
            id: project.folders[0].id,
            name: project.folders[0].name,
            path: project.folders[0].path,
          },
        ],
        name: project.name,
        projectColorTheme: "default",
        projectIcon: "inbox",
      },
    ]);
  });

  it("submits the icon chosen next to the project name", async () => {
    const wrapper = mount(ProjectEditor, {
      props: { project: { ...project, projectIcon: "code" } },
      attachTo: document.body,
      global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
    });

    await wrapper.get('[data-slot="project-icon-trigger"]').trigger("click");
    await flushPromises();
    const option = document.body.querySelector<HTMLElement>(
      '[data-slot="project-icon-option"][data-icon-name="rocket"]',
    );
    expect(
      document.body
        .querySelector('[data-icon-name="code"]')
        ?.getAttribute("aria-selected"),
    ).toBe("true");
    option?.click();
    await wrapper.vm.$nextTick();
    await wrapper.get("form").trigger("submit");

    expect(wrapper.emitted("submit")?.[0]?.[0]).toMatchObject({
      projectIcon: "rocket",
    });
    wrapper.unmount();
  });

  it("submits the accent colour chosen from the swatches", async () => {
    const wrapper = mountEditor({ ...project, projectColorTheme: "blue" });
    const swatches = wrapper.findAll(
      '[data-slot="project-color-theme-option"]',
    );
    expect(swatches.map((swatch) => swatch.attributes("data-value"))).toEqual([
      "default",
      "neutral",
      "olive",
      "red",
      "rose",
      "orange",
      "green",
      "blue",
      "yellow",
      "violet",
    ]);
    const blue = wrapper.get('[data-value="blue"]');
    expect(blue.attributes("aria-checked")).toBe("true");
    expect(blue.attributes("aria-label")).toBe("蓝色");
    expect(blue.attributes("tabindex")).toBe("0");

    const rose = wrapper.get('[data-value="rose"]');
    await rose.trigger("click");
    expect(rose.attributes("aria-checked")).toBe("true");
    // Arrow keys move the choice, as in any radio group.
    await rose.trigger("keydown", { key: "ArrowRight" });
    await wrapper.get("form").trigger("submit");
    expect(wrapper.emitted("submit")?.[0]?.[0]).toMatchObject({
      projectColorTheme: "orange",
    });
  });

  it("removes an additional context folder without removing the default", async () => {
    const contextFolder = {
      access: "read-only" as const,
      id: "1030d3de-4c20-4e23-aaca-0e5d70bd21e4",
      isAvailable: true,
      name: "Notes",
      path: "/Users/kw/Notes",
    };
    const wrapper = mountEditor({
      ...project,
      folders: [...project.folders, contextFolder],
    });
    const removeButton = wrapper.get('[aria-label="移除文件夹"]');

    expect(wrapper.find('[data-testid="default-folder-row"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="context-folder-row"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="context-folder-table"]').exists()).toBe(
      true,
    );
    await removeButton.trigger("click");

    expect(wrapper.find('[data-testid="context-folder-row"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-testid="default-folder-row"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="context-folder-table"]').exists()).toBe(
      false,
    );
  });

  function stubPicker(...results: { path: string; name: string }[][]) {
    const pickProjectFolders = vi.fn();
    results.forEach((folders, index) =>
      pickProjectFolders.mockResolvedValueOnce({
        folders: folders.map((folder, folderIndex) => ({
          access: "read-write",
          id: `00000000-0000-4000-8000-00000000000${index}${folderIndex}`,
          ...folder,
        })),
      }),
    );
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { pickProjectFolders },
    });
  }

  async function submittedFolders(
    wrapper: ReturnType<typeof mountEditor>,
  ): Promise<{ defaultPath: string | undefined; paths: string[] }> {
    await wrapper.get("form").trigger("submit");
    const input = wrapper.emitted("submit")?.[0]?.[0] as {
      defaultFolderId: string;
      folders: { id: string; path: string }[];
    };
    return {
      defaultPath: input.folders.find(
        (folder) => folder.id === input.defaultFolderId,
      )?.path,
      paths: input.folders.map((folder) => folder.path),
    };
  }

  it("drops the old default folder when the new default is inside it", async () => {
    stubPicker([{ name: "B", path: "/Users/kw/Downloads/B" }]);
    const wrapper = mountEditor();

    await wrapper.get('[data-testid="change-default-folder"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-testid="context-folder-row"]').exists()).toBe(
      false,
    );
    expect(await submittedFolders(wrapper)).toEqual({
      defaultPath: "/Users/kw/Downloads/B",
      paths: ["/Users/kw/Downloads/B"],
    });
  });

  it("drops folders inside a new default that contains them", async () => {
    stubPicker([{ name: "kw", path: "/Users/kw" }]);
    const wrapper = mountEditor({
      ...project,
      folders: [
        ...project.folders,
        {
          access: "read-only",
          id: "6f0e4f61-0b39-4c34-9d2f-3b8f4f0a3a11",
          isAvailable: true,
          name: "Elsewhere",
          path: "/Volumes/Data",
        },
      ],
    });

    await wrapper.get('[data-testid="change-default-folder"]').trigger("click");
    await flushPromises();

    expect(await submittedFolders(wrapper)).toEqual({
      defaultPath: "/Users/kw",
      paths: ["/Volumes/Data", "/Users/kw"],
    });
  });

  it("skips context folders that repeat or nest inside project folders", async () => {
    stubPicker([
      { name: "Downloads", path: "/Users/kw/Downloads" },
      { name: "Sub", path: "/Users/kw/Downloads/Sub" },
      { name: "kw", path: "/Users/kw" },
      { name: "Docs", path: "/Users/kw-docs" },
    ]);
    const wrapper = mountEditor();

    await wrapper.get('[data-testid="add-context-folders"]').trigger("click");
    await flushPromises();

    expect(await submittedFolders(wrapper)).toEqual({
      defaultPath: "/Users/kw/Downloads",
      paths: ["/Users/kw/Downloads", "/Users/kw-docs"],
    });
  });

  it("uses separate native picker modes for default and context folders", async () => {
    const pickProjectFolders = vi
      .fn()
      .mockResolvedValueOnce({ folders: [] })
      .mockResolvedValueOnce({ folders: [] });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { pickProjectFolders },
    });
    const createWrapper = mountEditor(null);

    await createWrapper
      .get('[data-testid="choose-default-folder"]')
      .trigger("click");
    expect(pickProjectFolders).toHaveBeenNthCalledWith(1, { mode: "default" });

    await createWrapper
      .get('[data-testid="add-context-folders"]')
      .trigger("click");
    expect(pickProjectFolders).toHaveBeenNthCalledWith(2, { mode: "context" });
  });
});
