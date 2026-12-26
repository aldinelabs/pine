import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  fetchOctavoContent,
  fillOctavoContent,
  parseOctavoContent,
  type Fetch,
  type OctavoServedContent,
} from "@pine/tessera-client";
import { writePrivateFile } from "./webCredentials";

/** The folder in the user's data folder, with a file for each language. */
export const OCTAVO_CONTENT_DIRECTORY = "octavo-content";
/** Opening the settings again soon after a failure asks no more. */
const RETRY_AFTER_MS = 30_000;

interface OctavoContentOptions {
  octavoUrl: string;
  /** What names Octavo in the files, whatever its address. */
  octavoResource: string;
  directory: string;
  fetch: Fetch;
  /** Told of every answer that Octavo gave. */
  onContent?: (content: OctavoServedContent) => void;
  now?: () => number;
}

/**
 * What Octavo wants shown about itself, by language. The last answer stays on
 * disk and stands in whenever Octavo cannot be read; nothing here ever fails.
 */
export class OctavoContentService {
  private readonly known = new Map<
    string,
    Promise<OctavoServedContent | undefined>
  >();
  private readonly checks = new Map<
    string,
    { until: number; done: Promise<OctavoServedContent | undefined> }
  >();
  private readonly now: () => number;

  constructor(private readonly options: OctavoContentOptions) {
    this.now = options.now ?? Date.now;
  }

  /** The last answer, without asking Octavo. */
  last(locale: string): Promise<OctavoServedContent | undefined> {
    let known = this.known.get(locale);
    if (!known) {
      known = readFile(this.file(locale), "utf8")
        .then((contents) => parseOctavoContent(JSON.parse(contents)))
        .catch(() => undefined);
      this.known.set(locale, known);
    }
    return known;
  }

  /** Asks Octavo unless its last answer still holds. */
  latest(locale: string): Promise<OctavoServedContent | undefined> {
    const check = this.checks.get(locale);
    if (check && this.now() < check.until) return check.done;
    // Whoever asks meanwhile waits for the same answer.
    const next = { until: Infinity, done: this.last(locale) };
    next.done = this.read(locale).then(({ content, heldForMs }) => {
      next.until = this.now() + heldForMs;
      return content;
    });
    this.checks.set(locale, next);
    return next.done;
  }

  private async read(
    locale: string,
  ): Promise<{ content?: OctavoServedContent; heldForMs: number }> {
    const last = await this.last(locale);
    try {
      const { octavoUrl, fetch } = this.options;
      const answer = await fetchOctavoContent(octavoUrl, locale, fetch);
      const content = fillOctavoContent(answer.content, last ?? {});
      this.known.set(locale, Promise.resolve(content));
      this.options.onContent?.(content);
      await writePrivateFile(this.file(locale), JSON.stringify(content)).catch(
        (error: unknown) =>
          console.error("Octavo's content was not saved.", error),
      );
      return { content, heldForMs: answer.maxAgeMs };
    } catch {
      return {
        ...(last ? { content: last } : {}),
        heldForMs: RETRY_AFTER_MS,
      };
    }
  }

  /** A development build that uses other services keeps files of its own. */
  private file(locale: string): string {
    const service = createHash("sha256").update(this.options.octavoResource);
    return path.join(
      this.options.directory,
      OCTAVO_CONTENT_DIRECTORY,
      `${service.digest("hex").slice(0, 12)}-${locale}.json`,
    );
  }
}
