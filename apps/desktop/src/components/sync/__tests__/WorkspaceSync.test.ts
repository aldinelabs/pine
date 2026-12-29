import { flushPromises } from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import { Switch } from "@/components/ui/switch";
import SyncConflicts from "../SyncConflicts.vue";
import SyncProblem from "../SyncProblem.vue";
import SyncProgress from "../SyncProgress.vue";
import WorkspaceSyncManage from "../WorkspaceSyncManage.vue";
import WorkspaceSyncSetup from "../WorkspaceSyncSetup.vue";
import { inBody, mountSync, projectSync, syncStatus } from "./syncTesting";

afterEach(() => {
  document.body.innerHTML = "";
});

const secret = {
  path: "f1/.env",
  reason: "secret" as const,
  isDirectory: false,
  files: 1,
  bytes: 2_000,
};
const summary = {
  files: 3,
  bytes: 1_000,
  skipped: [
    secret,
    {
      path: "f1/link",
      reason: "unsupported",
      isDirectory: false,
      files: 1,
      bytes: 0,
    },
  ],
};

it("shows what is uploaded and starts with the person's choices", async () => {
  const start = vi.fn().mockResolvedValue({ ok: true });
  const { wrapper } = mountSync(WorkspaceSyncSetup, {
    props: { projectId: "p1" },
    api: { start, preview: vi.fn().mockResolvedValue({ ok: true, summary }) },
  });
  await flushPromises();
  const upload = () => wrapper.get('[data-testid="sync-summary"] dd').text();
  expect(upload()).toContain("Files: 3");
  // What cannot be synced has no switch.
  expect(wrapper.findAllComponents(Switch)).toHaveLength(1);
  wrapper.getComponent(Switch).vm.$emit("update:modelValue", true);
  await flushPromises();
  expect(upload()).toContain("Files: 4");
  await wrapper.get('[data-testid="sync-start"]').trigger("click");
  expect(start).toHaveBeenCalledWith({
    projectId: "p1",
    choices: { "f1/.env": "always" },
  });
  wrapper.unmount();
});

it("does not start what the cloud has no room for", async () => {
  const { wrapper } = mountSync(WorkspaceSyncSetup, {
    props: { projectId: "p1" },
    status: syncStatus({ usage: { bytes: 900, limit: 1_000 } }),
    api: { preview: vi.fn().mockResolvedValue({ ok: true, summary }) },
  });
  await flushPromises();
  expect(wrapper.find('[role="alert"]').exists()).toBe(true);
  expect(
    wrapper.get('[data-testid="sync-start"]').attributes("disabled"),
  ).toBeDefined();
  wrapper.unmount();
});

it("offers another try when the files could not be counted", async () => {
  const preview = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, problem: "offline" })
    .mockResolvedValueOnce({ ok: true, summary });
  const { wrapper } = mountSync(WorkspaceSyncSetup, {
    props: { projectId: "p1" },
    api: { preview },
  });
  await flushPromises();
  await wrapper.get('[data-testid="sync-preview-again"]').trigger("click");
  await flushPromises();
  expect(wrapper.find('[data-testid="sync-summary"]').exists()).toBe(true);
  wrapper.unmount();
});

it("stops, keeping or deleting the cloud copy", async () => {
  const stop = vi.fn().mockResolvedValue({ ok: true });
  const { wrapper } = mountSync(WorkspaceSyncManage, {
    props: { name: "Site", status: projectSync() },
    api: { stop },
  });
  await flushPromises();
  await wrapper.get('[data-testid="sync-stop"]').trigger("click");
  await flushPromises();
  expect(stop).not.toHaveBeenCalled();
  inBody("sync-stop-keep")?.click();
  await flushPromises();
  expect(stop).toHaveBeenCalledWith({ projectId: "p1", deleteCloud: false });
  expect(wrapper.emitted("done")).toHaveLength(1);
  wrapper.unmount();
});

it("says which device changes the key", () => {
  for (const [message, words] of [
    ["new-key-here", "Changing to the new key"],
    ["new-key-elsewhere", "Another device is changing the key"],
  ]) {
    const { wrapper } = mountSync(SyncProgress, {
      props: { status: projectSync({ phase: "waiting", message }) },
    });
    expect(wrapper.text()).toContain(words);
    wrapper.unmount();
  }
});

it("maps keeping and deleting a file onto the right side", async () => {
  const resolve = vi.fn().mockResolvedValue({ ok: true });
  const mergeWithAgent = vi.fn().mockResolvedValue({ ok: true });
  const { wrapper } = mountSync(SyncConflicts, {
    props: {
      projectId: "p1",
      conflicts: [
        {
          id: "c1",
          path: "f1/a.md",
          kind: "both-changed",
          copyPath: "f1/a (2).md",
          createdAt: 1,
        },
        { id: "c2", path: "f1/b.md", kind: "deleted-here", createdAt: 1 },
      ],
    },
    api: { mergeWithAgent, resolve },
  });
  const [changed, deleted] = wrapper.findAll('[data-testid="sync-conflict"]');
  const keepFile = deleted
    .findAll("button")
    .find((button) => button.text() === "Keep the file")!;
  await keepFile.trigger("click");
  await flushPromises();
  expect(resolve).toHaveBeenCalledWith({
    projectId: "p1",
    conflictId: "c2",
    keep: "other",
  });
  expect(deleted.find('[data-testid="sync-conflict-merge"]').exists()).toBe(
    false,
  );
  await changed.get('[data-testid="sync-conflict-merge"]').trigger("click");
  await flushPromises();
  expect(mergeWithAgent).toHaveBeenCalledWith({
    projectId: "p1",
    conflictId: "c1",
    approvalMode: "auto-approve",
    locale: "en-US",
  });
  expect(changed.text()).toContain("merging this file");
  wrapper.unmount();
});

it("asks before many files are deleted", async () => {
  const confirmDeletions = vi.fn().mockResolvedValue({ ok: true });
  const { wrapper } = mountSync(SyncProblem, {
    props: { projectId: "p1", message: "many-deletions" },
    api: { confirmDeletions },
  });
  await wrapper.get('[data-testid="sync-restore-files"]').trigger("click");
  expect(confirmDeletions).toHaveBeenCalledWith({
    projectId: "p1",
    allow: false,
  });
  wrapper.unmount();
});
