import type { BrowserWindow, Rectangle } from "electron";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const workArea = vi.hoisted(() => ({ x: 0, y: 0, width: 2560, height: 1000 }));
vi.mock("electron", () => ({
  screen: { getDisplayMatching: () => ({ workArea }) },
}));

import { commitWindowResize, planWindowResize } from "../windowExpansion";

function fakeWindow(width: number) {
  let bounds: Rectangle = { x: 0, y: 0, width, height: 840 };
  let maximized = false;
  const listeners = new Map<string, () => void>();
  const window = {
    isDestroyed: () => false,
    isMaximized: () => maximized,
    isFullScreen: () => false,
    isResizable: () => true,
    getBounds: () => bounds,
    setBounds: (next: Rectangle) => (bounds = next),
    getMinimumSize: () => [400, 400],
    on: (name: string, listener: () => void) => listeners.set(name, listener),
  } as unknown as BrowserWindow;
  return {
    async resize(request: Parameters<typeof planWindowResize>[1]) {
      const change = planWindowResize(window, request);
      const done = commitWindowResize(window);
      await vi.advanceTimersByTimeAsync(600);
      await done;
      return change;
    },
    width: () => bounds.width,
    maximize: () => (maximized = true),
    async restore() {
      maximized = false;
      listeners.get("unmaximize")?.();
      await vi.advanceTimersByTimeAsync(700);
    },
  };
}

const open = { kind: "set-workbench", open: true, width: 400 } as const;
const close = (width: number) =>
  ({ kind: "set-workbench", open: false, width, usualWidth: 400 }) as const;
const resize = (from: number, to: number, spare: number) =>
  ({ kind: "resize-workbench", from, to, usualWidth: 400, spare }) as const;

beforeEach(() => {
  vi.useFakeTimers();
  workArea.width = 2560;
});
afterEach(() => vi.useRealTimers());

it("grows and shrinks the window with the column", async () => {
  const window = fakeWindow(1120);
  await window.resize(open);
  expect(await window.resize(resize(400, 720, 384))).toBe(320);
  expect(window.width()).toBe(1840);
  expect(await window.resize(resize(720, 400, 64))).toBe(-320);
  await window.resize(resize(400, 720, 384));
  await window.resize(close(720));
  expect(window.width()).toBe(1120);
});

it("gives the conversation back what it lent, however often", async () => {
  workArea.width = 1600;
  const window = fakeWindow(1120);
  await window.resize(open);
  for (let round = 0; round < 3; round += 1) {
    expect(await window.resize(resize(400, 720, 384))).toBe(80);
    expect(await window.resize(resize(720, 400, 144))).toBe(-80);
    expect(window.width()).toBe(1520);
  }
  await window.resize(resize(400, 720, 384));
  await window.resize(close(720));
  expect(window.width()).toBe(1120);
});

it("counts only the width the column reached on a small screen", async () => {
  workArea.width = 1440;
  const window = fakeWindow(1340);
  // The conversation can spare 200, so the column stops at 700.
  expect(await window.resize(resize(400, 720, 200))).toBe(100);
  expect(await window.resize(resize(700, 400, 0))).toBe(-100);
  expect(window.width()).toBe(1340);
});

it("opens wide and gives all of it back on a small screen", async () => {
  workArea.width = 1600;
  const window = fakeWindow(1120);
  await window.resize({ ...open, width: 720, usualWidth: 400, spare: 384 });
  expect(window.width()).toBe(1600);
  await window.resize(close(720));
  expect(window.width()).toBe(1120);
});

it("leaves a maximized window's restored size alone when widening", async () => {
  const window = fakeWindow(1120);
  await window.resize(open);
  window.maximize();
  expect(await window.resize(resize(400, 720, 1000))).toBe(0);
  expect(await window.resize(resize(720, 400, 680))).toBe(0);
  await window.restore();
  expect(window.width()).toBe(1520);
});

it("gives a window's extra width back once it is restored", async () => {
  const window = fakeWindow(1120);
  await window.resize(open);
  await window.resize(resize(400, 720, 384));
  window.maximize();
  expect(await window.resize(resize(720, 400, 1000))).toBe(0);
  await window.restore();
  expect(window.width()).toBe(1520);
});

it("closes a workbench opened wide while maximized without a trace", async () => {
  const window = fakeWindow(1120);
  window.maximize();
  await window.resize({ ...open, width: 720, usualWidth: 400, spare: 1500 });
  await window.resize(close(720));
  await window.restore();
  expect(window.width()).toBe(1120);
});
