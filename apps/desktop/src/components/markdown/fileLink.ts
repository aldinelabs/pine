import type { InjectionKey } from "vue";

/**
 * Opens a file a Markdown link points to, as a path relative to the session's
 * working folder or an absolute one. Resolves false when the path is not one
 * it can open. Provided by surfaces that know a project (the session view);
 * Markdown rendered elsewhere keeps treating every link as a web link.
 */
export type MarkdownFileLinkOpener = (
  path: string,
) => boolean | Promise<boolean>;

export const markdownFileLinkOpener: InjectionKey<MarkdownFileLinkOpener> =
  Symbol("markdownFileLinkOpener");

const SCHEME = /^[a-z][a-z\d+.-]*:/iu;
const WINDOWS_DRIVE = /^[a-z]:[\\/]/iu;
const HOST = /^(?:[a-z\d-]+\.)+[a-z]{2,}(?::\d+)?$/iu;
const LINE_SUFFIX = /(?::\d+){1,2}$/u;

function decoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Drops `#L12`-style anchors, queries and `:12` / `:12:3` line suffixes. */
function withoutLocation(value: string): string {
  return value.replace(/[?#].*$/u, "").replace(LINE_SUFFIX, "");
}

/**
 * The file path a Markdown link's href names, or `undefined` for a web link,
 * an in-page anchor or another scheme. Models write file links as plain
 * paths (`[report](docs/report.md)`, `[zip](/Users/me/a%20b.zip)`) or as
 * `file:` URLs; a schemeless href whose first segment reads as a host name
 * followed by a path (`example.com/docs`) stays a web link.
 */
export function markdownFileLinkPath(href: string): string | undefined {
  const value = href.trim();
  if (!value || value.startsWith("#") || value.startsWith("?")) {
    return undefined;
  }
  if (WINDOWS_DRIVE.test(value)) {
    return decoded(withoutLocation(value)) || undefined;
  }
  if (/^file:/iu.test(value)) {
    try {
      const url = new URL(value);
      if (url.hostname && url.hostname !== "localhost") return undefined;
      const path = decoded(url.pathname).replace(LINE_SUFFIX, "");
      // `file:///C:/dir` has a pathname of `/C:/dir`.
      return (/^\/[a-z]:\//iu.test(path) ? path.slice(1) : path) || undefined;
    } catch {
      return undefined;
    }
  }
  if (SCHEME.test(value) || value.startsWith("//")) return undefined;

  const path = withoutLocation(value);
  if (!path) return undefined;
  const [first = "", ...rest] = path.split("/");
  if (HOST.test(first) && (rest.length > 0 || /^www\./iu.test(first))) {
    return undefined;
  }
  return decoded(path);
}

/**
 * Whether a schemeless href the file opener could not resolve may still be
 * a web address (`example.com`), so it falls back to the external-link flow.
 */
export function mayBeWebHost(href: string): boolean {
  const value = href.trim();
  return !value.includes("/") && HOST.test(value);
}
