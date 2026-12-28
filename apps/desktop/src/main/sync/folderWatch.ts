import { watch, type FSWatcher } from "node:fs";

/** Folders whose changes never matter to sync, and which change all day. */
const IGNORED = /(^|[\\/])(\.git|node_modules)([\\/]|$)/;
/** Linux has no cheap way to watch a whole tree, so there Pine looks again. */
export const CAN_WATCH_TREES =
  process.platform === "darwin" || process.platform === "win32";

/**
 * Reports that something in the folders changed. Returns the stop function.
 * A folder that cannot be watched is only looked at in the regular rounds.
 */
export function watchFolders(
  paths: readonly string[],
  onChange: () => void,
): () => void {
  if (!CAN_WATCH_TREES) return () => undefined;
  const watchers: FSWatcher[] = [];
  for (const folder of paths) {
    try {
      const watcher = watch(folder, { recursive: true }, (_event, name) => {
        if (!name || !IGNORED.test(name)) onChange();
      });
      watcher.on("error", () => watcher.close());
      watchers.push(watcher);
    } catch {
      // Missing or not allowed.
    }
  }
  return () => {
    for (const watcher of watchers) watcher.close();
  };
}
