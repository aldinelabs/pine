import { isRecord, text } from "./json";

/** Carries a notice about the service with any of Octavo's replies. */
export const OCTAVO_NOTICE_HEADER = "x-octavo-notice";
/** Octavo picks the notice for this version of the app. */
export const CLIENT_VERSION_HEADER = "x-pine-version";

const TYPES = ["banner", "dialog"] as const;
const LEVELS = ["info", "warning", "error"] as const;

/** What Octavo has to say about itself, such as maintenance. Plain text. */
export interface OctavoNotice {
  /** Another one for every notice that is not the same. */
  id: string;
  type: (typeof TYPES)[number];
  level: (typeof LEVELS)[number];
  /** By language; "en-US" is always there. */
  title?: Record<string, string>;
  text: Record<string, string>;
}

/** Undefined for a notice this client cannot read, which is then not shown. */
export function parseOctavoNotice(header: string): OctavoNotice | undefined {
  let value: unknown;
  try {
    const binary = atob(header.replaceAll("-", "+").replaceAll("_", "/"));
    value = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(binary, (char) => char.charCodeAt(0)),
      ),
    );
  } catch {
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  const id = text(value.id);
  const type = TYPES.find((known) => known === value.type);
  const level = LEVELS.find((known) => known === value.level);
  const words = parseTexts(value.text);
  if (!id || !type || !level || !words) return undefined;
  const title = parseTexts(value.title);
  return { id, type, level, ...(title ? { title } : {}), text: words };
}

function parseTexts(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value) || !text(value["en-US"])) return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => text(entry[1]) !== undefined,
    ),
  );
}

/**
 * What a reply says of notices: one to show, null for none any more, and
 * undefined when it does not tell, as a failure without one.
 */
export function noticeIn(response: Response): OctavoNotice | null | undefined {
  const header = response.headers.get(OCTAVO_NOTICE_HEADER);
  if (header !== null) return parseOctavoNotice(header);
  return response.ok ? null : undefined;
}
