import type { BrowserWindow } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "../../../shared/projects";
import type { PineCore } from "../../core/pineCore";
import type { QuickComposerWindows } from "../../quickComposer";
import type { DesktopWindows } from "../windows";

const created = vi.hoisted((): { windows?: unknown } => ({}));

vi.mock("electron", () => ({
  BrowserWindow: class {},
  globalShortcut: {},
  ipcMain: {},
  shell: {},
  systemPreferences: {},
}));
const captureAppContext = vi.hoisted(() => vi.fn());
const frontmostApp = vi.hoisted(() => vi.fn(() => ({ pid: 1 })));
vi.mock("../../appContext", () => ({ captureAppContext, frontmostApp }));
vi.mock("../../sidebarGlass", () => ({ windowCornerRadius: vi.fn() }));
vi.mock("../../quickComposer", () => ({
  QuickComposerController: class {
    constructor(windows: unknown) {
      created.windows = windows;
    }
  },
}));

import { DesktopQuickComposer } from "../quickComposer";

const projectId = "22222222-2222-4222-8222-222222222222";

function fakeWindow(id: number, state: { visible?: boolean } = {}) {
  return {
    webContents: { id },
    isDestroyed: () => false,
    isFocused: () => false,
    isVisible: () => state.visible ?? false,
  } as unknown as BrowserWindow;
}

describe("the window a quick composer message goes to", () => {
  let windows: BrowserWindow[];
  let loaded: number[];
  let projectOwner: number | undefined;
  let composer: DesktopQuickComposer;
  let captures: boolean;
  const target = (project: string, background: boolean) =>
    (created.windows as QuickComposerWindows).ownerWindow?.(
      project,
      background,
    );

  beforeEach(() => {
    windows = [];
    loaded = [];
    projectOwner = undefined;
    captures = true;
    frontmostApp.mockClear();
    composer = new DesktopQuickComposer({
      core: () =>
        ({
          projectsRoot: "/projects",
          runtimes: {
            ownerOfProject: () => projectOwner,
            projectIdsOf: (id: number) =>
              loaded.includes(id) ? [TEMPORARY_WORKSPACE_PROJECT_ID] : [],
          },
        }) as unknown as PineCore,
      windows: {
        create: () => fakeWindow(99),
      } as unknown as DesktopWindows,
      windowForClient: (id) =>
        windows.find((window) => window.webContents.id === id),
      appWindows: () => windows,
      focus: vi.fn(),
      capturesContext: () => captures,
      watchReply: vi.fn(),
    });
  });

  it("is an open one in the background, on screen before hidden", () => {
    const hidden = fakeWindow(1);
    const visible = fakeWindow(2, { visible: true });
    windows = [hidden, visible];
    loaded = [1, 2];

    expect(target(TEMPORARY_WORKSPACE_PROJECT_ID, true)).toBe(visible);
    expect(target(projectId, true)).toBe(visible);
    windows = [hidden];
    expect(target(TEMPORARY_WORKSPACE_PROJECT_ID, true)).toBe(hidden);
  });

  it("is a new one in the background while no page has loaded", () => {
    windows = [fakeWindow(1, { visible: true })];
    expect(target(TEMPORARY_WORKSPACE_PROJECT_ID, true)).toBeNull();
  });

  it("is a new one for an ordinary No Project message", () => {
    windows = [fakeWindow(1, { visible: true })];
    loaded = [1];
    expect(target(TEMPORARY_WORKSPACE_PROJECT_ID, false)).toBeNull();
  });

  it("is the one that holds the project, however it was sent", () => {
    const holder = fakeWindow(1);
    windows = [holder, fakeWindow(2, { visible: true })];
    loaded = [1, 2];
    projectOwner = 1;
    expect(target(projectId, true)).toBe(holder);
    expect(target(projectId, false)).toBe(holder);
  });

  it("captures the app in front only while that is on", () => {
    const capture = () =>
      (created.windows as QuickComposerWindows).captureContext?.();
    void capture()?.();
    expect(captureAppContext).toHaveBeenCalledOnce();

    // Off, it does not even look which app that is.
    captures = false;
    frontmostApp.mockClear();
    expect(capture()).toBeNull();
    expect(frontmostApp).not.toHaveBeenCalled();

    captures = true;
    expect(capture()).toBeTypeOf("function");
  });

  it("remembers which windows it opened", () => {
    const opened = (
      created.windows as QuickComposerWindows
    ).createHandoffWindow({ x: 0, y: 0, width: 1, height: 1 });
    expect(composer.hasOpened(opened)).toBe(true);
    expect(composer.hasOpened(fakeWindow(1))).toBe(false);
  });
});
