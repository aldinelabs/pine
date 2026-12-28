import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { playOnboardingExit } from "../onboardingExit";

/** Ends when told to, unlike the time it was given. */
let endAnimations: () => void = () => undefined;
const animate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  const finished = new Promise<void>((resolve) => {
    endAnimations = resolve;
  });
  animate.mockReset().mockReturnValue({ finished });
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  document.body.innerHTML = `<section><aside data-exit="left"></aside><div data-exit="right"></div><svg data-exit-logo><path /></svg><div data-exit-maker></div><p data-exit-welcome></p></section>`;
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, "animate");
  document.body.innerHTML = "";
});

const page = () => document.querySelector("section")!;
const outline = () => document.querySelector("path")!.getAttribute("d");

it("lets both sides leave, then the logo come together, then fades", async () => {
  const onFade = vi.fn();
  const done = vi.fn();
  void playOnboardingExit(page(), { withLogo: true, onFade })?.then(done);
  expect(animate).toHaveBeenCalledTimes(2);
  expect(outline()).toBeNull();

  // Late: the logo waits for the sides to be gone.
  await vi.advanceTimersByTimeAsync(800);
  expect(outline()).toBeNull();
  endAnimations();
  await vi.advanceTimersByTimeAsync(300);
  expect(outline()).toMatch(/^M/);
  expect(animate.mock.contexts.slice(2)).toEqual([
    document.querySelector("[data-exit-maker]"),
    document.querySelector("[data-exit-welcome]"),
  ]);

  expect(onFade).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_500);
  expect(onFade).toHaveBeenCalledOnce();
  expect(animate).toHaveBeenCalledTimes(5);
  expect(animate.mock.contexts[4]).toBe(page());
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(320);
  expect(done).toHaveBeenCalledOnce();
});

it("fades right after the sides left without the logo", async () => {
  const done = vi.fn();
  void playOnboardingExit(page(), { withLogo: false })?.then(done);
  endAnimations();
  await vi.advanceTimersByTimeAsync(320);
  expect(outline()).toBeNull();
  expect(done).toHaveBeenCalledOnce();
});

it("goes on in a hidden window, where animations never end", async () => {
  const done = vi.fn();
  void playOnboardingExit(page(), { withLogo: false })?.then(done);
  await vi.advanceTimersByTimeAsync(1_320);
  expect(done).toHaveBeenCalledOnce();
});

it("moves nothing where the page cannot animate", () => {
  Reflect.deleteProperty(Element.prototype, "animate");
  expect(playOnboardingExit(page(), { withLogo: true })).toBeUndefined();
});
