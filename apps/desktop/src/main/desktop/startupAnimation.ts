import {
  BrowserWindow,
  nativeTheme,
  screen,
  systemPreferences,
  type Rectangle,
  type WebContents,
} from "electron";
import {
  canFadeWindows,
  STARTUP_LOGO,
  STARTUP_WINDOW_IN_MS,
} from "../../shared/startupAnimation";
import {
  PROJECT_LIST_WINDOW_SIZE,
  TRANSPARENT_WINDOW_BACKGROUND,
} from "../../shared/window";
import {
  playStartupLogo,
  startupLogoArgs,
} from "../../components/pine/pineLogoFlight";
import { setWindowAnimates } from "../sidebarGlass";
import { PROJECT_WINDOW_WIDTH } from "../windowExpansion";
import {
  blendStartupLogo,
  offsetStartupLogo,
  pageCall,
  readSplashColor,
  startupLogoHtml,
  STARTUP_LOGO_WINDOW_SIZE,
} from "./startupLogoPage";
import { showWindow } from "./windowFade";

/** A logo still waiting for its window after this leaves the screen. */
const LOGO_LIMIT_MS = 30_000;

interface Point {
  x: number;
  y: number;
}

function clamp(start: number, size: number, from: number, length: number) {
  return Math.max(from, Math.min(start, from + length - size));
}

function centerOf({ x, y, width, height }: Rectangle): Point {
  return { x: x + width / 2, y: y + height / 2 };
}

/**
 * Where the first window opens, decided before it exists so the logo can
 * already stand at its centre: where Electron would put it, inside the area
 * the system lets a window have.
 */
export function startupWindowBounds(
  display: { bounds: Rectangle; workArea: Rectangle },
  platform: NodeJS.Platform,
): Rectangle {
  const { workArea } = display;
  const center = centerOf(platform === "darwin" ? display.bounds : workArea);
  const width = Math.min(PROJECT_WINDOW_WIDTH, workArea.width);
  const height = Math.min(PROJECT_LIST_WINDOW_SIZE.height, workArea.height);
  return {
    x: clamp(
      Math.round(center.x - width / 2),
      width,
      workArea.x,
      workArea.width,
    ),
    y: clamp(
      Math.round(center.y - height / 2),
      height,
      workArea.y,
      workArea.height,
    ),
    width,
    height,
  };
}

/**
 * Where to move a window so the centre of its content meets `center`, as far
 * as the work area lets it.
 */
export function centeredOrigin(
  bounds: Rectangle,
  content: Rectangle,
  center: Point,
  workArea: Rectangle,
): Point {
  const current = centerOf(content);
  return {
    x: clamp(
      Math.round(bounds.x + center.x - current.x),
      bounds.width,
      workArea.x,
      workArea.width,
    ),
    y: clamp(
      Math.round(bounds.y + center.y - current.y),
      bounds.height,
      workArea.y,
      workArea.height,
    ),
  };
}

/** What `DesktopWindows.create` needs to open the window behind the logo. */
export interface StartupWindow {
  bounds: Rectangle;
  /** Called with the window as soon as it exists. */
  opened(window: BrowserWindow): void;
  /** Called once the window has painted its splash. */
  ready(): void;
}

/**
 * The logo's halves flying together on a small transparent window while Pine
 * loads, and the main window fading in behind it. The logo is only ever an
 * extra: without it, or when it fails, the main window shows as soon as it is
 * ready.
 */
export class StartupAnimation implements StartupWindow {
  bounds: Rectangle = { x: 0, y: 0, width: 0, height: 0 };
  private logo: BrowserWindow | null = null;
  /** Also knows the logo while it closes. */
  private readonly own = new WeakSet<BrowserWindow>();
  private center: Point = { x: 0, y: 0 };
  /** When the first frame was drawn. */
  private playedAt: number | undefined;
  private window: BrowserWindow | null = null;
  /** The logo failed or was given up; the window shows without it. */
  private isLogoLost = false;
  private isReady = false;
  /** The window is fading in, or was shown some other way. */
  private isRevealed = false;
  private isIn = false;
  private revealTimer: NodeJS.Timeout | undefined;
  private limitTimer: NodeJS.Timeout | undefined;
  private readonly waiting = new Set<(played: boolean) => void>();

