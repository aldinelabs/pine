/**
 * Paths inside a workspace are `<folder id>/<path>`, with forward slashes and
 * in Unicode NFC. Everything that comes from the cloud is checked here before
 * it is used on this device.
 */

/** Records of the engine itself live here; no folder has this id. */
export const PRIVATE_ROOT = ".pine";
export const CHOICE_PREFIX = `${PRIVATE_ROOT}/choices/`;
export const ONLY_PREFIX = `${PRIVATE_ROOT}/only/`;

const MOST_NAME_BYTES = 255;
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i;
// eslint-disable-next-line no-control-regex
const WINDOWS_INVALID = /[<>:"\\|?*\u0000-\u001f]/;

export function folderOf(path: string): string {
  const slash = path.indexOf("/");
  return slash < 0 ? path : path.slice(0, slash);
}

export function parentOf(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? "" : path.slice(0, slash);
}

export function nameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** Every folder that contains the path, the nearest first. */
export function* ancestorsOf(path: string): Generator<string> {
  for (
    let slash = path.lastIndexOf("/");
    slash > 0;
    slash = path.lastIndexOf("/", slash - 1)
  )
    yield path.slice(0, slash);
}

/** Whether a path from the cloud names something inside a folder. */
export function isSafePath(path: string): boolean {
  if (path !== path.normalize("NFC") || path.includes("\0")) return false;
  const segments = path.split("/");
  return (
    segments.length >= 2 &&
    segments.every(
      (segment) => segment !== "" && segment !== "." && segment !== "..",
    )
  );
}

/** Whether this system can hold a file with this path. */
export function isWritablePath(
  path: string,
  platform: NodeJS.Platform,
): boolean {
  const segments = path.split("/").slice(1);
  return segments.every((name) => {
    if (Buffer.byteLength(name) > MOST_NAME_BYTES) return false;
    if (platform !== "win32") return true;
    return (
      !WINDOWS_INVALID.test(name) &&
      !/[. ]$/.test(name) &&
      !WINDOWS_DEVICE.test(name)
    );
  });
}

/** What a file system that ignores case takes for the same name. */
export function foldCase(path: string): string {
  return path.toLowerCase().normalize("NFC");
}

function truncateBytes(text: string, most: number): string {
  let result = "";
  let bytes = 0;
  for (const character of text) {
    bytes += Buffer.byteLength(character);
    if (bytes > most) break;
    result += character;
  }
  return result;
}

function dateText(time: number): string {
  const date = new Date(time);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `Report (Office Mac 2026-12-28).docx`, valid on every system. */
export function copyPathFor(
  path: string,
  device: string,
  time: number,
  attempt: number,
): string {
  const name = nameOf(path);
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 && name.length - dot <= 16 ? name.slice(dot) : "";
  const stem = extension ? name.slice(0, dot) : name;
  const cleanDevice =
    truncateBytes(
      device
        .normalize("NFC")
        // eslint-disable-next-line no-control-regex
        .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
      60,
    ).trim() || "Pine";
  const suffix = ` (${cleanDevice} ${dateText(time)}${attempt > 1 ? ` ${attempt}` : ""})${extension}`;
  const room = MOST_NAME_BYTES - Buffer.byteLength(suffix);
  return `${parentOf(path)}/${truncateBytes(stem, room)}${suffix}`.normalize(
    "NFC",
  );
}
