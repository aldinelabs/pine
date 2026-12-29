import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { useCloudFeaturesStore } from "../cloudFeatures";

let tell: (isOn: boolean) => void;
function pine(isOn: () => Promise<boolean>): void {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      cloudFeatures: {
        isOn,
        onChanged: (listener: typeof tell) => {
          tell = listener;
          return () => undefined;
        },
      },
    },
  });
}

beforeEach(() => setActivePinia(createPinia()));

it("is off until Pine says otherwise, and follows it", async () => {
  const isOn = vi.fn(() => Promise.resolve(true));
  pine(isOn);
  const store = useCloudFeaturesStore();
  expect(store.isOn).toBe(false);
  await Promise.all([store.connect(), store.connect()]);
  expect(isOn).toHaveBeenCalledOnce();
  expect(store.isOn).toBe(true);
  tell(false);
  expect(store.isOn).toBe(false);
});

it("does not let a late first answer undo a change", async () => {
  let answer: (isOn: boolean) => void = () => undefined;
  pine(() => new Promise((resolve) => (answer = resolve)));
  const store = useCloudFeaturesStore();
  const connected = store.connect();
  tell(false);
  answer(true);
  await connected;
  expect(store.isOn).toBe(false);
});

it("is off with an older Pine and when asking fails", async () => {
  pine(() => Promise.reject(new Error("unknown channel")));
  const store = useCloudFeaturesStore();
  await store.connect();
  expect(store.isOn).toBe(false);

  setActivePinia(createPinia());
  Object.defineProperty(window, "pine", { configurable: true, value: {} });
  await useCloudFeaturesStore().connect();
  expect(useCloudFeaturesStore().isOn).toBe(false);
});
