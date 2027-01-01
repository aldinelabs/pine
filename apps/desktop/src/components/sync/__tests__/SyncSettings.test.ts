import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Switch } from "@/components/ui/switch";
import PrivateModeDialog from "../PrivateModeDialog.vue";
import SyncDetailsDialog from "../SyncDetailsDialog.vue";
import { BUILT_IN_OCTAVO_CONTENT } from "@/shared/octavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";
import { useOctavoContentStore } from "@/stores/octavoContent";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import SyncSettings from "../SyncSettings.vue";
import { inBody, mountSync, syncStatus } from "./syncTesting";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("sync settings", () => {
  it("only offers to sign in while signed out", async () => {
    const { wrapper } = mountSync(SyncSettings, { isSignedIn: false });
    await flushPromises();
    expect(wrapper.find('[data-testid="sync-sign-in"]').exists()).toBe(true);
    expect(wrapper.findComponent(Switch).exists()).toBe(false);
    wrapper.unmount();
  });

  it("says which plan syncs projects where the account's does not", async () => {
    const { wrapper } = mountSync(SyncSettings);
    await flushPromises();
    const notice = () => wrapper.find('[data-testid="plan-notice"]');
    expect(notice().exists()).toBe(false);

    useOctavoContentStore().served["en-US"] = {
      ...BUILT_IN_OCTAVO_CONTENT,
      features: {
        projectSync: { minPlan: "plus", notice: "On the Plus plan and above" },
      },
    };
    useAldineAccountStore().usage = {
      plan: "free",
      features: { projectSync: false },
    } as never;
    await flushPromises();
    expect(notice().text()).toContain("On the Plus plan and above");
    await notice().get("button").trigger("click");
    expect(useOctavoOfferStore().shown).toBe("plus");

    useAldineAccountStore().usage = {
      plan: "plus",
      features: { projectSync: true },
    } as never;
    await flushPromises();
    expect(notice().exists()).toBe(false);
    wrapper.unmount();
  });

  it("names the plan with more room once the storage is full", async () => {
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ usage: { bytes: 5, limit: 5 } }),
    });
    useOctavoContentStore().served["en-US"] = {
      ...BUILT_IN_OCTAVO_CONTENT,
      features: {
        projectSync: {
          minPlan: "plus",
          notice: "On the Plus plan and above",
          storageBytes: { max: 50, plus: 5, pro: 20 },
        },
      },
    };
    await flushPromises();
    const more = wrapper.get('[data-testid="more-room"]');
    expect(more.text()).toContain("The Pro plan has more room.");
    await more.get("button").trigger("click");
    expect(useOctavoOfferStore().shown).toBe("pro");
    wrapper.unmount();
  });

  it("asks which settings to use and sends the answer", async () => {
    const setSettings = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        choice: { differing: ["theme", "memoryEnabled"], accountChangedAt: 1 },
      })
      .mockResolvedValueOnce({ ok: true });
    const { wrapper } = mountSync(SyncSettings, { api: { setSettings } });
    await flushPromises();
    wrapper.getComponent(Switch).vm.$emit("update:modelValue", true);
    await flushPromises();
    expect(setSettings).toHaveBeenLastCalledWith({ enabled: true });
    expect(inBody("settings-sync-choice")?.textContent).toContain(
      "Remember across sessions",
    );
    inBody("settings-sync-account")?.click();
    await flushPromises();
    expect(setSettings).toHaveBeenLastCalledWith({
      enabled: true,
      keep: "account",
    });
    wrapper.unmount();
  });

  it("shows that the switch is being worked on, already where it was put", async () => {
    let finish: (result: { ok: true }) => void = () => undefined;
    const setSettings = vi.fn(
      () => new Promise<{ ok: true }>((resolve) => (finish = resolve)),
    );
    const { wrapper } = mountSync(SyncSettings, { api: { setSettings } });
    await flushPromises();
    const busy = () => wrapper.find('[data-testid="settings-sync-busy"]');
    expect(busy().exists()).toBe(false);
    wrapper.getComponent(Switch).vm.$emit("update:modelValue", true);
    await flushPromises();
    expect(busy().exists()).toBe(true);
    expect(wrapper.getComponent(Switch).props("modelValue")).toBe(true);
    finish({ ok: true });
    await flushPromises();
    expect(busy().exists()).toBe(false);
    expect(wrapper.getComponent(Switch).props("modelValue")).toBe(true);
    wrapper.unmount();
  });

  it("unlocks with the recovery code or another device", async () => {
    const unlock = vi.fn().mockResolvedValue({ ok: true });
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ isLocked: true, keyMode: "private" }),
      api: {
        unlock,
        privacy: vi.fn().mockResolvedValue({
          locks: [],
          requests: [],
          waiting: { id: "r", code: "1234567890" },
          isRefused: false,
        }),
      },
    });
    await flushPromises();
    expect(wrapper.get('[data-testid="sync-waiting"]').text()).toContain(
      "1234567890",
    );
    await wrapper.get("#sync-recovery-code").setValue(" ABCD ");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(unlock).toHaveBeenCalledWith("ABCD");
    // Nothing in the cloud can be read before.
    expect(wrapper.find('[data-testid="cloud-workspaces"]').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("offers a passkey on a locked device only once there is one", async () => {
    const openPasskeyPage = vi.fn().mockResolvedValue({ ok: true });
    const passkey = {
      id: "p",
      kind: "passkey",
      name: "iCloud Keychain",
      createdAt: 1,
      isThisDevice: false,
    };
    const view = { locks: [passkey], requests: [], isRefused: false };
    const privacy = vi.fn().mockResolvedValue({ ...view, locks: [] });
    const { wrapper, store } = mountSync(SyncSettings, {
      status: syncStatus({ isLocked: true, keyMode: "private" }),
      api: { openPasskeyPage, privacy },
    });
    await flushPromises();
    const button = '[data-testid="sync-unlock-passkey"]';
    expect(wrapper.find(button).exists()).toBe(false);
    privacy.mockResolvedValue(view);
    store.status = syncStatus({ isLocked: true, keyMode: "private" });
    await flushPromises();
    privacy.mockResolvedValue({
      ...view,
      waiting: { id: "r", code: "ABCDE-12345" },
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    await wrapper.get(button).trigger("click");
    await flushPromises();
    expect(openPasskeyPage).toHaveBeenCalledWith("unlock");
    expect(open).not.toHaveBeenCalled();
    const waiting = wrapper.get('[data-testid="sync-waiting"]').text();
    expect(waiting).toContain("Enter this code in your browser");
    expect(waiting).toContain("ABCDE-12345");
    // The page can be opened again while the code is good.
    openPasskeyPage.mockResolvedValue({ ok: true, url: "https://account/r" });
    await wrapper.get(button).trigger("click");
    await flushPromises();
    expect(open).toHaveBeenCalledWith(
      "https://account/r",
      "_blank",
      "noopener",
    );
    open.mockRestore();
    wrapper.unmount();
  });

  it("opens the page to add a passkey on an unlocked device", async () => {
    const openPasskeyPage = vi.fn().mockResolvedValue({ ok: true });
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ keyMode: "private" }),
      api: {
        openPasskeyPage,
        privacy: vi
          .fn()
          .mockResolvedValue({ locks: [], requests: [], isRefused: false }),
      },
    });
    await flushPromises();
    await wrapper.get('[data-testid="sync-add-passkey"]').trigger("click");
    expect(openPasskeyPage).toHaveBeenCalledWith("add");
    expect(wrapper.find('[data-testid="sync-unlock-passkey"]').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("lets another device in with the code it shows", async () => {
    const answerUnlock = vi.fn().mockResolvedValue({ ok: true });
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ keyMode: "private" }),
      api: {
        answerUnlock,
        privacy: vi.fn().mockResolvedValue({
          locks: [
            {
              id: "a",
              kind: "device",
              name: "This Mac",
              createdAt: 1,
              isThisDevice: true,
            },
            {
              id: "b",
              kind: "recovery",
              name: "x",
              createdAt: 1,
              isThisDevice: false,
            },
          ],
          requests: [{ id: "r1", name: "Laptop", createdAt: 1 }],
          isRefused: false,
        }),
      },
    });
    await flushPromises();
    expect(wrapper.findAll('[data-testid="sync-lock"]')).toHaveLength(2);
    // Neither this device nor the recovery code can be removed.
    expect(wrapper.find('[data-testid="sync-remove-lock"]').exists()).toBe(
      false,
    );
    const request = wrapper.get('[data-testid="sync-unlock-request"]');
    await request.get("input").setValue("0987654321");
    await request.get("form").trigger("submit");
    await flushPromises();
    expect(answerUnlock).toHaveBeenCalledWith({ id: "r1", code: "0987654321" });
    wrapper.unmount();
  });
});

