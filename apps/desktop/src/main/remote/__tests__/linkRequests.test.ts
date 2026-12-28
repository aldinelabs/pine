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

const ask = (deviceId: string, code = "123456") =>
  requests.ask({
    deviceId,
    session: `${deviceId}-session`,
    name: deviceId,
    kind: "desktop",
    code,
  });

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

it("keeps only a device's newest question", async () => {
  const first = ask("a");
  void ask("a");
  await expect(first).resolves.toBe("gone");
  expect(requests.list()).toHaveLength(1);
  requests.withdraw("a-session");
  expect(requests.list()).toEqual([]);
});

it("allows by the digits, unless two devices show the same", async () => {
  const answer = ask("a", "000001");
  void ask("b", "000002");
  void ask("c", "000002");
  expect(requests.allowCode("999999")).toBeUndefined();
  expect(requests.allowCode("000002")).toBeUndefined();
  expect(requests.allowCode("000001")).toMatchObject({ name: "a" });
  await expect(answer).resolves.toBe("allowed");
});

it("turns down more questions than anyone would ask at once", async () => {
  for (const id of ["a", "b", "c", "d", "e"]) void ask(id);
  await expect(ask("f")).resolves.toBe("declined");
});
