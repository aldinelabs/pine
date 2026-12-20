export interface QuitSequenceOptions {
  /** Whether there is anything to stop; nothing is before Pine has started. */
  started(): boolean;
  /** Asks the user if quitting cuts something off; false keeps Pine running. */
  confirm(): Promise<boolean>;
  /** Stops Pine's work and the processes it started. */
  stop(): Promise<void>;
  /** The quit goes ahead: windows close for real from here. */
  leaving(): void;
  quit(): void;
}

/**
 * The way every quit goes, whether from the menu, the Dock, an update or a
 * switch of user: ask, stop what Pine runs, then let the app end. A failure
 * to stop never keeps Pine open.
 */
export class QuitSequence {
  private stopped = false;
  private running: Promise<void> | undefined;
  /** The user agreed beforehand, as by restarting into an update. */
  agreed = false;

  constructor(private readonly options: QuitSequenceOptions) {}

  /** From `before-quit`. */
  beforeQuit(event: { preventDefault(): void }): void {
    if (this.stopped || !this.options.started()) {
      this.options.leaving();
      return;
    }
    event.preventDefault();
    this.running ??= this.ask().finally(() => {
      this.running = undefined;
    });
  }

  /** The system is shutting down: the next quit goes straight through. */
  letGo(): void {
    this.stopped = true;
    this.options.leaving();
  }

  /** Quits without asking: the user has agreed already. */
  async leave(): Promise<void> {
    this.options.leaving();
    // Electron forgets it is quitting when the app is told to quit again while
    // it still hands out the `before-quit` held back here, which a quick stop
    // would do: the windows would go and the process stay.
    await new Promise((resolve) => setTimeout(resolve));
    try {
      await this.options.stop();
    } catch (error) {
      console.error("Pine could not stop everything before quitting.", error);
    }
    this.stopped = true;
    this.options.quit();
  }

  private async ask(): Promise<void> {
    if (this.agreed || (await this.options.confirm())) await this.leave();
  }
}
