import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { Switch } from "@/components/ui/switch";
import type { AldineAccountStatus } from "@/shared/aldineAccount";
import {
  DEFAULT_REMOTE_STATUS,
  type RemoteStatus,
} from "@/shared/remoteControl";
import { useUpdaterStore } from "@/stores/updater";
import { accountFlagValues } from "@/shared/accountFlags";
import RelayRemoteSettings from "../RelayRemoteSettings.vue";

const device = {
  id: "device-key",
  name: "iPhone",
  pairedAt: Date.UTC(2026, 9, 1),
  online: true,
};
const enabled: RemoteStatus = {
  ...DEFAULT_REMOTE_STATUS,
  enabled: true,
  webAccessOn: true,
};
const pairing: RemoteStatus = {
  ...enabled,
  pairing: {
    url: "https://rc.example.com/#p=abc",
    expiresAt: Date.now() + 5 * 60_000,
    fingerprint: "AB12 CD34",
  },
};

function mountWith(
  pine: Record<string, unknown>,
  locale = "en-US",
  hasCloudFeatures = true,
) {
  const accountFlags = {
    get: () => Promise.resolve(accountFlagValues({ cloud: hasCloudFeatures })),
    onChanged: () => () => undefined,
  };
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { accountFlags, ...pine },
  });
  return mount(RelayRemoteSettings, {
    attachTo: document.body,
    global: { plugins: [createAppI18n(locale as "en-US" | "zh-CN")] },
  });
}

