import { z } from "zod";
import {
  CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL,
  GET_ALDINE_ACCOUNT_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_CHANNEL,
  OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL,
  SIGN_IN_ALDINE_ACCOUNT_CHANNEL,
  SIGN_OUT_ALDINE_ACCOUNT_CHANNEL,
  type AldineAccountResult,
  type AldineAccountStatus,
  type AldineAccountUsageResult,
  type SignOutAldineAccountResult,
} from "../../../shared/aldineAccount";
import type { AldineAccount } from "../../aldineAccount";
import type { PineCore } from "../pineCore";

const PageSchema = z.object({
  title: z.string().max(200),
  description: z.string().max(500),
});
const SignInRequestSchema = z.object({
  pages: z.object({ success: PageSchema, failure: PageSchema }),
});

export function registerAldineAccountRequests(
  core: Pick<PineCore, "account" | "handle">,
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
      account().openPage(
        z.enum(["account", "upgrade", "subscription"]).parse(page),
      ),
  );
}