  /**
   * Starts the logo, unless there is nothing to animate: call it only on a
   * start that ends with a window. `enabled` is the user's setting. Returns whether the first window should be
   * opened through this.
   */
  start(enabled: boolean): boolean {
    if (
      !enabled ||
      !canFadeWindows(process.platform) ||
      systemPreferences.getAnimationSettings().prefersReducedMotion
    )
      return false;
    this.bounds = startupWindowBounds(
      screen.getPrimaryDisplay(),
      process.platform,
    );
    this.center = centerOf(this.bounds);
    try {
      this.openLogo();
    } catch (error) {
      this.dropLogo(error);
    }
    return true;
  }

  /** Whether the window is the logo's, not one of the user's. */
  owns(window: BrowserWindow): boolean {
    return this.own.has(window);
  }

  opened(window: BrowserWindow): void {
    this.window = window;
    // Brought forward from the Dock or by a second launch: it is there now.
    window.on("show", () => {
      if (!this.isRevealed) this.finish(false);
    });
    window.once("closed", () => this.finish(false));
    window.on("move", () => this.followWindow());
    window.on("resize", () => this.followWindow());
    if (this.isLogoLost) this.dropLogo();
  }

  ready(): void {
    this.isReady = true;
    if (this.isIn) return;
    // A logo that is not on screen yet would only hold the window back.
    if (this.playedAt === undefined || this.isLogoLost) return this.dropLogo();
    const left = this.playedAt + STARTUP_WINDOW_IN_MS - Date.now();
    this.revealTimer = setTimeout(() => this.reveal(), Math.max(0, left));
  }

  /**
   * Resolves once the window is in: true when the logo handed over to its
   * splash just now, false when the splash has nothing to wait for.
   */
  whenIn(contents: WebContents): Promise<boolean> {
    if (this.isIn || contents !== this.window?.webContents)
      return Promise.resolve(false);
    return new Promise((resolve) => this.waiting.add(resolve));
  }

  /** Takes the logo away when no window will follow it. */
  dispose(): void {
    this.dropLogo();
  }

