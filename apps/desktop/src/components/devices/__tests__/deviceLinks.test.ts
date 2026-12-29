import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Component } from "vue";
import { createAppI18n } from "@/app/i18n";
import type { AldineAccountStatus } from "@/shared/aldineAccount";
import type { AccountDeviceView } from "@/shared/accountSync";
import type {
  AccountDevicesResult,
  DeviceLinkRequest,
  OpenAccountDeviceRequest,
} from "@/shared/deviceLinks";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import AccountDevicesDialog from "../AccountDevicesDialog.vue";
import DeviceLinkRequestDialog from "../DeviceLinkRequestDialog.vue";

const device = (change: Partial<AccountDeviceView>): AccountDeviceView => ({
  id: "desk",
  name: "Desk",
  kind: "desktop",
  host: { room: "r", signaling: "https://signal.test" },
  createdAt: 1,
  lastSeenAt: Date.UTC(2026, 11, 28),
  isThisDevice: false,
  isPaired: false,
  isOnline: true,
  ...change,
});
const ready = (...devices: AccountDeviceView[]): AccountDevicesResult => ({
  status: "ready",
  devices,
});
const laptop = device({ id: "laptop", name: "Laptop", isThisDevice: true });
const request: DeviceLinkRequest = {
  id: "request",
  name: "Laptop",
  kind: "desktop",
  code: "012345",
};

let wrapper: VueWrapper | undefined;
let changed: (requests: DeviceLinkRequest[]) => void;
const api = {
  requests: vi.fn<() => Promise<DeviceLinkRequest[]>>(),
  answer: vi.fn(() => Promise.resolve()),
  onRequestsChanged: vi.fn((listener: typeof changed) => {
    changed = listener;
    return () => undefined;
  }),
  devices: vi.fn<() => Promise<AccountDevicesResult>>(),
  remove: vi.fn<(id: string) => Promise<AccountDevicesResult>>(),
  open: vi.fn<(request: OpenAccountDeviceRequest) => Promise<void>>(() =>
    Promise.resolve(),
  ),
};

const find = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const text = () => document.body.textContent;
async function click(id: string) {
  find(id)!.click();
  await flushPromises();
}

async function show(
  component: Component,
  status: AldineAccountStatus = { state: "signed-in" },
) {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      deviceLinks: api,
      aldineAccount: {
        status: () => Promise.resolve(status),
        onChanged: () => () => undefined,
      },
    },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  await useAldineAccountStore().connect();
  wrapper = mount(component, {
    attachTo: document.body,
    props: component === AccountDevicesDialog ? { open: true } : {},
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  api.requests.mockResolvedValue([]);
  api.devices.mockResolvedValue(ready(laptop, device({})));
});
afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
  Reflect.deleteProperty(window, "pine");
});

it("lists this device first and opens another in its own window", async () => {
  let answer: (result: AccountDevicesResult) => void = () => undefined;
  api.devices.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await show(AccountDevicesDialog);
  await flushPromises();
  expect(find("account-devices-loading")).not.toBeNull();
  answer(ready(device({}), laptop));
  await flushPromises();
  const rows = [...document.querySelectorAll('[data-testid="account-device"]')];
  expect(rows.map((row) => row.textContent?.trim())).toEqual([
    expect.stringContaining("This device"),
    expect.stringContaining("Online"),
  ]);
  expect(rows[0].querySelector("button")).toBeNull();
  await click("account-device-open");
  const [opened] = api.open.mock.calls[0];
  expect(opened).toMatchObject({ id: "desk", name: "Desk" });
  expect(opened.texts.problems["remote-off"].title).toBe(
    "Remote control is off there",
  );
  expect(JSON.stringify(opened.texts)).not.toContain("deviceLinks.");
  expect(wrapper?.emitted("update:open")).toEqual([[false]]);
});

it("does not open a device that cannot be reached that way", async () => {
  api.devices.mockResolvedValue(
    ready(laptop, device({ host: undefined, isOnline: false })),
  );
  await show(AccountDevicesDialog);
  await flushPromises();
  expect(text()).toContain("Remote control is off there");
  expect(find("account-device-open")).toBeNull();
});

it("asks before it removes a device", async () => {
  api.remove.mockResolvedValue(ready(laptop));
  await show(AccountDevicesDialog);
  await flushPromises();
  await click("account-device-remove");
  expect(text()).toContain("Remove “Desk”?");
  expect(api.remove).not.toHaveBeenCalled();
  await click("account-device-confirm-remove");
  expect(api.remove).toHaveBeenCalledWith("desk");
  expect(text()).toContain("No other devices yet.");
});

it("says when this computer was removed", async () => {
  api.devices.mockResolvedValue(ready(device({})));
  await show(AccountDevicesDialog);
  await flushPromises();
  expect(find("account-devices-not-listed")).not.toBeNull();
});

it("says when the list cannot be read, and reads it again", async () => {
  api.devices.mockResolvedValueOnce({ status: "failed" });
  await show(AccountDevicesDialog);
  await flushPromises();
  find("account-devices-failed")!.querySelector("button")!.click();
  await flushPromises();
  expect(text()).toContain("Desk");
});

it("offers to sign in first", async () => {
  await show(AccountDevicesDialog, { state: "signed-out" });
  await flushPromises();
  expect(find("account-devices-sign-in")).not.toBeNull();
  expect(api.devices).not.toHaveBeenCalled();
});

it("asks whether to allow a device, with the digits it shows", async () => {
  await show(DeviceLinkRequestDialog);
  await flushPromises();
  expect(find("device-link-request")).toBeNull();
  changed([request]);
  await flushPromises();
  expect(text()).toContain("Allow “Laptop” to use this Pine?");
  expect(find("device-link-code")?.textContent?.trim()).toBe("012 345");
  await click("device-link-allow");
  expect(api.answer).toHaveBeenCalledWith({ id: "request", allow: true });
});

it("stops asking once it was answered elsewhere", async () => {
  api.requests.mockResolvedValue([request]);
  await show(DeviceLinkRequestDialog);
  await flushPromises();
  expect(find("device-link-request")).not.toBeNull();
  changed([]);
  await vi.waitFor(() => expect(find("device-link-request")).toBeNull());
  expect(api.answer).not.toHaveBeenCalled();
});

it("lists Pine Cloud with what it does, and does not offer to remove it", async () => {
  const cloud = (state: "asleep" | "awake") =>
    ready(
      laptop,
      device({
        id: "pine-cloud",
        name: "Pine Cloud",
        kind: "cloud",
        host: undefined,
        cloud: { state },
      }),
    );
  api.devices.mockResolvedValue(cloud("asleep"));
  await show(AccountDevicesDialog);
  expect(text()).toContain("Asleep");
  expect(text()).not.toContain("Online");
  expect(find("account-device-remove")).toBeNull();
  await click("account-device-open");
  expect(api.open).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: "pine-cloud", name: "Pine Cloud" }),
  );
  expect(api.open.mock.lastCall![0].texts.connecting.title).toBe(
    "Waking Pine Cloud",
  );
});