describe("a key that is not trusted", () => {
  it("says what happened and goes on only once confirmed", async () => {
    const trustKey = vi.fn().mockResolvedValue({ ok: true });
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ untrustedKey: "missing" }),
      api: { trustKey },
    });
    await flushPromises();
    const page = wrapper.get('[data-testid="sync-untrusted-key"]');
    expect(page.text()).toContain("your account has no key");
    // Nothing else can be started from here.
    expect(wrapper.findComponent(Switch).exists()).toBe(false);
    expect(wrapper.find('[data-testid="sync-privacy"]').exists()).toBe(false);
    await wrapper.get('[data-testid="sync-trust-key"]').trigger("click");
    await flushPromises();
    expect(trustKey).not.toHaveBeenCalled();
    inBody("sync-trust-key-confirm")?.click();
    await flushPromises();
    expect(trustKey).toHaveBeenCalledWith("missing");
    wrapper.unmount();
  });

  it("explains a key that Aldine can open differently", async () => {
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ untrustedKey: "exposed" }),
    });
    await flushPromises();
    expect(wrapper.text()).toContain("a key that Aldine can open too");
    await wrapper.get('[data-testid="sync-trust-key"]').trigger("click");
    await flushPromises();
    expect(document.body.textContent).toContain("goes on syncing");
    wrapper.unmount();
  });

  it("leads from the sidebar's dialog to the choice of settings", async () => {
    const setSettings = vi.fn().mockResolvedValue({
      ok: true,
      choice: { differing: ["theme"], accountChangedAt: 1 },
    });
    const status = syncStatus({
      needsSettingsChoice: true,
      indicator: { kind: "settings" },
    });
    const details = mountSync(SyncDetailsDialog, { status });
    details.store.isDetailsOpen = true;
    await flushPromises();
    inBody("settings-sync-choose")?.click();
    expect(details.store.settingsRequests).toBe(1);
    expect(details.store.wantsSettingsChoice).toBe(true);
    details.wrapper.unmount();

    const page = mountSync(SyncSettings, { status, api: { setSettings } });
    page.store.wantsSettingsChoice = true;
    await flushPromises();
    expect(setSettings).toHaveBeenCalledExactlyOnceWith({ enabled: true });
    expect(inBody("settings-sync-choice")).not.toBeNull();
    page.wrapper.unmount();
  });

  it("leads from the sidebar's dialog to the settings", async () => {
    const { store, wrapper } = mountSync(SyncDetailsDialog, {
      status: syncStatus({
        settingsEnabled: true,
        untrustedKey: "exposed",
        indicator: { kind: "error", message: "key-untrusted" },
      }),
    });
    store.isDetailsOpen = true;
    await flushPromises();
    const dialog = inBody("sync-details");
    expect(dialog?.textContent).toContain("Sync needs you");
    expect(inBody("sync-problem")).toBeNull();
    [...(dialog?.querySelectorAll("button") ?? [])]
      .find((button) => button.textContent?.trim() === "Review")
      ?.click();
    expect(store.settingsRequests).toBe(1);
    wrapper.unmount();
  });
});

