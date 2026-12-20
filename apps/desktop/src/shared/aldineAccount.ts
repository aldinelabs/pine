import type { OctavoPlanUsage } from "@pine/tessera-client";

export type {
  OctavoAllowance,
  OctavoAllowanceWindow,
  OctavoPlanUsage,
  OctavoSubscription,
} from "@pine/tessera-client";

/** The name people see; no language translates it. */
export const ALDINE_ACCOUNT_NAME = "Aldine Account";

export const GET_ALDINE_ACCOUNT_CHANNEL = "aldine-account:status" as const;
export const GET_ALDINE_ACCOUNT_USAGE_CHANNEL = "aldine-account:usage" as const;
export const SIGN_IN_ALDINE_ACCOUNT_CHANNEL = "aldine-account:sign-in" as const;
export const CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL =
  "aldine-account:cancel-sign-in" as const;
export const SIGN_OUT_ALDINE_ACCOUNT_CHANNEL =
  "aldine-account:sign-out" as const;
export const OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL =
  "aldine-account:open-page" as const;
export const ALDINE_ACCOUNT_CHANGED_CHANNEL = "aldine-account:changed" as const;

/**
 * `unavailable`: this Pine does not know where the account service is, so it
 * shows nothing about accounts.
 */
export interface AldineAccountStatus {
  state: "unavailable" | "signed-out" | "signing-in" | "signed-in";
  name?: string;
  email?: string;
}

/** What the browser shows after the sign-in, in the app's language. */
export interface SignInAldineAccountRequest {
  pages: Record<"success" | "failure", { title: string; description: string }>;
}

export type AldineAccountProblem =
  | "cancelled"
  | "timeout"
  | "denied"
  | "unreachable"
  | "invalid-response"
  | "signed-out"
  /** The system cannot encrypt what has to be stored. */
  | "no-secure-storage"
  /** Octavo stopped this account's access. */
  | "blocked"
  /** Free takes no new accounts; Pro can still be bought. */
  | "plan-closed"
  /** The sign-in does not cover Octavo. */
  | "no-access"
  | "already-subscribed"
  | "failed";

export type AldineAccountResult =
  { ok: true } | { ok: false; problem: AldineAccountProblem };

/** `revoked` is false when the server could not be told. */
export interface SignOutAldineAccountResult {
  revoked: boolean;
}

export type AldineAccountUsageResult =
  | { status: "ready"; usage: OctavoPlanUsage }
  | { status: "signed-out" }
  | { status: "failed"; problem: AldineAccountProblem };

/** `upgrade` and `subscription` are pages of the payment provider. */
export type AldineAccountPage = "account" | "upgrade" | "subscription";

export interface AldineAccountApi {
  status: () => Promise<AldineAccountStatus>;
  usage: () => Promise<AldineAccountUsageResult>;
  signIn: (request: SignInAldineAccountRequest) => Promise<AldineAccountResult>;
  cancelSignIn: () => Promise<void>;
  signOut: () => Promise<SignOutAldineAccountResult>;
  openPage: (page: AldineAccountPage) => Promise<AldineAccountResult>;
  onChanged: (listener: (status: AldineAccountStatus) => void) => () => void;
}
