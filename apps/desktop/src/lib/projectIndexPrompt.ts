/**
 * The preset message that indexes a new project ends with a line holding a
 * blank for extra instructions. Left as it was put in, that line is not sent.
 */
export function withoutUnfilledExtraLine(
  message: string,
  extraLine: string,
): string {
  return message
    .split("\n")
    .filter((line) => line.trim() !== extraLine)
    .join("\n");
}
