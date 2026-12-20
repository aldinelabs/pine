// Runs after processTree.mjs's text in one Node process: ends Pine if it is
// still there after the given time. Pine holds this process's input open, so
// the input ending means Pine is gone.
const [pid, timeoutMs] = process.argv.slice(1).map(Number);
const finish = () => process.exit(0);
process.stdin.once("end", finish);
process.stdin.once("error", finish);
process.stdin.resume();
setTimeout(async () => {
  process.stdin.off("end", finish);
  process.stdin.off("error", finish);
  // The update installer waits for Pine to be gone, and a switch of user
  // starts Pine again through Electron's relauncher. The function is
  // processTree.mjs's.
  await killProcessTree(
    pid,
    (id, command) =>
      id === process.pid ||
      command.includes("pine-update-helper-") ||
      command.includes("--type=relauncher"),
  );
  finish();
}, timeoutMs);
