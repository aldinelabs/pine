import { expect, it } from "vitest";
import { WaitingLine } from "../waitingLine";

const settle = () => new Promise((resolve) => setTimeout(resolve));

it("lets in as many as the limit allows, in the order they came", async () => {
  let limit = 1;
  const line = new WaitingLine(() => limit);
  const inside: string[] = [];
  const enter = (name: string) =>
    line.enter().then((leave) => {
      inside.push(name);
      return leave;
    });
  const a = enter("a");
  const b = enter("b");
  void enter("c");
  void enter("d");
  await settle();
  expect(inside).toEqual(["a"]);

  const leaveA = await a;
  leaveA();
  leaveA();
  await settle();
  expect(inside).toEqual(["a", "b"]);

  limit = 2;
  line.advance();
  await settle();
  expect(inside).toEqual(["a", "b", "c"]);
  (await b)();
  await settle();
  expect(inside).toEqual(["a", "b", "c", "d"]);
});

it("forgets who stopped waiting", async () => {
  const line = new WaitingLine(() => 1);
  const leave = await line.enter();
  const stop = new AbortController();
  const stopped = line.enter(stop.signal);
  const next = line.enter();
  stop.abort();
  await expect(stopped).rejects.toThrow("stopped");
  leave();
  (await next)();
  expect(line.isFull).toBe(false);
  await expect(line.enter(stop.signal)).rejects.toThrow();
  expect(line.isFull).toBe(false);
});

it("has no limit while none is known", async () => {
  const line = new WaitingLine(() => undefined);
  await Promise.all(Array.from({ length: 50 }, () => line.enter()));
  expect(line.isFull).toBe(false);
});
