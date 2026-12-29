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
import { useAccountSyncStore } from "@/stores/accountSync";
import { useModelsStore } from "@/stores/models";
import {
  accountFlagValues,
  type AccountFlagValues,
} from "@/shared/accountFlags";
import ProjectSessionComposer from "../ProjectSessionComposer.vue";

const toast = vi.hoisted(() => ({
  dismiss: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  loading: vi.fn(() => 1),
  warning: vi.fn(),
}));
vi.mock("vue-sonner", () => ({ toast }));

const frame = vi.hoisted(
  (): {
    isFrame: boolean;
    settings: { value?: unknown };
    tellWindow: Mock;
  } => ({ isFrame: false, settings: {}, tellWindow: vi.fn() }),
);
vi.mock("@/lib/conversationFrame", async () => {
  const { shallowRef } = await import("vue");
  frame.settings = shallowRef();
  return {
    frameSettings: frame.settings,
    isConversationFrame: () => frame.isFrame,
    tellWindow: frame.tellWindow,
  };
});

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
let hasCloudFeatures: boolean;
let turnCloudFeatures: (isOn: boolean) => void;
const unlockCloud = vi.fn();

beforeEach(() => {
  hasCloudFeatures = true;
  result = { environments: [thisDevice, studio, cloud] };
  api = {
    environments: vi.fn(() => Promise.resolve(result)),
    list: vi.fn().mockResolvedValue({ moves: {}, syncsConversations: false }),
    onChanged: vi.fn(() => () => undefined),
    move: vi.fn().mockResolvedValue({ ok: true }),
    cancel: vi.fn().mockResolvedValue({ ok: true }),
    continueHere: vi.fn().mockResolvedValue({ ok: true }),
    syncNow: vi.fn().mockResolvedValue({ ok: true }),
    findMoved: vi.fn(),
    sendDraft: vi.fn(),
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
      accountFlags: {
        get: () =>
          Promise.resolve(accountFlagValues({ cloud: hasCloudFeatures })),
        onChanged: (listener: (flags: AccountFlagValues) => void) => {
          turnCloudFeatures = (isOn) =>
            listener(accountFlagValues({ cloud: isOn }));
          return () => undefined;
        },
      },
      deviceConversations: { unlockCloud },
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
      "Local, Auto Approve",
    );
    expect(trigger(wrapper).text()).toBe("Local · Auto Approve");
    expect(
      trigger(wrapper).findAll('svg[data-icon="inline-start"]'),
    ).toHaveLength(1);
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

  it("hands the draft over to the tab, which keeps it until then", async () => {
    const wrapper = await compose({ modelValue: "Hello" });
    await openMenu(wrapper);
    await click('[data-environment="b"]');
    expect(wrapper.emitted("continueOn")).toEqual([[studio]]);
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });
});

