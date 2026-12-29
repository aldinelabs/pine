import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { SessionMoveState } from "@/shared/sessionMoves";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import SessionElsewhereCard from "../SessionElsewhereCard.vue";

const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }));
vi.mock("vue-sonner", () => ({ toast }));

const device = { id: "b", name: "Studio" };
const target = { projectId: "project-1", sessionId: "session-1" };
const api = { cancel: vi.fn(), continueHere: vi.fn(), findMoved: vi.fn() };

beforeEach(() => {
  setActivePinia(createPinia());
  for (const method of Object.values(api))
    method.mockReset().mockResolvedValue({ ok: true });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { sessionMoves: api },
  });
});
afterEach(() => {
  document.body.replaceChildren();
  vi.clearAllMocks();
});

function show(move: SessionMoveState, isYolo = false) {
  return mount(SessionElsewhereCard, {
    props: { ...target, move, isYolo },
    attachTo: document.body,
    global: { plugins: [createAppI18n("en-US")] },
  });
}

async function press(label: string): Promise<void> {
  const button = [...document.querySelectorAll("button")].find((item) =>
    item.textContent?.includes(label),
  );
  if (!button) throw new Error(`${label} is not shown.`);
  button.click();
  await flushPromises();
}

it("shows the upload and lets it be canceled", async () => {
  const wrapper = show({ phase: "uploading", device });
  expect(wrapper.text()).toContain("Moving to Studio");
  expect(wrapper.text()).toContain("Preparing");
  await wrapper.setProps({ move: { phase: "uploading", device, percent: 40 } });
  expect(wrapper.text()).toContain("40%");
  await press("Cancel move");
  expect(api.cancel).toHaveBeenCalledWith(target);
});

it("says when the other device was faster than Cancel", async () => {
  api.cancel.mockResolvedValue({ ok: false, problem: "cancelled" });
  show({ phase: "waiting", device });
  await press("Cancel move");
  expect(toast.info).toHaveBeenCalledWith(
    "Studio already has the conversation.",
  );
});

it("shows the conversation from the other device in the same tab", async () => {
  const tabs = useContentTabsStore();
  const { id } = tabs.openSession(
    { id: "session-1", name: "Report" } as never,
    "project-1",
  );
  api.findMoved.mockResolvedValue({
    ok: true,
    device: { ...device, kind: "desktop" },
    projectId: "project-there",
  });
  const wrapper = show({ phase: "away", device });
  expect(wrapper.text()).toContain("This conversation continues on Studio");
  await press("Open");
  expect(api.findMoved).toHaveBeenCalledWith(target);
  expect(tabs.tabs.find((tab) => tab.id === id)).toEqual({
    id,
    kind: "device",
    projectId: "project-1",
    device: { ...device, kind: "desktop" },
    sessionId: "session-1",
    deviceProjectId: "project-there",
    label: "Report",
  });
});

it("moves it back, asking about background tasks", async () => {
  api.continueHere.mockResolvedValueOnce({
    ok: false,
    problem: "background-tasks",
  });
  show({ phase: "away", device });
  await press("Move back");
  await press("End and move");
  expect(api.continueHere).toHaveBeenLastCalledWith({
    ...target,
    endsTasks: true,
  });
});

it("does not ask in YOLO", async () => {
  show({ phase: "away", device }, true);
  await press("Move back");
  expect(api.continueHere).toHaveBeenCalledExactlyOnceWith({
    ...target,
    endsTasks: true,
  });
});

it("says why it cannot move back", async () => {
  api.continueHere.mockResolvedValue({ ok: false, problem: "offline" });
  show({ phase: "away", device });
  await press("Move back");
  expect(toast.error).toHaveBeenCalledWith("Couldn’t move the conversation", {
    description:
      "Studio can’t be reached. Make sure it’s online with Pine open.",
  });
});

it("waits while the conversation returns", () => {
  const wrapper = show({ phase: "away", device, isReturning: true });
  expect(wrapper.text()).toContain("Moving back to this device");
  expect(
    wrapper.findAll("button").find((item) => item.text() === "Move back")!
      .element.disabled,
  ).toBe(true);
});

it("cannot open another device's window from a browser", () => {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { runtime: "web", sessionMoves: api },
  });
  const wrapper = show({ phase: "away", device: { id: "b", name: "" } });
  expect(wrapper.text()).toContain("continues on another device");
  expect(wrapper.text()).toContain("Move back");
  expect(wrapper.findAll("button").map((item) => item.text())).not.toContain(
    "Open",
  );
});

it("calls Pine Cloud by its name, and nobody has to open Pine there", async () => {
  api.continueHere.mockResolvedValue({ ok: false, problem: "offline" });
  const wrapper = show({
    phase: "away",
    device: { id: "pine-cloud", name: "server-1" },
  });
  expect(wrapper.text()).toContain("continues on Pine Cloud");
  await press("Move back");
  expect(toast.error).toHaveBeenCalledWith(expect.any(String), {
    description:
      "Pine Cloud can’t be reached. Check your connection and try again.",
  });
});

describe("while conversations sync by themselves", () => {
  beforeEach(() => {
    useSessionMovesStore().syncsConversations = true;
  });

  it("continues it here, asking about background tasks", async () => {
    api.continueHere.mockResolvedValueOnce({
      ok: false,
      problem: "background-tasks",
    });
    show({ phase: "away", device });
    await press("Continue here");
    await press("End and continue");
    expect(api.continueHere).toHaveBeenLastCalledWith({
      ...target,
      endsTasks: true,
    });
  });

  it("does not ask in YOLO", async () => {
    show({ phase: "away", device }, true);
    await press("Continue here");
    expect(api.continueHere).toHaveBeenCalledExactlyOnceWith({
      ...target,
      endsTasks: true,
    });
  });

  it("says why it cannot be continued here", async () => {
    api.continueHere.mockResolvedValue({ ok: false, problem: "offline" });
    show({ phase: "away", device });
    await press("Continue here");
    expect(toast.error).toHaveBeenCalledWith("Couldn’t continue it here", {
      description:
        "The cloud can’t be reached. Check your connection and try again.",
    });
  });

  it("can be continued once the other device stops", async () => {
    const wrapper = show({ phase: "away", device, activity: "running" });
    const button = () =>
      wrapper
        .findAll("button")
        .find((item) => item.text() === "Continue here")!;
    expect(wrapper.text()).toContain("Studio is working on this conversation");
    expect(button().element.disabled).toBe(true);
    await wrapper.setProps({
      move: { phase: "away", device, activity: "interrupted" },
    });
    expect(wrapper.text()).toContain("The last part may be missing here");
    expect(button().element.disabled).toBe(false);
  });

  it("waits while the conversation comes here", () => {
    const wrapper = show({ phase: "away", device, isReturning: true });
    expect(wrapper.text()).toContain("Moving to this device");
    expect(
      wrapper.findAll("button").find((item) => item.text() === "Continue here")!
        .element.disabled,
    ).toBe(true);
  });

  it("calls Pine Cloud by its name, and nobody has to open Pine there", async () => {
    api.continueHere.mockResolvedValue({ ok: false, problem: "used-up" });
    const wrapper = show({
      phase: "away",
      device: { id: "pine-cloud", name: "server-1" },
    });
    expect(wrapper.text()).toContain("is on Pine Cloud");
    await press("Continue here");
    expect(toast.error).toHaveBeenCalledWith(expect.any(String), {
      description:
        "Your Octavo allowance is used up, so Pine Cloud can’t run. Try again once it renews.",
    });
  });
});
