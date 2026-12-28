import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { createAppI18n } from "@/app/i18n";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import type {
  EnvironmentsResult,
  PineSessionMovesApi,
} from "@/shared/sessionMoves";
import { useModelsStore } from "@/stores/models";
import ProjectSessionComposer from "../ProjectSessionComposer.vue";

const toast = vi.hoisted(() => ({
  dismiss: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  loading: vi.fn(() => 1),
  warning: vi.fn(),
}));
vi.mock("vue-sonner", () => ({ toast }));

const thisDevice = {
  id: "a",
  name: "MacBook",
  kind: "desktop" as const,
  isThisDevice: true,
};
const studio = {
  id: "b",
  name: "Studio",
  kind: "desktop" as const,
  isThisDevice: false,
};
const cloud = {
  id: "c",
  name: "cloud-1",
  kind: "cloud" as const,
  isThisDevice: false,
};

let result: EnvironmentsResult;
let api: Record<keyof PineSessionMovesApi, Mock<(...args: never[]) => unknown>>;
let unmount: (() => void) | undefined;

beforeEach(() => {
  result = { environments: [thisDevice, studio, cloud] };
  api = {
    environments: vi.fn(() => Promise.resolve(result)),
    list: vi.fn().mockResolvedValue({}),
    onChanged: vi.fn(() => () => undefined),
    move: vi.fn().mockResolvedValue({ ok: true }),
    cancel: vi.fn().mockResolvedValue({ ok: true }),
    moveBack: vi.fn().mockResolvedValue({ ok: true }),
    syncNow: vi.fn().mockResolvedValue({ ok: true }),
    openMoved: vi.fn().mockResolvedValue({ ok: true }),
    sendDraft: vi.fn().mockResolvedValue({ ok: true, left: [] }),
    takeOpening: vi.fn().mockResolvedValue(null),
  };
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  document.body.replaceChildren();
  vi.clearAllMocks();
});

async function compose(props: Record<string, unknown> = {}) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const catalog = {
    providers: [],
    models: [],
    selection: null,
  };
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getModelCatalog: () => Promise.resolve(catalog),
      sessionMoves: api,
    },
  });
  useModelsStore().catalog = catalog as never;
  const wrapper = mount(ProjectSessionComposer, {
    props: { projectId: "project-1", ...props },
    attachTo: document.body,
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      stubs: {
        Tooltip: { template: "<div><slot /></div>" },
        TooltipContent: true,
        TooltipTrigger: { template: "<span><slot /></span>" },
        SessionSearchOverlay: true,
        ProjectDialog: {
          props: ["open"],
          template: '<div v-if="open" data-test="project-dialog" />',
        },
      },
    },
  });
  unmount = () => wrapper.unmount();
  await flushPromises();
  return wrapper;
}

const trigger = (wrapper: Awaited<ReturnType<typeof compose>>) =>
  wrapper.get('[data-slot="approval-mode-trigger"]');

async function openMenu(wrapper: Awaited<ReturnType<typeof compose>>) {
  await trigger(wrapper).trigger("click");
  await flushPromises();
}

const find = (selector: string) =>
  document.querySelector<HTMLElement>(selector);

async function click(selector: string): Promise<void> {
  const element = find(selector);
  if (!element) throw new Error(`${selector} is not shown.`);
  element.click();
  await flushPromises();
}

async function openMoveList(): Promise<void> {
  find('[data-slot="environment-move"]')!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
  );
  await flushPromises();
}

describe("the composer's menu without other environments", () => {
  it.each([
    ["nobody is signed in", {}],
    ["it is the Assistant", { assistant: true }],
    ["it is the floating composer", { backgroundSend: true }],
  ])("holds only the approval modes when %s", async (reason, props) => {
    if (Object.keys(props).length === 0) result = { environments: [] };
    const wrapper = await compose(props);
    expect(trigger(wrapper).attributes("aria-label")).toBe("Auto Approve");
    expect(
      trigger(wrapper).find('[data-slot="environment-icon"]').exists(),
    ).toBe(false);
    await openMenu(wrapper);
    expect(find('[data-slot="environment-list"]')).toBeNull();
    expect(document.body.textContent).not.toContain("Approval mode");
    expect(document.querySelectorAll('[role="menuitemradio"]')).toHaveLength(
      reason.includes("Assistant") ? 3 : 4,
    );
  });
});

