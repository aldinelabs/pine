/**
 * Why a message did not start on the account's machine in the cloud. Requests
 * carry only a text across, so the page knows them by it.
 */
export const CLOUD_MESSAGE_PROBLEMS = {
  asleep:
    "Pine Cloud went to sleep before this message started. Send it again.",
  locked: "Pine Cloud has to be unlocked before it can open this workspace.",
  files:
    "The files of this workspace could not be downloaded. Send the message again to try once more.",
} as const;
export type CloudMessageProblem = keyof typeof CLOUD_MESSAGE_PROBLEMS;

export function cloudMessageProblem(
  error: unknown,
): CloudMessageProblem | undefined {
  if (!(error instanceof Error)) return undefined;
  return (Object.keys(CLOUD_MESSAGE_PROBLEMS) as CloudMessageProblem[]).find(
    (problem) => error.message.includes(CLOUD_MESSAGE_PROBLEMS[problem]),
  );
}
