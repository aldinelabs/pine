import { defineStore } from "pinia";
import { shallowRef } from "vue";

/** A message typed after `/new` or `/orchestrator`, for another tab to send. */
export interface CommandMessage {
  text: string;
  /** For the Orchestrator's tab rather than a new draft. */
  forAssistant: boolean;
}

export const useCommandMessageStore = defineStore("command-message", () => {
  const pending = shallowRef<CommandMessage | null>(null);

  /** The tab it is for is open; its composer's view sends it. */
  function deliver(message: CommandMessage): void {
    pending.value = message;
  }

  /** Hands the message to the view that sends it, once. */
  function take(): CommandMessage | null {
    const message = pending.value;
    pending.value = null;
    return message;
  }

  return { pending, deliver, take };
});
