import path from "node:path";
import {
  BrowserWindow,
  Menu,
  nativeImage,
  nativeTheme,
  Tray,
  type MenuItemConstructorOptions,
} from "electron";
import { supportsBackgroundMode } from "../../shared/background";
import {
  shouldHideOnClose,
  trayGlyph,
  trayMenu,
  type TrayAction,
  type TrayState,
} from "../background";
import { isChineseLocale } from "./attention";

interface DesktopBackgroundOptions {
  /** Where the tray glyphs live. */
  iconDirectory: string;
  /** Pine's own windows, without the quick composer's. */
  appWindows(): BrowserWindow[];
  /**
   * Whether a window may close for real while another is put away: one the
   * quick composer opened, with none of its sessions working.
   */
  canDiscard(window: BrowserWindow): boolean;
  /** Shows Pine's windows, opening one when there is none. */
  open(): void;
  quit(): void;
  toggleQuickComposer(): void;
  toggleWebAccess(): void;
  toggleRelayRemote(): void;
  /** Pauses or resumes WeChat remote. */
  toggleWeChat(): void;
  /** Flips "Keep the computer awake while remote control is on". */
  toggleKeepAwake(): void;
  /** Opens Pine's preferences at the Remote Control section. */
  manageRemote(): void;
  /** Restarts Pine as another user. */
  switchUser(userId: string): void;
  state(): TrayState;
}

/**
 * Pine living on after its window closes: a tray icon (menu bar on macOS,
 * notification area on Windows) and closing the last window hiding it. The
 * macOS Dock icon stays, with its running dot, as long as Pine runs.
 */
export class DesktopBackground {
  private tray: Tray | null = null;
  private quitting = false;
  /** Windows closing put away, the first one first. */
  private readonly concealed = new Set<BrowserWindow>();
  /** Put-away windows being closed for real. */
  private readonly discarded = new WeakSet<BrowserWindow>();

  constructor(private readonly options: DesktopBackgroundOptions) {
    nativeTheme.on("updated", () => this.refreshIcon());
  }

  /** The preference as applied, for the settings page. */
  get enabled(): boolean {
    return this.tray !== null;
  }

  /** Whether closing the last window keeps Pine running. */
  get active(): boolean {
    return this.enabled;
  }

  /** Applies the saved preference once the app is ready. */
  start(enabled: boolean): void {
    this.apply(enabled);
  }

  apply(enabled: boolean): boolean {
    const wanted = enabled && supportsBackgroundMode(process.platform);
    if (wanted && !this.tray) this.createTray();
    if (!wanted && this.tray) this.destroyTray();
    // A hidden window has nobody to reopen it once the tray is gone.
    if (!this.active) this.showHiddenWindows();
    return this.active;
  }

  /** From `before-quit` once the quit is going ahead. */
  markQuitting(): void {
    this.quitting = true;
  }

  /** A cancelled quit leaves Pine running as it was. */
  cancelQuitting(): void {
    this.quitting = false;
  }

  /** Hides the last visible window instead of closing it. */
  watch(window: BrowserWindow, isAuxiliary: () => boolean): void {
    window.on("close", (event) => {
      // Any other close goes through: a window that refuses to close while
      // quitting cancels the quit, leaving Pine running in the tray.
      if (
        isAuxiliary() ||
        this.discarded.has(window) ||
        !shouldHideOnClose({
          active: this.active,
          quitting: this.quitting,
          visibleAppWindows: this.visibleWindows().length,
        })
      )
        return;
      // Another window is already put away to come back to, so a quick
      // composer's does not pile up beside it.
      if (
        this.concealedWindows().some((other) => other !== window) &&
        this.options.canDiscard(window)
      )
        return;
      event.preventDefault();
      this.hide(window);
    });
    // Windows closes every window at logoff; hiding would hold it up.
    window.on("session-end", () => this.markQuitting());
    window.once("closed", () => this.concealed.delete(window));
  }

