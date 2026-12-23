export const COMMAND_CODE_PROVIDER_ID = "commandcode";
export const COMMAND_CODE_PROVIDER_NAME = "Command Code";

/**
 * What Pine says while connecting Command Code and when it refuses a request.
 * As with Octavo, the English sentence is what a conversation keeps, and the
 * interface shows the same in the app's language.
 *
 * Pi repeats a failed request when its wording says the failure may pass, so
 * none of these may read like a passing one.
 */
const MESSAGES = {
  sign_in: "Sign in with Command Code",
  api_key: "Command Code API key",
  finish_in_browser:
    "Finish signing in to Command Code in your browser. Pine connects by itself.",
  paste_instead: "Or paste a Command Code API key",
  enter_key: "Enter Command Code API key",
  sign_in_timed_out: "The Command Code sign-in took too long. Try again.",
  invalid_key:
    "Command Code did not accept this API key. Check the key, then connect Command Code again.",
  plan_without_api:
    "Your Command Code plan does not include API access, which Pine needs. The Go plan has none; choose a plan with Provider API access in Command Code, then try again.",
  model_not_in_plan:
    "Your Command Code plan does not include this model. Choose another model, or change your plan in Command Code.",
  access_denied:
    "Command Code refused this request. Check in Command Code what your plan and API key allow.",
} as const;

export type CommandCodeText = keyof typeof MESSAGES;

export function commandCodeMessage(
  text: CommandCodeText,
  detail?: string,
): string {
  return detail ? `${MESSAGES[text]} ${detail}` : MESSAGES[text];
}

/** Which of the texts above a message is, and what follows it. */
export function parseCommandCodeMessage(
  message: string,
): { text: CommandCodeText; detail?: string } | undefined {
  for (const text of Object.keys(MESSAGES) as CommandCodeText[]) {
    if (message === MESSAGES[text]) return { text };
    if (message.startsWith(`${MESSAGES[text]} `))
      return { text, detail: message.slice(MESSAGES[text].length + 1) };
  }
  return undefined;
}
