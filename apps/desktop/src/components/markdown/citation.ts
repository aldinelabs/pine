import type { ComputedRef, InjectionKey } from "vue";

export interface MarkdownCitation {
  href: string;
  hostname: string;
  /** Favicon from DuckDuckGo's icon service (sends only the hostname). */
  favicon: string;
  /** Page title, when the definition is `[title](url)`. */
  title?: string;
}

/** Footnote id -> source, parsed from the message's footnote definitions. */
export type MarkdownCitations = ReadonlyMap<string, MarkdownCitation>;

export const markdownCitations: InjectionKey<ComputedRef<MarkdownCitations>> =
  Symbol("markdownCitations");

const DEFINITION = /^[ ]{0,3}\[\^([^\]\s]+)\]:[ \t]*(.+?)[ \t]*$/gmu;
const TITLED_LINK = /^\[([^\]]+)\]\(\s*<?([^\s>)]+)>?(?:\s+"[^"]*")?\s*\)$/u;
const BARE_URL = /^<?(https?:\/\/[^\s>]+)>?$/iu;

function toCitation(
  rawUrl: string,
  title: string | undefined,
): MarkdownCitation | undefined {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return undefined;
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname)
    return undefined;
  const trimmed = title?.trim();
  return {
    href: url.href,
    hostname: url.hostname.replace(/^www\./iu, ""),
    favicon: `https://icons.duckduckgo.com/ip3/${url.hostname}.ico`,
    ...(trimmed ? { title: trimmed } : {}),
  };
}

/**
 * Read GFM footnote definitions whose body is exactly one web source, either
 * `[^1]: https://example.com` or `[^1]: [Title](https://example.com)`.
 * Definitions with any other body stay ordinary footnotes.
 */
export function parseMarkdownCitations(source: string): MarkdownCitations {
  const citations = new Map<string, MarkdownCitation>();
  for (const match of source.matchAll(DEFINITION)) {
    const [, id, body] = match;
    const titled = TITLED_LINK.exec(body);
    const citation = titled
      ? toCitation(titled[2], titled[1])
      : toCitation(BARE_URL.exec(body)?.[1] ?? "", undefined);
    if (citation) citations.set(id, citation);
  }
  return citations;
}

/** A line that starts a footnote definition, complete or still streaming in. */
const DEFINITION_START = /^[ ]{0,3}\[\^(?:[^\]\s]*(?:\](?::.*)?)?)?$/u;
/** A continuation line of a footnote definition. */
const CONTINUATION = /^(?: {4}|\t)/u;

/**
 * The streaming source with only finished web-source definitions kept.
 * Definitions stream in last: a partial one renders as text or as a visible
 * footnote until it turns into a hidden citation, so the reply's end jumps
 * as each arrives. A definition shows once its line is complete and names a
 * web source; other footnotes wait for the final render.
 */
export function withoutPendingFootnoteDefinitions(source: string): string {
  if (!source.includes("[^")) return source;
  const lines = source.split("\n");
  const kept: string[] = [];
  let dropping = false;
  let fence: string | undefined;
  for (const [index, line] of lines.entries()) {
    const marker = /^[ ]{0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length)
        fence = undefined;
      kept.push(line);
      continue;
    }
    if (dropping && (CONTINUATION.test(line) || line.trim() === "")) continue;
    dropping = false;
    if (marker) {
      fence = marker;
      kept.push(line);
      continue;
    }
    if (DEFINITION_START.test(line)) {
      const complete = index < lines.length - 1;
      const next = lines[index + 1] ?? "";
      if (
        complete &&
        !CONTINUATION.test(next) &&
        parseMarkdownCitations(line).size > 0
      ) {
        kept.push(line);
        continue;
      }
      dropping = true;
      continue;
    }
    kept.push(line);
  }
  return kept.join("\n");
}

/** Any footnote definition's id, a web source or not. */
const DEFINITION_ID = /^[ ]{0,3}\[\^([^\]\s]+)\]:/gmu;

/** A footnote marker, or an inline code span to leave alone. */
const MARKER_OR_CODE = /(`+)[^`]*?\1|\[\^([^\]\s]+)\](?!:)/gu;
/** A marker still being written at the end of the streaming text. */
const PARTIAL_MARKER = /\[\^[^\]\s]*$/u;

/**
 * The source without footnote markers that have no definition in it. Models
 * define their sources at the end of a reply, so while it streams (and in a
 * block rendered before the definitions arrive) a marker would show as raw
 * `[^1]`; it shows as a citation once its definition is there. Code keeps
 * its text.
 */
export function withoutUndefinedFootnoteMarkers(
  source: string,
  streaming: boolean,
): string {
  if (!source.includes("[^")) return source;
  const defined = new Set(
    Array.from(source.matchAll(DEFINITION_ID), (match) => match[1]),
  );
  const lines = source.split("\n");
  let fence: string | undefined;
  const kept = lines.map((line) => {
    const marker = /^[ ]{0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length)
        fence = undefined;
      return line;
    }
    if (marker) {
      fence = marker;
      return line;
    }
    if (!line.includes("[^")) return line;
    return line.replace(MARKER_OR_CODE, (match, code, id) =>
      code || defined.has(id) ? match : "",
    );
  });
  const text = kept.join("\n");
  return streaming && !fence ? text.replace(PARTIAL_MARKER, "") : text;
}

function sameCitation(
  left: MarkdownCitation,
  right: MarkdownCitation,
): boolean {
  return (
    left.href === right.href &&
    left.hostname === right.hostname &&
    left.favicon === right.favicon &&
    left.title === right.title
  );
}

/**
 * Reuse what did not change between two parses of a growing message: an equal
 * citation keeps its previous object, and an equal map is `previous` itself,
 * so chips whose source is unchanged are not re-rendered on every flush.
 */
export function shareMarkdownCitations(
  previous: MarkdownCitations | undefined,
  next: MarkdownCitations,
): MarkdownCitations {
  if (!previous) return next;
  const shared = new Map<string, MarkdownCitation>();
  let changed = previous.size !== next.size;
  for (const [id, citation] of next) {
    const before = previous.get(id);
    if (before && sameCitation(before, citation)) {
      shared.set(id, before);
    } else {
      shared.set(id, citation);
      changed = true;
    }
  }
  return changed ? shared : previous;
}
