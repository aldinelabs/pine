/**
 * What an Octavo error means for a person. The English sentence is what the
 * conversation keeps, so it reads well wherever it ends up; the interface
 * recognizes it and shows the same in the app's language.
 *
 * Pi repeats a failed request when its wording says the failure may pass, so
 * only errors that pass by themselves may say "temporarily unavailable",
 * "rate limit", "connection error" or "provider returned an error".
 */
const MESSAGES = {
  signed_out:
    "The sign-in to Aldine Account has ended. Sign in again in Settings › Octavo.",
  account_unreachable:
    "Connection error: Aldine Account could not be reached. Check the internet connection and try again.",
  invalid_token:
    "Octavo did not accept this sign-in. Sign in to Aldine Account again in Settings › Octavo.",
  insufficient_scope:
    "This sign-in does not cover Octavo. Sign out of Aldine Account in Settings › Octavo, then sign in again.",
  account_blocked: "Octavo has stopped access for this Aldine Account.",
  plan_closed:
    "Octavo Free is not open to new accounts right now. A paid plan or Usage Credits can be bought in Settings › Octavo.",
  invalid_request: "Octavo could not accept this request.",
  // Pi compacts the conversation when it sees this code.
  context_length_exceeded:
    "This conversation is too long for the model (context_length_exceeded).",
  model_not_found:
    "Octavo does not offer this model to your Aldine Account. Choose another model.",
  already_subscribed: "This Aldine Account already has a paid Octavo plan.",
  usage_limit_reached: "Your Octavo allowance is used up.",
  model_limit_reached:
    "Other models still work, but this test model's own weekly limit is used up.",
  rate_limited:
    "Octavo has reached its rate limit for now. Try again in a moment.",
  upstream_error: "The model provider returned an error to Octavo. Try again.",
  unavailable:
    "The Octavo service is temporarily unavailable. Try again shortly.",
} as const;

export type OctavoProblem = keyof typeof MESSAGES;

export interface OctavoFailure {
  problem: OctavoProblem;
  /** ISO time when a used-up allowance returns. */
  resetsAt?: string;
  /** What Octavo said about a request it did not accept. */
  detail?: string;
}

/** Whether an error message says that Octavo no longer has the model. */
export function isOctavoModelGone(message: string | undefined): boolean {
  return message?.startsWith(MESSAGES.model_not_found) === true;
}

const RESET = /^ It resets on (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC\.$/;

export function octavoFailureMessage({
  problem,
  resetsAt,
  detail,
}: OctavoFailure): string {
  const reset = resetsAt
    ? ` It resets on ${new Date(resetsAt).toISOString().slice(0, 16).replace("T", " ")} UTC.`
    : "";
  return `${MESSAGES[problem]}${reset}${detail ? ` ${detail}` : ""}`;
}

/** The failure an error message came from; undefined for any other message. */
export function parseOctavoFailure(message: string): OctavoFailure | undefined {
  for (const problem of Object.keys(MESSAGES) as OctavoProblem[]) {
    if (!message.startsWith(MESSAGES[problem])) continue;
    const rest = message.slice(MESSAGES[problem].length);
    if (!rest) return { problem };
    const reset = RESET.exec(rest);
    if (reset) return { problem, resetsAt: `${reset[1]}T${reset[2]}:00.000Z` };
    return { problem, detail: rest.trim() };
  }
  return undefined;
}
