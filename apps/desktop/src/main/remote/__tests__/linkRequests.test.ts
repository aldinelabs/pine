// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LinkRequests } from "../linkRequests";

const onChange = vi.fn();
let requests: LinkRequests;

beforeEach(() => {
  vi.useFakeTimers();
  onChange.mockReset();
  requests = new LinkRequests({ onChange, timeoutMs: 1_000 });
});
afterEach(() => vi.useRealTimers());

const ask = (deviceId: string, code = "123456") => {
  const session = `${deviceId}-session`;
  const begun = requests.begin(deviceId, session);
  return begun
    ? requests.ask(session, { name: deviceId, kind: "desktop", code })
    : undefined;
};

it("goes by the first answer", async () => {
  const answer = ask("a");
  const [{ id }] = requests.list();
  requests.answer(id, true);
  requests.answer(id, false);
  await expect(answer).resolves.toBe("allowed");
  expect(requests.list()).toEqual([]);
  expect(onChange).toHaveBeenCalledTimes(2);
});

it("declines what nobody answers", async () => {
  const answer = ask("a");
  await vi.advanceTimersByTimeAsync(1_000);
  await expect(answer).resolves.toBe("declined");
});

it("shows nothing until the device has revealed its nonce", async () => {
  const revealed = requests.begin("a", "one");
  expect(requests.list()).toEqual([]);
  requests.reveal("other", "wrong");
  requests.reveal("one", "nonce");
  await expect(revealed).resolves.toBe("nonce");
  requests.drop("one");
  await expect(
    requests.ask("one", { name: "a", kind: "desktop", code: "1" }),
  ).resolves.toBe("gone");
  expect(onChange).not.toHaveBeenCalled();
});

it("does not wait long for a device that reveals nothing", async () => {
  const revealed = requests.begin("a", "one");
  expect(requests.begin("b", "two")).toBeUndefined();
  await vi.advanceTimersByTimeAsync(15_000);
  await expect(revealed).resolves.toBeUndefined();
  expect(requests.begin("b", "two")).toBeDefined();
});

it("asks about one device at a time", async () => {
  const first = ask("a");
  expect(ask("b")).toBeUndefined();
  void ask("a");
  await expect(first).resolves.toBe("gone");
  expect(requests.list()).toMatchObject([{ name: "a" }]);
  requests.withdraw("a-session");
  expect(requests.list()).toEqual([]);
  expect(ask("b")).toBeDefined();
});

it("allows by the digits", async () => {
  const answer = ask("a", "000001");
  expect(requests.allowCode("999999")).toBeUndefined();
  expect(requests.allowCode("000001")).toMatchObject({ name: "a" });
  await expect(answer).resolves.toBe("allowed");
});

it("stops asking after a few tries, until a while has passed", async () => {
  for (let tries = 0; tries < 5; tries += 1) {
    expect(requests.begin(`device-${tries}`, "one")).toBeDefined();
    requests.drop("one");
  }
  expect(ask("a")).toBeUndefined();
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(ask("a")).toBeDefined();
});

it("counts anew once someone agreed", () => {
  for (let tries = 0; tries < 9; tries += 1) {
    expect(ask("a")).toBeDefined();
    if (tries === 4) requests.answer(requests.list()[0].id, true);
  }
});
