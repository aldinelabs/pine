/** December and January, when a new session's background is falling snow. */
export function isSnowSeason(date = new Date()): boolean {
  return [11, 0].includes(date.getMonth());
}