beforeEach(() => setActivePinia(createPinia()));

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("relay remote settings", () => {
  it("turns Remote Control on", async () => {
    const setRemoteControlEnabled = vi.fn().mockResolvedValue(enabled);
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue(DEFAULT_REMOTE_STATUS),
      setRemoteControlEnabled,
    });
    await flushPromises();
    expect(
      wrapper.find('[data-testid="pine-relay-remote-pair"]').exists(),
    ).toBe(false);
    wrapper.getComponent(Switch).vm.$emit("update:modelValue", true);
    await flushPromises();
    expect(setRemoteControlEnabled).toHaveBeenCalledWith(true);
    expect(wrapper.text()).toContain("No devices are paired yet.");
    wrapper.unmount();
  });

  it("opens the account's devices, also while it is off itself", async () => {
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue(DEFAULT_REMOTE_STATUS),
      aldineAccount: {
        status: () => Promise.resolve({ state: "signed-out" }),
        onChanged: () => () => undefined,
      },
      deviceLinks: {},
    });
    await flushPromises();
    await wrapper
      .get('[data-testid="pine-relay-remote-account-devices"]')
      .trigger("click");
    await flushPromises();
    expect(document.body.textContent).toContain("Sign in to see your devices");
    wrapper.unmount();
  });

  it("asks for browser access before a device can pair", async () => {
    const wrapper = mountWith({
      getRemoteControl: vi
        .fn()
        .mockResolvedValue({ ...enabled, webAccessOn: false }),
    });
    await flushPromises();
    expect(
      wrapper.find('[data-testid="pine-relay-remote-needs-web"]').exists(),
    ).toBe(true);
    expect(
      wrapper
        .get('[data-testid="pine-relay-remote-pair"]')
        .attributes("disabled"),
    ).toBeDefined();
    wrapper.unmount();
  });

  it("warns that it is paused and opens the update", async () => {
    const update = {
      changelog: "Changes",
      internalVersion: "0.30.0",
      publishedAt: "2026-12-20",
      version: "0.30.0",
    };
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue({
        ...enabled,
        outdated: { installedVersion: "0.29.0", pageVersion: "0.30.0" },
      }),
      checkForUpdate: vi.fn().mockResolvedValue(undefined),
      getUpdateState: () =>
        Promise.resolve({ automatic: true, phase: "downloading", update }),
    });
    await flushPromises();
    const warning = wrapper.get('[data-testid="pine-relay-remote-outdated"]');
    expect(warning.text()).toContain("Remote control is paused");
    expect(warning.text()).toContain("0.29.0");
    expect(warning.text()).toContain("0.30.0");
    expect(
      wrapper
        .get('[data-testid="pine-relay-remote-pair"]')
        .attributes("disabled"),
    ).toBeDefined();
    // The switch still works: the pause is not the user's choice.
    expect(wrapper.getComponent(Switch).props()).toMatchObject({
      modelValue: true,
      disabled: false,
    });
    await wrapper
      .get('[data-testid="pine-relay-remote-update"]')
      .trigger("click");
    await flushPromises();
    expect(useUpdaterStore().isDialogOpen).toBe(true);
    wrapper.unmount();
  });

  it("drops the warning and the code as the pause starts and ends", async () => {
    let push: ((status: RemoteStatus) => void) | undefined;
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue(enabled),
      startRemotePairing: vi.fn().mockResolvedValue(pairing),
      onRemoteControlChanged: (listener: (status: RemoteStatus) => void) => {
        push = listener;
        return () => undefined;
      },
    });
    await flushPromises();
    await wrapper
      .get('[data-testid="pine-relay-remote-pair"]')
      .trigger("click");
    await flushPromises();
    push!({
      ...enabled,
      outdated: { installedVersion: "0.29.0", pageVersion: "0.30.0" },
    });
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const warning = '[data-testid="pine-relay-remote-outdated"]';
    expect(wrapper.find(warning).exists()).toBe(true);
    push!(enabled);
    await flushPromises();
    expect(wrapper.find(warning).exists()).toBe(false);
    wrapper.unmount();
  });

  it("asks to sign in before it can be turned on, and shows what went wrong", async () => {
    let push: ((status: RemoteStatus) => void) | undefined;
    let tell: ((status: AldineAccountStatus) => void) | undefined;
    const signIn = vi
      .fn()
      .mockResolvedValue({ ok: false, problem: "unreachable" });
    const cancelSignIn = vi.fn().mockResolvedValue(undefined);
    const wrapper = mountWith({
      getRemoteControl: vi
        .fn()
        .mockResolvedValue({ ...DEFAULT_REMOTE_STATUS, needsAccount: true }),
      onRemoteControlChanged: (listener: typeof push) => {
        push = listener;
        return () => undefined;
      },
      aldineAccount: {
        status: vi.fn().mockResolvedValue({ state: "signed-out" }),
        onChanged: (listener: typeof tell) => {
          tell = listener;
          return () => undefined;
        },
        signIn,
        cancelSignIn,
      },
    });
    await flushPromises();
    const notice = '[data-testid="pine-relay-remote-account"]';
    expect(wrapper.getComponent(Switch).props("disabled")).toBe(true);
    expect(wrapper.get(notice).text()).toContain("You don't need a plan.");

    await wrapper
      .get('[data-testid="pine-relay-remote-sign-in"]')
      .trigger("click");
    await flushPromises();
    expect(signIn).toHaveBeenCalledWith({
      pages: {
        success: {
          title: expect.any(String) as string,
          description: expect.any(String) as string,
        },
        failure: {
          title: expect.any(String) as string,
          description: expect.any(String) as string,
        },
      },
    });
    expect(wrapper.get('[role="alert"]').text()).not.toBe("");

    tell!({ state: "signing-in" });
    await flushPromises();
    await wrapper
      .get('[data-testid="pine-relay-remote-cancel-sign-in"]')
      .trigger("click");
    expect(cancelSignIn).toHaveBeenCalled();

    push!(DEFAULT_REMOTE_STATUS);
    await flushPromises();
    expect(wrapper.find(notice).exists()).toBe(false);
    expect(wrapper.getComponent(Switch).props("disabled")).toBe(false);
    wrapper.unmount();
  });

  it("pauses while signed out, keeps its devices and can be turned off", async () => {
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue({
        ...enabled,
        devices: [{ ...device, online: false }],
        needsAccount: true,
        outdated: { installedVersion: "0.29.0", pageVersion: "0.30.0" },
      }),
    });
    await flushPromises();
    expect(
      wrapper.get('[data-testid="pine-relay-remote-account"]').text(),
    ).toContain("Remote control is paused");
    expect(
      wrapper.find('[data-testid="pine-relay-remote-outdated"]').exists(),
    ).toBe(false);
    expect(wrapper.text()).toContain("iPhone");
    expect(
      wrapper
        .get('[data-testid="pine-relay-remote-pair"]')
        .attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.getComponent(Switch).props()).toMatchObject({
      modelValue: true,
      disabled: false,
    });
    wrapper.unmount();
  });

  it("shows a QR code and cancels it when the dialog closes", async () => {
    const cancelRemotePairing = vi.fn().mockResolvedValue(enabled);
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue(enabled),
      startRemotePairing: vi.fn().mockResolvedValue(pairing),
      cancelRemotePairing,
    });
    await flushPromises();
    await wrapper
      .get('[data-testid="pine-relay-remote-pair"]')
      .trigger("click");
    await flushPromises();
    const qr = document.querySelector('[data-testid="pine-relay-remote-qr"]');
    expect(qr?.querySelector("path")?.getAttribute("d")).toMatch(/^M\d/);
    expect(document.body.textContent).toContain("AB12 CD34");
    expect(
      (
        document.querySelector(
          '[data-testid="pine-relay-remote-link"]',
        ) as HTMLInputElement
      ).value,
    ).toBe(pairing.pairing!.url);
    (
      document.querySelector(
        '[data-testid="pine-relay-remote-copy"]',
      ) as HTMLButtonElement
    ).click();
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith(pairing.pairing!.url);

    (
      document.querySelector('[data-slot="dialog-close"]') as HTMLButtonElement
    ).click();
    await flushPromises();
    expect(cancelRemotePairing).toHaveBeenCalled();
    wrapper.unmount();
  });

  it("closes the QR code once a device has paired", async () => {
    let push: ((status: RemoteStatus) => void) | undefined;
    const wrapper = mountWith({
      getRemoteControl: vi.fn().mockResolvedValue(enabled),
      startRemotePairing: vi.fn().mockResolvedValue(pairing),
      cancelRemotePairing: vi.fn().mockResolvedValue(enabled),
      onRemoteControlChanged: (listener: (status: RemoteStatus) => void) => {
        push = listener;
        return () => undefined;
      },
    });
    await flushPromises();
    await wrapper
      .get('[data-testid="pine-relay-remote-pair"]')
      .trigger("click");
    await flushPromises();
    expect(
      document.querySelector('[data-testid="pine-relay-remote-qr"]'),
    ).not.toBeNull();
    push!({ ...enabled, devices: [device] });
    await flushPromises();
    expect(
      document.querySelector('[data-testid="pine-relay-remote-qr"]'),
    ).toBeNull();
    expect(wrapper.text()).toContain("iPhone");
    expect(wrapper.text()).toContain("Online");
    wrapper.unmount();
  });

  it("renames and removes a paired device", async () => {
    const renameRemoteDevice = vi.fn().mockResolvedValue({
      ...enabled,
      devices: [{ ...device, name: "Work" }],
    });
    const removeRemoteDevice = vi.fn().mockResolvedValue(enabled);
    const wrapper = mountWith(
      {
        getRemoteControl: vi
          .fn()
          .mockResolvedValue({ ...enabled, devices: [device] }),
        renameRemoteDevice,
        removeRemoteDevice,
      },
      "zh-CN",
    );
    await flushPromises();
    await wrapper
      .get('[data-testid="pine-relay-remote-rename"]')
      .trigger("click");
    await flushPromises();
    const input = document.querySelector(
      '[data-testid="pine-relay-remote-name"]',
    ) as HTMLInputElement;
    input.value = "  Work ";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    (input.form as HTMLFormElement).requestSubmit();
    await flushPromises();
    expect(renameRemoteDevice).toHaveBeenCalledWith({
      id: "device-key",
      name: "Work",
    });

    await wrapper
      .get('[data-testid="pine-relay-remote-remove"]')
      .trigger("click");
    await flushPromises();
    expect(document.body.textContent).toContain("移除“Work”？");
    (
      document.querySelector(
        '[data-testid="pine-relay-remote-confirm-remove"]',
      ) as HTMLButtonElement
    ).click();
    await flushPromises();
    expect(removeRemoteDevice).toHaveBeenCalledWith("device-key");
    expect(wrapper.text()).toContain("还没有配对的设备。");
    wrapper.unmount();
  });

  it("says why it went off once this computer was removed", async () => {
    const wrapper = mountWith({
      getRemoteControl: vi
        .fn()
        .mockResolvedValue({ ...enabled, enabled: false, takenOut: true }),
    });
    await flushPromises();
    expect(
      wrapper.get('[data-testid="pine-relay-remote-taken-out"]').text(),
    ).toContain("This computer was removed from your devices");
  });

  it("says nothing of the account's devices without the cloud features", async () => {
    const wrapper = mountWith(
      {
        deviceLinks: {},
        getRemoteControl: vi
          .fn()
          .mockResolvedValue({ ...enabled, enabled: false, takenOut: true }),
      },
      "en-US",
      false,
    );
    await flushPromises();
    for (const part of ["taken-out", "account-devices"])
      expect(
        wrapper.find(`[data-testid="pine-relay-remote-${part}"]`).exists(),
      ).toBe(false);
    wrapper.unmount();
  });
});