describe("an account that has only part of sync", () => {
  const PROJECTS = /project|cloud/i;

  it("shows nothing of projects or the cloud with only settings", async () => {
    const status = syncStatus({
      scope: { settings: true, projects: false },
      settingsEnabled: true,
      keyMode: "managed",
    });
    const { wrapper } = mountSync(SyncSettings, { status });
    await flushPromises();
    expect(wrapper.findComponent(Switch).exists()).toBe(true);
    expect(wrapper.find('[data-testid="private-mode-open"]').exists()).toBe(
      true,
    );
    expect(wrapper.text()).not.toMatch(PROJECTS);

    const off = mountSync(SyncSettings, {
      status: { ...status, settingsEnabled: false },
    });
    await flushPromises();
    expect(off.wrapper.text()).toContain("Turn on settings sync first");
    expect(off.wrapper.text()).not.toMatch(PROJECTS);
    off.wrapper.unmount();

    const missing = mountSync(SyncSettings, {
      status: { ...status, untrustedKey: "missing" },
    });
    await flushPromises();
    await missing.wrapper
      .get('[data-testid="sync-trust-key"]')
      .trigger("click");
    await flushPromises();
    expect(document.body.textContent).toContain("keeps the ones it has");
    expect(document.body.textContent).not.toContain("every project");
    missing.wrapper.unmount();
    wrapper.unmount();
  });

  it("explains private mode without cloud machines and files", async () => {
    const status = syncStatus({ scope: { settings: true, projects: false } });
    const texts = async (props: Record<string, unknown>) => {
      const { wrapper } = mountSync(PrivateModeDialog, {
        status,
        props: { open: true, ...props },
      });
      await flushPromises();
      const text = inBody("private-mode")?.textContent ?? "";
      wrapper.unmount();
      document.body.innerHTML = "";
      return text;
    };
    expect(await texts({})).not.toMatch(/project|cloud machine/i);
    expect(
      await texts({
        removing: {
          id: "l1",
          kind: "device",
          name: "Laptop",
          createdAt: 1,
          isThisDevice: false,
        },
      }),
    ).toContain("keeps the settings it has");
  });

  it("shows no switch for settings with only projects", async () => {
    const { wrapper } = mountSync(SyncSettings, {
      status: syncStatus({ scope: { settings: false, projects: true } }),
      api: {
        cloudWorkspaces: vi
          .fn()
          .mockResolvedValue({ ok: true, workspaces: [] }),
      },
    });
    await flushPromises();
    expect(wrapper.find('[data-testid="settings-sync-toggle"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-testid="sync-now"]').exists()).toBe(true);
    wrapper.unmount();
  });
});