describe("a draft's environment", () => {
  it("shows this device in the button and every device in the menu", async () => {
    result = {
      environments: [thisDevice, { ...studio, problem: "offline" }, cloud],
    };
    const wrapper = await compose();
    expect(trigger(wrapper).attributes("aria-label")).toBe(
      "This device, Auto Approve",
    );
    await openMenu(wrapper);
    expect(find('[data-environment="a"]')!.textContent).toContain("MacBook");
    expect(find('[data-environment="a"]')!.getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(find('[data-environment="b"]')!.textContent).toContain("Offline");
    expect(find('[data-environment="b"]')!.getAttribute("aria-disabled")).toBe(
      "true",
    );
    expect(find('[data-environment="c"]')!.textContent).toContain("Pine Cloud");
    expect(find('[data-slot="environment-move"]')).toBeNull();
  });

  it("goes along with its text, files and approval mode", async () => {
    const attachment = {
      path: "/tmp/a.txt",
      name: "a.txt",
      kind: "file",
      extension: "txt",
      size: 1,
      modifiedAt: "2026-12-01T00:00:00.000Z",
    };
    const wrapper = await compose({
      modelValue: "Hello",
      attachments: [attachment],
      approvalMode: "autonomous",
    });
    await openMenu(wrapper);
    await click('[data-environment="b"]');
    expect(api.sendDraft).toHaveBeenCalledWith({
      deviceId: "b",
      projectId: "project-1",
      text: "Hello",
      approvalMode: "autonomous",
      attachments: [attachment],
    });
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([""]);
    expect(wrapper.emitted("update:attachments")?.at(-1)).toEqual([[]]);
  });

  it("stays here when it could not be sent", async () => {
    api.sendDraft.mockResolvedValue({ ok: false, problem: "offline" });
    const wrapper = await compose({ modelValue: "Hello" });
    await openMenu(wrapper);
    await click('[data-environment="b"]');
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    expect(toast.error).toHaveBeenCalledWith(
      "Couldn’t open on Studio",
      expect.anything(),
    );
  });

  it("names the files that stayed", async () => {
    api.sendDraft.mockResolvedValue({ ok: true, left: ["big.mov"] });
    const wrapper = await compose({ modelValue: "Hello" });
    await openMenu(wrapper);
    await click('[data-environment="b"]');
    expect(toast.warning).toHaveBeenCalledWith(expect.any(String), {
      description: "big.mov",
    });
  });
});

describe("a conversation's environment", () => {
  const session = { sessionId: "session-1" };

  it("moves to the device chosen under Move to…", async () => {
    result = {
      environments: [thisDevice, studio, { ...cloud, problem: "no-workspace" }],
    };
    const wrapper = await compose(session);
    await openMenu(wrapper);
    expect(find('[data-environment="b"]')).toBeNull();
    await openMoveList();
    expect(find('[data-environment="c"]')!.textContent).toContain(
      "This project isn’t on that device",
    );
    expect(find('[data-environment="c"]')!.getAttribute("aria-disabled")).toBe(
      "true",
    );
    await click('[data-environment="b"]');
    expect(api.move).toHaveBeenCalledExactlyOnceWith({
      projectId: "project-1",
      sessionId: "session-1",
      deviceId: "b",
    });
  });

  it("asks before background tasks end", async () => {
    api.move.mockResolvedValueOnce({ ok: false, problem: "background-tasks" });
    const wrapper = await compose(session);
    await openMenu(wrapper);
    await openMoveList();
    await click('[data-environment="b"]');
    const confirm = [...document.querySelectorAll("button")].find((button) =>
      button.textContent?.includes("End and move"),
    );
    confirm!.click();
    await flushPromises();
    expect(api.move).toHaveBeenLastCalledWith(
      expect.objectContaining({ endsTasks: true }),
    );
  });

  it("never asks in YOLO", async () => {
    const wrapper = await compose({ ...session, approvalMode: "YOLO" });
    await openMenu(wrapper);
    await openMoveList();
    await click('[data-environment="b"]');
    expect(api.move).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ endsTasks: true }),
    );
  });

  it("stops a running response in place", async () => {
    result.blocker = "running";
    const wrapper = await compose({ ...session, isRunning: true });
    await openMenu(wrapper);
    expect(find('[data-slot="environment-blocker"]')!.textContent).toContain(
      "Wait for the current response to finish.",
    );
    await click('[data-slot="environment-blocker"]');
    expect(wrapper.emitted("abort")).toHaveLength(1);
    result = { environments: result.environments };
    await wrapper.setProps({ isRunning: false });
    await flushPromises();
    expect(find('[data-slot="environment-move"]')).not.toBeNull();
  });

  it("syncs in place", async () => {
    result.blocker = "not-synced";
    const wrapper = await compose(session);
    await openMenu(wrapper);
    api.syncNow.mockImplementation(() => {
      result = { environments: result.environments };
      return Promise.resolve({ ok: true });
    });
    await click('[data-slot="environment-blocker"]');
    expect(api.syncNow).toHaveBeenCalledWith("project-1");
    expect(find('[data-slot="environment-move"]')).not.toBeNull();
  });

  it("opens the project where it is not in the cloud", async () => {
    result.blocker = "no-sync";
    const wrapper = await compose(session);
    await openMenu(wrapper);
    await click('[data-slot="environment-blocker"]');
    expect(find('[data-test="project-dialog"]')).not.toBeNull();
  });

  it.each([
    ["no-sync", TEMPORARY_WORKSPACE_PROJECT_ID, "No Project can’t move"],
    ["sub-session", "project-1", "sub-session moves with"],
  ] as const)("only explains %s in %s", async (blocker, projectId, text) => {
    result.blocker = blocker;
    const wrapper = await compose({ ...session, projectId });
    await openMenu(wrapper);
    const item = find('[data-slot="environment-blocker"]')!;
    expect(item.textContent).toContain(text);
    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(find('[data-slot="environment-fix"]')).toBeNull();
  });

  it("asks the other devices only once the menu opens", async () => {
    const wrapper = await compose(session);
    expect(api.environments).toHaveBeenCalledExactlyOnceWith({
      projectId: "project-1",
    });
    await openMenu(wrapper);
    expect(api.environments).toHaveBeenLastCalledWith({
      projectId: "project-1",
      sessionId: "session-1",
    });
  });
});
