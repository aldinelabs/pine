import {
  pathAfterMoves,
  pathBeforeMoves,
  sessionMovesOf,
  type SessionMove,
} from "../../shared/movedSessions";

const MOST_LISTED_PLACES = 60;

const SYSTEM_NAMES: Record<string, string> = {
  darwin: "macOS",
  linux: "Linux",
  win32: "Windows",
};

function deviceText({ name, platform }: SessionMove["from"]): string {
  return `${JSON.stringify(name)} (${SYSTEM_NAMES[platform] ?? platform})`;
}

/**
 * What the model has to know after the conversation moved to this computer.
 * Earlier messages stay as they are, so it says how to read their paths.
 */
export function movedSessionNotice(
  moves: readonly SessionMove[],
  cwd: string,
): string | undefined {
  const last = moves.at(-1);
  if (!last) return undefined;
  const places = new Map<string, string>();
  moves.forEach((move, index) => {
    for (const { from } of move.places) {
      const now = pathAfterMoves(from, moves.slice(index));
      if (now === from) places.delete(from);
      else places.set(from, now);
    }
  });
  const listed = [...places].slice(0, MOST_LISTED_PLACES);
  const rest = places.size - listed.length;
  return [
    `The user moved this conversation from the computer ${deviceText(last.from)} to ${deviceText(last.to)}. Tools now run on ${deviceText(last.to)}. The working directory is ${JSON.stringify(cwd)}, which replaces the one in the system prompt.`,
    ...(listed.length > 0
      ? [
          `Paths in earlier messages belong to the computer they were written on. Use the new path of these places:\n${listed
            .map(
              ([from, to]) =>
                `- ${JSON.stringify(from)} is now ${JSON.stringify(to)}`,
            )
            .join(
              "\n",
            )}${rest > 0 ? `\n- ${rest} more attached files, whose new paths the user can give` : ""}`,
        ]
      : []),
    "The project's folders and the files attached to the conversation came along. Installed programs, environment variables, scratch files, background tasks and sign-ins stayed behind, so check that what a step needs is here before relying on earlier results.",
  ].join("\n\n");
}

interface PromptPlaces {
  cwd: string;
  contextFiles: Array<{ path: string; content: string }>;
}

/**
 * Keeps the system prompt as it was where the conversation began: it leads
 * the cached prefix, and the notice above says what holds now.
 */
export function keepOriginalPlaces(
  options: PromptPlaces,
  moves: readonly SessionMove[],
): void {
  const first = moves[0];
  if (!first) return;
  options.cwd = first.cwd;
  options.contextFiles = options.contextFiles.map((file) => ({
    ...file,
    path: pathBeforeMoves(file.path, moves),
  }));
}

export function movesOfSession(entries: readonly unknown[]): SessionMove[] {
  return sessionMovesOf(entries).map(({ move }) => move);
}