  private openLogo(): void {
    const size = STARTUP_LOGO_WINDOW_SIZE;
    const { x, y } = this.logoPlace(this.center);
    const logo = new BrowserWindow({
      x,
      y,
      width: size,
      height: size,
      title: "Pine",
      frame: false,
      transparent: true,
      backgroundColor: TRANSPARENT_WINDOW_BACKGROUND,
      hasShadow: false,
      roundedCorners: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
    this.logo = logo;
    this.own.add(logo);
    // Clicks reach whatever is under it.
    logo.setIgnoreMouseEvents(true);
    setWindowAnimates(logo, false);
    logo.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    logo.webContents.on("render-process-gone", (_event, details) => {
      if (this.logo === logo) this.dropLogo(details.reason);
    });
    logo.once("closed", () => {
      if (this.logo === logo) this.dropLogo();
    });
    this.limitTimer = setTimeout(() => this.dropLogo(), LOGO_LIMIT_MS);
    logo.once("ready-to-show", () => void this.play(logo));
    // The system's appearance: Pine's own is only known once it has loaded.
    const html = startupLogoHtml(nativeTheme.shouldUseDarkColors);
    logo
      .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
      .catch((error: unknown) => {
        if (this.logo === logo) this.dropLogo(error);
      });
  }

  private async play(logo: BrowserWindow): Promise<void> {
    if (this.isLogoLost) return;
    try {
      this.placeLogo(this.center);
      logo.showInactive();
      const playedAt: unknown = await logo.webContents.executeJavaScript(
        pageCall(playStartupLogo, startupLogoArgs()),
      );
      this.playedAt = typeof playedAt === "number" ? playedAt : Date.now();
    } catch (error) {
      if (this.logo === logo) this.dropLogo(error);
    }
  }

  /** The logo window's origin, in whole pixels, for a logo centred there. */
  private logoPlace(center: Point): Point {
    return {
      x: Math.floor(center.x - STARTUP_LOGO_WINDOW_SIZE / 2),
      y: Math.floor(center.y - STARTUP_LOGO_WINDOW_SIZE / 2),
    };
  }

  private placeLogo(center: Point): void {
    const logo = this.logo;
    if (!logo || logo.isDestroyed()) return;
    this.center = center;
    const size = STARTUP_LOGO_WINDOW_SIZE;
    const { x, y } = this.logoPlace(center);
    logo.setBounds({ x, y, width: size, height: size });
    // Half a pixel, when the content has an odd size.
    void this.runInLogo(
      pageCall(offsetStartupLogo, {
        x: center.x - size / 2 - x,
        y: center.y - size / 2 - y,
        inset: (size - STARTUP_LOGO.size) / 2,
      }),
    );
  }

  private async runInLogo(source: string): Promise<void> {
    try {
      await this.logo?.webContents.executeJavaScript(source);
    } catch {
      // The logo is gone; `dropLogo` has seen to the window.
    }
  }

  private reveal(): void {
    const window = this.window;
    if (this.isRevealed || !window || window.isDestroyed()) return;
    this.isRevealed = true;
    clearTimeout(this.revealTimer);
    const played = this.logo !== null;
    if (played) {
      this.alignWindow(window);
      void this.blendLogo(window);
    }
    showWindow(window, {
      onShown: () => {
        // The system may have placed it a little differently.
        this.followWindow();
        if (this.logo && !this.logo.isDestroyed()) this.logo.moveTop();
      },
      onIn: () => this.finish(played),
    });
  }

  /**
   * While it loaded, the window may have taken the width of its columns,
   * which moves its centre. It goes to the logo, which stays put.
   */
  private alignWindow(window: BrowserWindow): void {
    try {
      const bounds = window.getBounds();
      const { x, y } = centeredOrigin(
        bounds,
        window.getContentBounds(),
        this.center,
        screen.getDisplayMatching(bounds).workArea,
      );
      if (x !== bounds.x || y !== bounds.y) window.setPosition(x, y);
    } catch (error) {
      console.error("Could not align the window with the logo.", error);
    }
  }

  /** Keeps both logos together if the window moves while it fades in. */
  private followWindow(): void {
    const window = this.window;
    if (!this.isRevealed || this.isIn || !window || window.isDestroyed())
      return;
    const center = centerOf(window.getContentBounds());
    if (center.x !== this.center.x || center.y !== this.center.y)
      this.placeLogo(center);
  }

  /** Pine's own theme may differ from the system's the logo follows. */
  private async blendLogo(window: BrowserWindow): Promise<void> {
    void this.runInLogo(pageCall(blendStartupLogo, null));
    const color: unknown = await window.webContents
      .executeJavaScript(pageCall(readSplashColor))
      .catch(() => null);
    if (typeof color === "string")
      await this.runInLogo(pageCall(blendStartupLogo, color));
  }

  /** Goes on without the logo, whatever happened to it. */
  private dropLogo(error?: unknown): void {
    if (error !== undefined)
      console.error("The startup animation failed.", error);
    clearTimeout(this.limitTimer);
    this.isLogoLost = true;
    const logo = this.logo;
    if (logo && !logo.isDestroyed()) {
      // On Windows, closing the only window would quit Pine, so before the
      // main window exists the logo only hides.
      if (this.window) {
        this.logo = null;
        logo.destroy();
      } else {
        logo.hide();
      }
    }
    if (this.isReady && !this.isIn) this.reveal();
  }

  private finish(played: boolean): void {
    if (this.isIn) return;
    this.isIn = true;
    this.isRevealed = true;
    clearTimeout(this.revealTimer);
    this.dropLogo();
    for (const resolve of this.waiting) resolve(played);
    this.waiting.clear();
  }
}
