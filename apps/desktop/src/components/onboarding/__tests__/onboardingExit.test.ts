import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { playOnboardingExit } from "../onboardingExit";

const animate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  animate.mockClear();
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  document.body.innerHTML = `<section><aside data-exit="left"></aside><div data-exit="right"></div><svg data-exit-logo><path /></svg></section>`;
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, "animate");
  document.body.innerHTML = "";
});

const page = () => document.querySelector("section")!;
const outline = () => document.querySelector("path")!.getAttribute("d");

it("lets both sides leave, then the logo come together, then fades", async () => {
  const done = vi.fn();
  void playOnboardingExit(page(), { withLogo: true })?.then(done);
  expect(animate).toHaveBeenCalledTimes(2);
  expect(outline()).toBeNull();

  await vi.advanceTimersByTimeAsync(600);
  expect(outline()).toMatch(/^M/);
  expect(animate).toHaveBeenCalledTimes(2);

  await vi.advanceTimersByTimeAsync(1_050);
  expect(animate).toHaveBeenCalledTimes(3);
  expect(animate.mock.contexts[2]).toBe(page());
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(320);
  expect(done).toHaveBeenCalledOnce();
});

it("fades right after the sides left without the logo", async () => {
  const done = vi.fn();
  void playOnboardingExit(page(), { withLogo: false })?.then(done);
  await vi.advanceTimersByTimeAsync(820);
  expect(outline()).toBeNull();
  expect(done).toHaveBeenCalledOnce();
});

it("moves nothing where the page cannot animate", () => {
  Reflect.deleteProperty(Element.prototype, "animate");
  expect(playOnboardingExit(page(), { withLogo: true })).toBeUndefined();
});
