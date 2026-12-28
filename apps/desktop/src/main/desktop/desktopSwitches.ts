import { BrowserWindow, ipcMain } from "electron";
import { z } from "zod";
import {
  DESKTOP_SWITCH_CHANGED_CHANNEL,
  DESKTOP_SWITCHES,
  GET_DESKTOP_SWITCH_CHANNEL,
  SET_DESKTOP_SWITCH_CHANNEL,
  type DesktopSwitch,
  type DesktopSwitchState,
} from "../../shared/desktopSwitches";

const NameSchema = z.enum(DESKTOP_SWITCHES);
const StateSchema = z.object({ name: NameSchema, enabled: z.boolean() });

/** The switches of `shared/desktopSwitches`, as saved, and their IPC. */
export class DesktopSwitches {
  private readonly off = new Set<DesktopSwitch>();

  constructor(
    private readonly write: (state: DesktopSwitchState) => Promise<void>,
    /** A switch may have been turned; what follows it looks again. */
    private readonly applied: () => void,
  ) {}

  /** Takes over what was saved, once the settings are read. */
  start(saved: Partial<Record<DesktopSwitch, boolean>>): void {
    for (const name of DESKTOP_SWITCHES)
      this.apply({ name, enabled: saved[name] ?? true });
  }

  isOn(name: DesktopSwitch): boolean {
    return !this.off.has(name);
  }

  /** Saves the switch first, then applies it and tells every window. */
  async set(state: DesktopSwitchState): Promise<boolean> {
    await this.write(state);
    this.apply(state);
    for (const window of BrowserWindow.getAllWindows())
      if (!window.isDestroyed())
        window.webContents.send(DESKTOP_SWITCH_CHANGED_CHANNEL, state);
    return state.enabled;
  }

  registerIpc(): void {
    ipcMain.handle(GET_DESKTOP_SWITCH_CHANNEL, (_event, name: unknown) =>
      this.isOn(NameSchema.parse(name)),
    );
    ipcMain.handle(SET_DESKTOP_SWITCH_CHANNEL, (_event, state: unknown) =>
      this.set(StateSchema.parse(state)),
    );
  }

  private apply({ name, enabled }: DesktopSwitchState): void {
    if (enabled) this.off.delete(name);
    else this.off.add(name);
    this.applied();
  }
}
