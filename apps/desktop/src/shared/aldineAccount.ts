import type {
  OctavoCharge,
  OctavoCreditPack,
  OctavoNotice,
  OctavoPlanDiscount,
  OctavoPlanUsage,
  OctavoReferrals,
  OctavoUsageHistory,
  OctavoUsageHistoryRequest,
} from "@pine/tessera-client";
import type {
  OctavoContentRequest,
  OctavoServedContent,
} from "./octavoContent";

export type {
  OctavoAllowance,
  OctavoAllowanceWindow,
  OctavoCharge,
  OctavoCreditPack,
  OctavoLowerPrices,
  OctavoNotice,
  OctavoPlanDiscount,
  OctavoPlanUsage,
  OctavoPrices,
  OctavoReferralFriend,
  OctavoReferralReward,
  OctavoReferralRules,
  OctavoReferrals,
  OctavoSubscription,
  OctavoTestModelUsage,
  OctavoTrial,
  OctavoUsageHistory,
  OctavoUsageHistoryRequest,
  OctavoUsageShare,
} from "@pine/tessera-client";

/** The name people see; no language translates it. */
export const ALDINE_ACCOUNT_NAME = "Aldine Account";

export const GET_ALDINE_ACCOUNT_CHANNEL = "aldine-account:status" as const;
export const GET_ALDINE_ACCOUNT_USAGE_CHANNEL = "aldine-account:usage" as const;
export const GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL =
  "aldine-account:usage-history" as const;
export const SIGN_IN_ALDINE_ACCOUNT_CHANNEL = "aldine-account:sign-in" as const;
export const CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL =
  "aldine-account:cancel-sign-in" as const;
export const SIGN_OUT_ALDINE_ACCOUNT_CHANNEL =
  "aldine-account:sign-out" as const;
export const OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL =
  "aldine-account:open-page" as const;
export const CHECKOUT_ALDINE_ACCOUNT_PLAN_CHANNEL =
  "aldine-account:checkout" as const;
export const PREVIEW_ALDINE_ACCOUNT_PLAN_CHANNEL =
  "aldine-account:preview-plan" as const;
export const CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL =
  "aldine-account:change-plan" as const;
export const GET_ALDINE_ACCOUNT_PLAN_DISCOUNTS_CHANNEL =
  "aldine-account:plan-discounts" as const;
export const GET_ALDINE_ACCOUNT_CREDIT_PACKS_CHANNEL =
  "aldine-account:credit-packs" as const;
export const BUY_ALDINE_ACCOUNT_CREDITS_CHANNEL =
  "aldine-account:buy-credits" as const;
export const GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL =
  "aldine-account:referrals" as const;
export const CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL =
  "aldine-account:create-referral-link" as const;
export const ALDINE_ACCOUNT_CHANGED_CHANNEL = "aldine-account:changed" as const;

/**
 * `unavailable`: this Pine does not know where the account service is, so it
 * shows nothing about accounts.
 */
export interface AldineAccountStatus {
  state: "unavailable" | "signed-out" | "signing-in" | "signed-in";
  name?: string;
  email?: string;
  /** The address of their picture, which changes with the picture. */
  picture?: string;
  /** What Octavo says about itself now, such as maintenance. */
  notice?: OctavoNotice;
  /** Set once a message from this Pine began the trial; the usage tells more. */
  trialStartedAt?: string;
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
  /** Free takes no new accounts; a paid plan can still be bought. */
  | "plan-closed"
  /** The sign-in does not cover Octavo. */
  | "no-access"
  | "already-subscribed"
  /** The payment was declined and the plan stayed as it was. */
  | "payment-failed"
  | "plan-change-unavailable"
  /** No answer came, so the plan may have changed and been charged. */
  | "plan-change-unknown"
  /** The account cannot invite friends now. */
  | "referrals-closed"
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

/** An Octavo that keeps no history yet fails as well. */
export type AldineAccountUsageHistoryResult =
  | { status: "ready"; history: OctavoUsageHistory }
  | { status: "failed"; problem: AldineAccountProblem };

export type AldineAccountPlanPreview =
  /** `charge` is taken as soon as the change is made; null for nothing. */
  | { ok: true; charge: OctavoCharge | null }
  | { ok: false; problem: AldineAccountProblem };

export type AldineAccountCreditPacks =
  | { ok: true; packs: OctavoCreditPack[] }
  | { ok: false; problem: AldineAccountProblem };

export type AldineAccountReferralsResult =
  | { ok: true; referrals: OctavoReferrals }
  | { ok: false; problem: AldineAccountProblem };

/** `subscription` is a page of the payment provider. */
export type AldineAccountPage = "account" | "subscription";

export interface AldineAccountApi {
  status: () => Promise<AldineAccountStatus>;
  usage: () => Promise<AldineAccountUsageResult>;
  usageHistory: (
    request: OctavoUsageHistoryRequest,
  ) => Promise<AldineAccountUsageHistoryResult>;
  signIn: (request: SignInAldineAccountRequest) => Promise<AldineAccountResult>;
  cancelSignIn: () => Promise<void>;
  signOut: () => Promise<SignOutAldineAccountResult>;
  openPage: (page: AldineAccountPage) => Promise<AldineAccountResult>;
  /** What Octavo wants shown about itself; null before it was ever read. */
  content: (
    request: OctavoContentRequest,
  ) => Promise<OctavoServedContent | null>;
  /** Opens the payment page for a first subscription. */
  checkout: (plan: string) => Promise<AldineAccountResult>;
  /**
   * The plans that cost this account less, by `id`; none when that cannot be
   * told, as the full price holds then.
   */
  planDiscounts: () => Promise<Record<string, OctavoPlanDiscount>>;
  previewPlan: (plan: string) => Promise<AldineAccountPlanPreview>;
  /** Changes the subscription, charging what `previewPlan` told. */
  changePlan: (plan: string) => Promise<AldineAccountResult>;
  creditPacks: () => Promise<AldineAccountCreditPacks>;
  /** Opens the payment page for the pack with that many Usage Credits. */
  buyCredits: (credits: number) => Promise<AldineAccountResult>;
  /** Whom the account invited, and its link once it has one. */
  referrals: () => Promise<AldineAccountReferralsResult>;
  /** Makes the link; later it is the same one. */
  createReferralLink: () => Promise<AldineAccountReferralsResult>;
  onChanged: (listener: (status: AldineAccountStatus) => void) => () => void;
}