  /**
   * Brings back what hiding put away. Quick composer windows put away while
   * their sessions worked, and done by now, are closed for real instead when
   * another window comes back; their sessions stay in the list.
   */
  showHiddenWindows(): boolean {
    const concealed = this.concealedWindows();
    const main =
      concealed.find((window) => !this.options.canDiscard(window)) ??
      concealed[0];
    for (const window of concealed) {
      if (window === main || !this.options.canDiscard(window)) continue;
      this.discarded.add(window);
      window.close();
    }
    const hidden = this.options
      .appWindows()
      .filter(
        (window) =>
          !this.discarded.has(window) &&
          !window.isVisible() &&
          !window.isMinimized(),
      );
    for (const window of hidden) window.show();
    this.concealed.clear();
    (main ?? hidden.at(-1))?.focus();
    return hidden.length > 0;
  }

  /** What closing put away and nothing has shown again since. */
  private concealedWindows(): BrowserWindow[] {
    for (const window of this.concealed)
      if (window.isDestroyed() || window.isVisible())
        this.concealed.delete(window);
    return [...this.concealed];
  }

  /** The windows a person can see, not the ones hiding in the tray. */
  visibleWindows(): BrowserWindow[] {
    return this.options
      .appWindows()
      .filter((window) => window.isVisible() || window.isMinimized());
  }

  dispose(): void {
    this.destroyTray();
  }

  private hide(window: BrowserWindow): void {
    const conceal = () => {
      if (window.isDestroyed()) return;
      // The Dock icon stays: Pine is still running, and clicking it reopens
      // the window.
      window.hide();
      // Added anew, so a window closed again goes to the end.
      this.concealed.delete(window);
      this.concealed.add(window);
    };
    // Hiding a native fullscreen window leaves its Space behind.
    if (window.isFullScreen()) {
      window.once("leave-full-screen", conceal);
      window.setFullScreen(false);
    } else conceal();
  }

  private createTray(): void {
    try {
      const tray = new Tray(this.icon());
      tray.setToolTip("Pine");
      // Windows opens Pine on a plain click and keeps the menu for the right
      // button; macOS has no such split, so both open the menu.
      tray.on("click", () => {
        if (process.platform === "win32") this.options.open();
        else this.popUpMenu();
      });
      tray.on("right-click", () => this.popUpMenu());
      this.tray = tray;
    } catch (error) {
      // No tray to return from means a hidden window would be lost.
      console.error("Failed to create the tray icon.", error);
      this.tray = null;
    }
  }

  private destroyTray(): void {
    this.tray?.destroy();
    this.tray = null;
  }

  private icon(): Electron.NativeImage {
    const glyph = trayGlyph(
      process.platform,
      nativeTheme.shouldUseDarkColorsForSystemIntegratedUI,
    );
    // The `@2x` file beside it serves high-density screens.
    return nativeImage.createFromPath(
      path.join(this.options.iconDirectory, `${glyph}.png`),
    );
  }

  private refreshIcon(): void {
    this.tray?.setImage(this.icon());
  }

  private popUpMenu(): void {
    if (!this.tray) return;
    const handlers: Record<TrayAction, () => void> = {
      open: () => this.options.open(),
      "quick-composer": () => this.options.toggleQuickComposer(),
      "toggle-web-access": () => this.options.toggleWebAccess(),
      "toggle-relay-remote": () => this.options.toggleRelayRemote(),
      "toggle-wechat": () => this.options.toggleWeChat(),
      "toggle-keep-awake": () => this.options.toggleKeepAwake(),
      "manage-remote": () => this.options.manageRemote(),
      quit: () => this.options.quit(),
    };
    const template = trayMenu(this.options.state(), isChineseLocale()).map(
      (entry): MenuItemConstructorOptions => {
        if (entry.type === "separator") return { type: "separator" };
        if (entry.type === "toggle")
          return {
            label: entry.label,
            type: "checkbox",
            checked: entry.checked,
            enabled: entry.enabled,
            click: handlers[entry.action],
          };
        if (entry.type === "status")
          return { label: entry.label, enabled: false };
        if (entry.type === "user")
          return {
            label: entry.label,
            type: "radio",
            checked: entry.current,
            click: () => {
              if (!entry.current) this.options.switchUser(entry.userId);
            },
          };
        return { label: entry.label, click: handlers[entry.action] };
      },
    );
    this.tray.popUpContextMenu(Menu.buildFromTemplate(template));
  }
}