it("removes a device with a new recovery code typed back", async () => {
  const removeDevice = vi.fn().mockResolvedValue({ ok: true });
  const lock = (id: string, isThisDevice: boolean) => ({
    id,
    kind: "device",
    name: id,
    createdAt: 1,
    isThisDevice,
  });
  const { wrapper } = mountSync(SyncSettings, {
    status: syncStatus({ keyMode: "private" }),
    api: {
      removeDevice,
      newRecoveryCode: vi.fn().mockResolvedValue("ABCD-EFGH"),
      privacy: vi.fn().mockResolvedValue({
        locks: [lock("own", true), lock("lost", false)],
        requests: [],
        isRefused: false,
      }),
    },
  });
  await flushPromises();
  await wrapper.get('[data-testid="sync-remove-lock"]').trigger("click");
  await flushPromises();
  expect(inBody("private-mode")?.textContent).toContain(
    "current recovery code stops working",
  );
  inBody("private-mode-continue")?.click();
  await flushPromises();
  inBody("private-mode-saved")?.click();
  await flushPromises();
  const input = document.querySelector<HTMLInputElement>("#private-mode-code")!;
  input.value = "abcd efgh";
  input.dispatchEvent(new Event("input"));
  await flushPromises();
  document
    .querySelector("#private-mode-confirm")!
    .dispatchEvent(new Event("submit", { cancelable: true }));
  await flushPromises();
  expect(removeDevice).toHaveBeenCalledWith({
    lockId: "lost",
    typed: "abcd efgh",
  });
  wrapper.unmount();
});

