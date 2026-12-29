import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import {
  accountFlagValues,
  type AccountFlagValues,
} from "@/shared/accountFlags";
import { useAccountFlagsStore } from "../accountFlags";

const cloud = (isOn: boolean) => accountFlagValues({ cloud: isOn });

let tell: (flags: AccountFlagValues) => void;
function pine(get: () => Promise<AccountFlagValues>): void {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      accountFlags: {
        get,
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
  const get = vi.fn(() => Promise.resolve(cloud(true)));
  pine(get);
  const store = useAccountFlagsStore();
  expect(store.hasCloud).toBe(false);
  await Promise.all([store.connect(), store.connect()]);
  expect(get).toHaveBeenCalledOnce();
  expect(store.hasCloud).toBe(true);
  tell(cloud(false));
  expect(store.hasCloud).toBe(false);
});

it("does not let a late first answer undo a change", async () => {
  let answer: (flags: AccountFlagValues) => void = () => undefined;
  pine(() => new Promise((resolve) => (answer = resolve)));
  const store = useAccountFlagsStore();
  const connected = store.connect();
  tell(cloud(false));
  answer(cloud(true));
  await connected;
  expect(store.hasCloud).toBe(false);
});

it("is off with an older Pine and when asking fails", async () => {
  pine(() => Promise.reject(new Error("unknown channel")));
  const store = useAccountFlagsStore();
  await store.connect();
  expect(store.hasCloud).toBe(false);

  setActivePinia(createPinia());
  Object.defineProperty(window, "pine", { configurable: true, value: {} });
  await useAccountFlagsStore().connect();
  expect(useAccountFlagsStore().hasCloud).toBe(false);
});
