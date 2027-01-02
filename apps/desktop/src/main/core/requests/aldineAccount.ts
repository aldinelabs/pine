import { z } from "zod";
import {
  BUY_ALDINE_ACCOUNT_CREDITS_CHANNEL,
  CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL,
  CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL,
  CHECKOUT_ALDINE_ACCOUNT_PLAN_CHANNEL,
  CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL,
  GET_ALDINE_ACCOUNT_CHANNEL,
  GET_ALDINE_ACCOUNT_CREDIT_PACKS_CHANNEL,
  GET_ALDINE_ACCOUNT_PLAN_DISCOUNTS_CHANNEL,
  GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL,
  OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL,
  PREVIEW_ALDINE_ACCOUNT_PLAN_CHANNEL,
  SIGN_IN_ALDINE_ACCOUNT_CHANNEL,
  SIGN_OUT_ALDINE_ACCOUNT_CHANNEL,
  type AldineAccountCreditPacks,
  type AldineAccountPlanPreview,
  type AldineAccountReferralsResult,
  type AldineAccountResult,
  type AldineAccountStatus,
  type AldineAccountUsageHistoryResult,
  type AldineAccountUsageResult,
  type OctavoPlanDiscount,
  type SignOutAldineAccountResult,
} from "../../../shared/aldineAccount";
import {
  GET_OCTAVO_CONTENT_CHANNEL,
  type OctavoServedContent,
} from "../../../shared/octavoContent";
import type { AldineAccount } from "../../aldineAccount";
import type { PineCore } from "../pineCore";
import { TimeZoneSchema } from "../requestSchemas";

const PageSchema = z.object({
  title: z.string().max(200),
  description: z.string().max(500),
});
/** Octavo decides which plans there are. */
const PlanSchema = z.string().trim().min(1).max(100);
const ContentRequestSchema = z.object({
  // It becomes part of a file name.
  locale: z.string().regex(/^[a-z]{2}-[A-Z]{2}$/),
  refresh: z.boolean().optional(),
});
const UsageHistoryRequestSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  timeZone: TimeZoneSchema,
});
const SignInRequestSchema = z.object({
  pages: z.object({ success: PageSchema, failure: PageSchema }),
});

export function registerAldineAccountRequests(
  core: Pick<PineCore, "account" | "handle" | "octavoContent">,
): void {
  const account = (): AldineAccount => {
    if (!core.account) throw new Error("This Pine has no accounts.");
    return core.account;
  };

  core.handle(
    GET_ALDINE_ACCOUNT_CHANNEL,
    (): AldineAccountStatus =>
      core.account?.status() ?? { state: "unavailable" },
  );

  core.handle(
    GET_ALDINE_ACCOUNT_USAGE_CHANNEL,
    async (): Promise<AldineAccountUsageResult> =>
      core.account?.usage() ?? { status: "signed-out" },
  );

  core.handle(
    GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL,
    async (
      _context,
      request: unknown,
    ): Promise<AldineAccountUsageHistoryResult> =>
      core.account?.usageHistory(UsageHistoryRequestSchema.parse(request)) ?? {
        status: "failed",
        problem: "signed-out",
      },
  );

  core.handle(
    SIGN_IN_ALDINE_ACCOUNT_CHANNEL,
    async (_context, request: unknown): Promise<AldineAccountResult> =>
      account().signIn(SignInRequestSchema.parse(request)),
  );

  core.handle(CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL, (): void =>
    account().cancelSignIn(),
  );

  core.handle(
    SIGN_OUT_ALDINE_ACCOUNT_CHANNEL,
    async (): Promise<SignOutAldineAccountResult> => account().signOut(),
  );

  core.handle(
    OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL,
    async (_context, page: unknown): Promise<AldineAccountResult> =>
      account().openPage(z.enum(["account", "subscription"]).parse(page)),
  );

  core.handle(
    GET_OCTAVO_CONTENT_CHANNEL,
    async (_context, request: unknown): Promise<OctavoServedContent | null> => {
      const { locale, refresh } = ContentRequestSchema.parse(request);
      const content = core.octavoContent;
      return (
        (await (refresh ? content?.latest(locale) : content?.last(locale))) ??
        null
      );
    },
  );

  core.handle(
    CHECKOUT_ALDINE_ACCOUNT_PLAN_CHANNEL,
    async (_context, plan: unknown): Promise<AldineAccountResult> =>
      account().checkout(PlanSchema.parse(plan)),
  );

  core.handle(
    PREVIEW_ALDINE_ACCOUNT_PLAN_CHANNEL,
    async (_context, plan: unknown): Promise<AldineAccountPlanPreview> =>
      account().previewPlan(PlanSchema.parse(plan)),
  );

  core.handle(
    CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL,
    async (_context, plan: unknown): Promise<AldineAccountResult> =>
      account().changePlan(PlanSchema.parse(plan)),
  );

  core.handle(
    GET_ALDINE_ACCOUNT_PLAN_DISCOUNTS_CHANNEL,
    async (): Promise<Record<string, OctavoPlanDiscount>> =>
      account().planDiscounts(),
  );

  core.handle(
    GET_ALDINE_ACCOUNT_CREDIT_PACKS_CHANNEL,
    async (): Promise<AldineAccountCreditPacks> => account().creditPacks(),
  );

  core.handle(
    BUY_ALDINE_ACCOUNT_CREDITS_CHANNEL,
    async (_context, credits: unknown): Promise<AldineAccountResult> =>
      account().buyCredits(z.number().int().positive().parse(credits)),
  );

  core.handle(
    GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL,
    async (): Promise<AldineAccountReferralsResult> => account().referrals(),
  );

  core.handle(
    CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL,
    async (): Promise<AldineAccountReferralsResult> =>
      account().createReferralLink(),
  );
}
