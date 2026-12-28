import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Switch } from "@/components/ui/switch";
import PrivateModeDialog from "../PrivateModeDialog.vue";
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
    expect(wrapper.find('[data-testid="sync-lock"] button').exists()).toBe(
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
