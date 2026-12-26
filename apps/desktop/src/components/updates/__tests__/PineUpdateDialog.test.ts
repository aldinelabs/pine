import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createAppI18n } from "@/app/i18n";
import {
  DEFAULT_REMOTE_STATUS,
  type RemoteStatus,
} from "@/shared/remoteControl";
import { useUpdaterStore } from "@/stores/updater";
import PineUpdateDialog from "../PineUpdateDialog.vue";

const paused: RemoteStatus = {
  ...DEFAULT_REMOTE_STATUS,
  enabled: true,
  webAccessOn: true,
  outdated: { installedVersion: "0.29.0", pageVersion: "0.30.0" },
};

function query(selector: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(selector);
}

function button(label: string): HTMLElement {
  const found = [...document.querySelectorAll("button")].find(
    (element) => element.textContent?.trim() === label,
  );
  if (!found) throw new Error(`No button "${label}".`);
  return found;
}

const warning = () => query('[data-testid="pine-remote-paused"]');

describe("update dialog", () => {
  let downloadUpdate: ReturnType<typeof vi.fn>;

  beforeEach(() => setActivePinia(createPinia()));
  afterEach(() => {
    document.body.innerHTML = "";
  });

  async function open(pine: Record<string, unknown>) {
    downloadUpdate = vi.fn().mockResolvedValue({ ready: true });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { downloadUpdate, ...pine },
    });
    const updater = useUpdaterStore();
    updater.state = {
      automatic: true,
      phase: "available",
      update: {
        changelog: "- Changes",
        internalVersion: "0.30.0",
        publishedAt: "2026-12-20",
        version: "0.30.0",
      },
    };
    updater.isDialogOpen = true;
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(PineUpdateDialog, {
            open: updater.isDialogOpen,
            "onUpdate:open": (value: boolean) => (updater.isDialogOpen = value),
          }),
      ),
      {
        attachTo: document.body,
        global: {
          plugins: [createAppI18n("en-US")],
          stubs: { MarkdownContent: true },
        },
      },
    );
    await flushPromises();
    return { updater, wrapper };
  }

  it("shows how much there is to download, and keeps it after a failure", async () => {
    const { updater } = await open({});
    const progress = {
      percent: 25,
      totalBytes: 4 * 1024 ** 2,
      transferredBytes: 1024 ** 2,
    };
    updater.state = { ...updater.state, phase: "downloading", progress };
    await flushPromises();
    expect(document.body.textContent).toMatch(/1 MB \/ 4 MB\s*·\s*25%/);
    updater.state = {
      ...updater.state,
      failure: { message: "offline", step: "download" },
      phase: "available",
    };
    await flushPromises();
    expect(document.body.textContent).toContain("continues from there");
    // Nothing is left to continue once the download was complete.
    updater.state = {
      ...updater.state,
      progress: { ...progress, percent: 100 },
    };
    await flushPromises();
    expect(document.body.textContent).not.toContain("continues from there");
    updater.state = {
      ...updater.state,
      failure: { message: "Move Pine.app", step: "install" },
      phase: "ready",
    };
    await flushPromises();
    expect(document.body.textContent).toContain(
      "The update could not be installed. Move Pine.app",
    );
    expect(button("Restart and install")).toBeTruthy();
  });

  it("warns when the update is put off while Remote Control is paused", async () => {
    const { updater, wrapper } = await open({
      getRemoteControl: vi.fn().mockResolvedValue(paused),
    });
    expect(warning()).toBeNull();
    button("Later").click();
    await flushPromises();
    expect(updater.isDialogOpen).toBe(false);
    expect(warning()?.textContent).toContain("Remote control is paused");
    expect(warning()?.textContent).toContain("0.29.0");

    button("Later").click();
    await flushPromises();
    expect(warning()).toBeNull();
    expect(updater.isDialogOpen).toBe(false);
    expect(downloadUpdate).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("also warns after the close button, and can start the update", async () => {
    const { updater, wrapper } = await open({
      getRemoteControl: vi.fn().mockResolvedValue(paused),
    });
    query('[data-slot="dialog-close"]')!.click();
    await flushPromises();
    query('[data-testid="pine-remote-paused-update"]')!.click();
    await flushPromises();
    expect(warning()).toBeNull();
    expect(updater.isDialogOpen).toBe(true);
    expect(downloadUpdate).toHaveBeenCalledOnce();
    wrapper.unmount();
  });

  it.each([
    [
      "is off",
      { getRemoteControl: () => Promise.resolve(DEFAULT_REMOTE_STATUS) },
    ],
    [
      "is on and current",
      {
        getRemoteControl: () =>
          Promise.resolve({ ...paused, outdated: undefined }),
      },
    ],
    [
      "cannot be read",
      { getRemoteControl: () => Promise.reject(new Error("no core")) },
    ],
    ["does not exist, as in a browser", {}],
  ])("just closes when Remote Control %s", async (_case, pine) => {
    const { updater, wrapper } = await open(pine);
    button("Later").click();
    await flushPromises();
    expect(updater.isDialogOpen).toBe(false);
    expect(warning()).toBeNull();
    wrapper.unmount();
  });

  it("leaves a download running in the background", async () => {
    const getRemoteControl = vi.fn().mockResolvedValue(paused);
    const { updater, wrapper } = await open({ getRemoteControl });
    updater.state = { ...updater.state, phase: "downloading" };
    await flushPromises();
    button("Download in background").click();
    await flushPromises();
    expect(updater.isDialogOpen).toBe(false);
    expect(updater.phase).toBe("downloading");
    // The update is on its way, not put off.
    expect(warning()).toBeNull();
    wrapper.unmount();
  });

  it("stays open while the installer starts", async () => {
    const { updater, wrapper } = await open({});
    updater.state = { ...updater.state, phase: "installing" };
    await flushPromises();
    expect(button("Later").hasAttribute("disabled")).toBe(true);
    expect(query('[data-slot="dialog-close"]')).toBeNull();
    wrapper.unmount();
  });
});
