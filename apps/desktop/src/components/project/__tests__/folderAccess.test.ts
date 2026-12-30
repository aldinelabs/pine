import { createPinia } from "pinia";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import type { FolderGrant } from "@/shared/folderAccess";
import ComposerFolderGrants from "../ComposerFolderGrants.vue";
import ProjectApprovalCard from "../ProjectApprovalCard.vue";

const logos: FolderGrant = { path: "/code/logos", access: "read-write" };
const fonts: FolderGrant = { path: "/code/fonts", access: "read-only" };

function card(canAddToProject = true) {
  return mount(ProjectApprovalCard, {
    props: {
      isActive: true,
      approval: {
        requestId: "approval-1",
        toolCallId: "tool-1",
        toolName: "request_folder_access",
        trigger: "pre-execution",
        description: "The logos live there.",
        folderAccess: { folders: [logos, fonts], canAddToProject },
      },
    },
    global: { plugins: [createPinia(), createAppI18n("en-US")] },
  });
}
const approve = '[data-slot="approval-approve"]';
const add = '[data-slot="approval-add-to-project"]';

describe("the card that asks for folders", () => {
  it("shows the reason and every whole path, and opens them all", async () => {
    const wrapper = card();
    for (const text of [
      "outside the project",
      "The logos live there.",
      logos.path,
      fonts.path,
    ])
      expect(wrapper.text()).toContain(text);
    // Only what was asked for with writing can be lowered.
    expect(wrapper.findAllComponents(Select)).toHaveLength(1);
    await wrapper.get(approve).trigger("click");
    expect(wrapper.emitted("respond")).toEqual([
      ["approve", undefined, { folders: [logos, fonts] }],
    ]);
    wrapper.unmount();
  });

  it("answers with what was left out and lowered", async () => {
    const wrapper = card();
    wrapper.findAllComponents(Checkbox)[1].vm.$emit("update:modelValue", false);
    await wrapper.vm.$nextTick();
    wrapper.getComponent(Select).vm.$emit("update:modelValue", "read-only");
    await wrapper.vm.$nextTick();
    await wrapper.get(add).trigger("click");
    expect(wrapper.emitted("respond")).toEqual([
      [
        "approve",
        undefined,
        {
          folders: [{ path: logos.path, access: "read-only" }],
          addToProject: true,
        },
      ],
    ]);
    wrapper.unmount();
  });

  it("cannot agree to nothing, by button or by key", async () => {
    const wrapper = card();
    for (const checkbox of wrapper.findAllComponents(Checkbox)) {
      checkbox.vm.$emit("update:modelValue", false);
      await wrapper.vm.$nextTick();
    }
    expect(wrapper.get(approve).attributes("disabled")).toBeDefined();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(wrapper.emitted("respond")).toBeUndefined();
    wrapper.unmount();
  });

  it("offers no project in a conversation without one", () => {
    const wrapper = card(false);
    expect(wrapper.find(add).exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("the folders beside the composer", () => {
  it("are taken back with one click", async () => {
    const wrapper = mount(ComposerFolderGrants, {
      props: { folders: [logos, fonts] },
      global: { plugins: [createAppI18n("en-US")] },
    });
    expect(wrapper.findAll("li").map((item) => item.text())).toEqual([
      "logosRead and write",
      "fontsRead only",
    ]);
    await wrapper
      .get('[aria-label="Take back access to /code/fonts"]')
      .trigger("click");
    expect(wrapper.emitted("revoke")).toEqual([[fonts.path]]);
  });
});
