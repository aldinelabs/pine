/** Ends a process with everything it started, by force after `graceMs`. */
export function endProcessTree(pid: number, graceMs?: number): Promise<void>;
/** Ends a stuck process and what it started at once, but for `spare`. */
export function killProcessTree(
  pid: number,
  spare: (pid: number, command: string) => boolean,
): Promise<void>;