describe("in a window of another device", () => {
  beforeEach(() => {
    frame.isFrame = true;
    frame.settings.value = { device: { name: "Studio", kind: "desktop" } };
  });
  afterEach(() => (frame.isFrame = false));

  it("leaves the devices to that window and keeps the approval modes", async () => {
    const wrapper = await compose({ approvalMode: "YOLO" });
    expect(trigger(wrapper).attributes("aria-label")).toContain("Studio");
    await openMenu(wrapper);
    expect(document.querySelectorAll('[role="menuitemradio"]')).toHaveLength(4);
    await click('[data-slot="window-environments"]');
    await vi.waitFor(() => expect(frame.tellWindow).toHaveBeenCalled());
    // The window's menu would close if this one took the focus back.
    expect(document.activeElement).not.toBe(trigger(wrapper).element);
    expect(frame.tellWindow).toHaveBeenCalledWith({
      type: "open-environments",
      anchor: expect.objectContaining({ x: expect.any(Number) }) as unknown,
      neverAsks: true,
    });
    expect(api.environments).not.toHaveBeenCalled();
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
    expect(api.syncNow).toHaveBeenCalledWith("project-1", undefined);
    expect(find('[data-slot="environment-move"]')).not.toBeNull();
  });

  it("sets sync up where the project is not in the cloud", async () => {
    result.blocker = "no-sync";
    const wrapper = await compose(session);
    await openMenu(wrapper);
    await click('[data-slot="environment-blocker"]');
    const sync = useAccountSyncStore();
    expect(sync.isProjectOpen).toBe(true);
    expect(sync.openedProjectId).toBe("project-1");
  });

  it("leads to the account's key when that has to be confirmed", async () => {
    result.blocker = "key-untrusted";
    const wrapper = await compose(session);
    await openMenu(wrapper);
    const item = find('[data-slot="environment-blocker"]')!;
    expect(item.textContent).toContain("The account’s key changed");
    await click('[data-slot="environment-blocker"]');
    expect(useAccountSyncStore().settingsRequests).toBe(1);
    expect(api.syncNow).not.toHaveBeenCalled();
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

describe("Pine Cloud in the menu", () => {
  const detail = () => find('[data-environment="c"]')!.textContent;
  const isDisabled = () =>
    find('[data-environment="c"]')!.getAttribute("aria-disabled") === "true";
  const withCloud = (more: object) => {
    result = { environments: [thisDevice, { ...cloud, ...more }] };
  };

  it("can be picked while it sleeps, not once the allowance is used up", async () => {
    withCloud({ cloud: { state: "asleep" } });
    const wrapper = await compose();
    await openMenu(wrapper);
    expect(detail()).toContain("Asleep. Wakes when you use it");
    expect(isDisabled()).toBe(false);
    withCloud({ cloud: { state: "empty" }, problem: "used-up" });
    await openMenu(wrapper);
    await openMenu(wrapper);
    expect(detail()).toContain("Allowance used up");
    expect(isDisabled()).toBe(true);
    expect(find('[data-slot="cloud-unlock"]')).toBeNull();
  });

  it("is let in from the menu, which says what that means", async () => {
    withCloud({
      cloud: { state: "asleep", isLocked: true },
      problem: "locked",
    });
    unlockCloud.mockResolvedValueOnce({ ok: false, problem: "locked" });
    const wrapper = await compose();
    await openMenu(wrapper);
    expect(isDisabled()).toBe(true);
    expect(find('[data-slot="cloud-unlock"]')!.textContent).toContain(
      "the service that runs Pine Cloud can read",
    );
    await click('[data-slot="cloud-unlock"]');
    expect(toast.error).toHaveBeenCalledWith("Pine Cloud couldn’t be allowed", {
      description: "Unlock this device in Settings › Sync first.",
    });
    unlockCloud.mockImplementationOnce(() => {
      withCloud({ cloud: { state: "awake" } });
      return Promise.resolve({ ok: true });
    });
    await click('[data-slot="cloud-unlock"]');
    expect(find('[data-slot="cloud-unlock"]')).toBeNull();
    expect(isDisabled()).toBe(false);
  });

  it("is let in from Move to as well", async () => {
    withCloud({ cloud: { state: "awake", isLocked: true }, problem: "locked" });
    const wrapper = await compose({ sessionId: "session-1" });
    await openMenu(wrapper);
    expect(find('[data-slot="cloud-unlock"]')).toBeNull();
    await openMoveList();
    expect(find('[data-slot="cloud-unlock"]')).not.toBeNull();
  });
});

describe("without the cloud features", () => {
  it.each([
    ["a new session", {}],
    ["a conversation", { sessionId: "session-1" }],
  ])("has the approval modes alone in %s", async (_name, props) => {
    hasCloudFeatures = false;
    const wrapper = await compose(props);
    const button = trigger(wrapper);
    expect(button.text()).toBe("Auto Approve");
    expect(button.attributes("aria-label")).toBe("Auto Approve");
    expect(button.find('[data-slot="environment-icon"]').exists()).toBe(false);
    await openMenu(wrapper);
    expect(document.querySelector("[data-environment]")).toBeNull();
    expect(document.body.textContent).not.toContain("Environment");
    expect(api.environments).not.toHaveBeenCalled();
  });

  it("changes while it is open", async () => {
    const wrapper = await compose();
    expect(trigger(wrapper).text()).toContain("Local");
    turnCloudFeatures(false);
    await flushPromises();
    expect(trigger(wrapper).text()).toBe("Auto Approve");
    turnCloudFeatures(true);
    await flushPromises();
    expect(trigger(wrapper).text()).toContain("Local");
  });
});
