import type { ProjectSessionSearchResult } from "@/shared/sessions";

/**
 * Classes for a row button of the sidebar session tree. The highlight reaches
 * back over the 24px indent to where the row above it starts, so the status
 * column under the parent's icon sits inside it; the start padding grows by
 * the same 24px, keeping the text where the indent puts it.
 */
export const SESSION_TREE_ROW_CLASS =
  "-ms-6 w-[calc(100%+1.5rem)] translate-x-0 ps-9";

/** A session as the sidebar lists it. */
export interface SessionRow {
  session: ProjectSessionSearchResult;
  /** 1 for a sub-session under the session that started it. */
  depth: number;
  subSessionCount: number;
  /** How many of them are listed below while the parent is expanded. */
  shownSubSessionCount?: number;
  /** The last sub-session under its parent, where the one-time hint goes. */
  lastSubSession?: boolean;
  /** The parent whose further sub-sessions a Show more row below reveals. */
  moreSubSessionsOf?: string;
}
export type RowMotion = "enter" | "leave";
export type DisplayRow = SessionRow & { motion?: RowMotion };

/** Whether two rows would be drawn the same. */
export function isSameRow(left: DisplayRow, right: DisplayRow): boolean {
  const keys = Object.keys({ ...left, ...right }) as (keyof DisplayRow)[];
  return keys.every((key) => left[key] === right[key]);
}