it("turns private mode on only with the code typed back", async () => {
  const makePrivate = vi.fn().mockResolvedValue({ ok: true });
  const { wrapper } = mountSync(PrivateModeDialog, {
    api: {
      makePrivate,
      newRecoveryCode: vi.fn().mockResolvedValue("ABCD-EFGH"),
    },
  });
  await wrapper.setProps({ open: true });
  await flushPromises();
  inBody("private-mode-continue")?.click();
  await flushPromises();
  expect(inBody("recovery-code")?.textContent?.trim()).toBe("ABCD-EFGH");
  inBody("private-mode-saved")?.click();
  await flushPromises();
  const input = document.querySelector<HTMLInputElement>("#private-mode-code")!;
  const submit = async (value: string) => {
    input.value = value;
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    document
      .querySelector("#private-mode-confirm")!
      .dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
  };
  await submit("ABCD-EFGX");
  expect(makePrivate).not.toHaveBeenCalled();
  await submit("abcd efgh");
  expect(makePrivate).toHaveBeenCalledWith("abcd efgh");
  wrapper.unmount();
});

describe("sync settings on the machine in the cloud", () => {
  const cloud = (change = {}) => ({
    isSignedIn: false,
    status: syncStatus({ isCloud: true, keyMode: "private", ...change }),
  });

  it("downloads a project without asking for a folder, and deletes none", async () => {
    const addWorkspace = vi
      .fn()
      .mockResolvedValue({ ok: false, problem: "failed" });
    const { wrapper } = mountSync(SyncSettings, {
      ...cloud({ keyMode: "managed" }),
      api: {
        addWorkspace,
        cloudWorkspaces: vi.fn().mockResolvedValue({
          ok: true,
          workspaces: [
            { id: "w1", name: "Notes", folders: 1, bytes: 1, updatedAt: 1 },
          ],
        }),
      },
    });
    await flushPromises();
    expect(wrapper.find('[data-testid="sync-sign-in"]').exists()).toBe(false);
    expect(
      wrapper.find('[data-testid="cloud-workspace-delete"]').exists(),
    ).toBe(false);
    expect(wrapper.find('[data-testid="private-mode-open"]').exists()).toBe(
      false,
    );
    await wrapper.get('[data-testid="cloud-workspace-open"]').trigger("click");
    expect(addWorkspace).toHaveBeenCalledWith({ workspaceId: "w1" });
    wrapper.unmount();
  });

  it("unlocks in a browser, and says who can read the content then", async () => {
    const unlock = vi.fn().mockResolvedValue({ ok: true });
    const { wrapper } = mountSync(SyncSettings, {
      ...cloud({ isLocked: true }),
      api: { unlock, privacy: vi.fn().mockResolvedValue(undefined) },
    });
    window.pine.runtime = "web";
    await flushPromises();
    expect(wrapper.get('[data-testid="sync-cloud-notice"]').text()).toContain(
      "can read your projects and settings",
    );
    await wrapper.get("#sync-recovery-code").setValue("ABCD");
    await wrapper.get("form").trigger("submit");
    expect(unlock).toHaveBeenCalledWith("ABCD");
    wrapper.unmount();
  });

  it("leaves private mode to the person's own devices", async () => {
    const { wrapper } = mountSync(SyncSettings, cloud());
    await flushPromises();
    expect(wrapper.get('[data-testid="sync-cloud-privacy"]').text()).toContain(
      "managed on your own devices",
    );
    expect(wrapper.find('[data-testid="sync-remove-lock"]').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });
});

it("lets Pine Cloud open a private account", async () => {
  const { wrapper, store } = mountSync(SyncSettings, {
    status: syncStatus({ keyMode: "private" }),
    api: { privacy: vi.fn().mockResolvedValue(undefined) },
  });
  await flushPromises();
  expect(inBody("cloud-unlock")).toBeNull();
  const unlockCloud = vi.fn().mockResolvedValue({ ok: true });
  Object.assign(window.pine, { deviceConversations: { unlockCloud } });
  useDeviceConversationsStore().devices = [
    {
      deviceId: "pine-cloud",
      kind: "cloud",
      cloud: { state: "asleep", isLocked: true },
    } as never,
  ];
  await flushPromises();
  expect(inBody("cloud-unlock")!.textContent).toContain("can read your synced");
  await wrapper.get('[data-testid="cloud-unlock"] button').trigger("click");
  expect(unlockCloud).toHaveBeenCalledOnce();
  // This device has no key to give.
  store.status = syncStatus({ keyMode: "private", isLocked: true });
  await flushPromises();
  expect(inBody("cloud-unlock")).toBeNull();
});
