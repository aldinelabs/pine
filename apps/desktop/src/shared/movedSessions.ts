/**
 * A conversation that moved between devices keeps every message as it was
 * written, with the paths of the device it was written on. Each move adds
 * one entry that says which places correspond, and whatever opens a file
 * from an earlier message reads the path through the moves that followed.
 */
export const PINE_SESSION_MOVED_ENTRY = "pine.session-moved" as const;

export interface MovedPlace {
  from: string;
  to: string;
}

export interface SessionMove {
  /** The handover it belongs to, so nothing is brought in twice. */
  since: number;
  from: { name: string; platform: string };
  to: { name: string; platform: string };
  /** The working directory on the device it left. */
  cwd: string;
  /** Folders and single files, by their path on both devices. */
  places: MovedPlace[];
}

function isDevice(value: unknown): value is SessionMove["from"] {
  const device = value as Partial<SessionMove["from"]> | null | undefined;
  return (
    typeof device?.name === "string" && typeof device.platform === "string"
  );
}

function sessionMoveOf(entry: unknown): SessionMove | undefined {
  const { type, customType, data } = entry as {
    type?: unknown;
    customType?: unknown;
    data?: Partial<SessionMove>;
  };
  if (type !== "custom" || customType !== PINE_SESSION_MOVED_ENTRY)
    return undefined;
  return typeof data?.since === "number" &&
    typeof data.cwd === "string" &&
    isDevice(data.from) &&
    isDevice(data.to) &&
    Array.isArray(data.places) &&
    data.places.every(
      (place) =>
        typeof place?.from === "string" && typeof place.to === "string",
    )
    ? (data as SessionMove)
    : undefined;
}

/** The conversation's moves, oldest first, each with its place in `entries`. */
export function sessionMovesOf(
  entries: readonly unknown[],
): Array<{ index: number; move: SessionMove }> {
  return entries.flatMap((entry, index) => {
    const move = sessionMoveOf(entry);
    return move ? [{ index, move }] : [];
  });
}

/** Where a path of the device it left is now; undefined when it stayed there. */
function moved(filePath: string, places: readonly MovedPlace[]) {
  let best: MovedPlace | undefined;
  for (const place of places) {
    const rest = filePath.slice(place.from.length);
    if (
      filePath.startsWith(place.from) &&
      (rest === "" || /^[/\\]/.test(rest) || /[/\\]$/.test(place.from)) &&
      place.from.length > (best?.from.length ?? 0)
    )
      best = place;
  }
  if (!best) return undefined;
  const separator = /^(?:[A-Za-z]:)?\\|^[A-Za-z]:/.test(best.to) ? "\\" : "/";
  const rest = filePath
    .slice(best.from.length)
    .split(best.from.includes("\\") ? /[/\\]/ : "/")
    .join(separator);
  return `${best.to}${rest}`;
}

/** Reads a path through the moves made after it was written. */
export function pathAfterMoves(
  filePath: string,
  moves: readonly SessionMove[],
): string {
  return moves.reduce(
    (current, { places }) => moved(current, places) ?? current,
    filePath,
  );
}

/** The path a file of this device had where the conversation began. */
export function pathBeforeMoves(
  filePath: string,
  moves: readonly SessionMove[],
): string {
  return moves.reduceRight(
    (current, { places }) =>
      moved(
        current,
        places.map(({ from, to }) => ({ from: to, to: from })),
      ) ?? current,
    filePath,
  );
}

/** Every string of a value that is a path of an earlier device, as it is now. */
export function valueAfterMoves<T>(value: T, moves: readonly SessionMove[]): T {
  if (moves.length === 0) return value;
  if (typeof value === "string") return pathAfterMoves(value, moves) as T;
  if (Array.isArray(value))
    return value.map((item: unknown) => valueAfterMoves(item, moves)) as T;
  if (typeof value === "object" && value !== null)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        valueAfterMoves(item as unknown, moves),
      ]),
    ) as T;
  return value;
}
