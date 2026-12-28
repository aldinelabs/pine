import { flushPromises } from "@vue/test-utils";
import { expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import {
  mountSync,
  projectSync,
  syncStatus,
} from "@/components/sync/__tests__/syncTesting";
import { useFileSync } from "../useFileSync";

it("tells how a file syncs from its folders, choices and conflicts", async () => {
  let fileSync!: ReturnType<typeof useFileSync>;
  const choose = vi.fn().mockResolvedValue({ ok: true });
  const { wrapper } = mountSync(
    defineComponent({
      setup() {
        fileSync = useFileSync("p1", true);
        return () => h("div");
      },
    }),
    {
      status: syncStatus({ projects: [projectSync()] }),
      api: {
        choose,
        files: vi.fn().mockResolvedValue({
          skipped: [{ path: "f/node_modules" }, { path: "f/out" }],
          choices: { "f/out": "always", "f/private": "never" },
          conflicts: [{ path: "f/a.md" }],
          elsewhere: [],
        }),
      },
    },
  );
  await flushPromises();
  expect(fileSync.stateOf("f/readme.md")).toBe("synced");
  expect(fileSync.stateOf("f/node_modules/x/y.js")).toBe("notSynced");
  expect(fileSync.stateOf("f/out/app.js")).toBe("synced");
  expect(fileSync.stateOf("f/private/x")).toBe("notSynced");
  expect(fileSync.stateOf("f/a.md")).toBe("conflict");
  await fileSync.choose("f/readme.md", "never");
  expect(choose).toHaveBeenCalledWith({
    projectId: "p1",
    path: "f/readme.md",
    choice: "never",
  });
  expect(fileSync.stateOf("f/readme.md")).toBe("notSynced");
  wrapper.unmount();
});
