/**
 * Holds the computer awake while an agent works, as long as the setting is
 * on: a computer asleep cuts off its agents. Separate from the one for
 * remote control, which holds a blocker of its own.
 */
export class WorkKeepAwake {
  private working = false;

  constructor(
    private readonly options: {
      isOn(): boolean;
      /** Holds or releases the system sleep blocker; must be idempotent. */
      block(on: boolean): void;
    },
  ) {}

  setWorking(working: boolean): void {
    this.working = working;
    this.refresh();
  }

  /** Follows the setting, also in the middle of the work. */
  refresh(): void {
    this.options.block(this.working && this.options.isOn());
  }
}
