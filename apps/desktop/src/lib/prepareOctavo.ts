import { isOctavoProvider } from "@/shared/octavo";

/** The agent trusts a connection for about as long. */
const AGAIN_AFTER_MS = 25_000;
let preparedAt = -Infinity;

/**
 * Has the connection to Octavo open by the time a message being written is
 * sent. Cheap to call on every key press.
 */
export function prepareOctavo(providerId: string | undefined): void {
  if (!providerId || !isOctavoProvider(providerId)) return;
  const now = performance.now();
  if (now - preparedAt < AGAIN_AFTER_MS) return;
  preparedAt = now;
  void window.pine.prepareOctavo?.().catch(() => undefined);
}
