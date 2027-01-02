import { createHash } from "node:crypto";
import { mkdir, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  AccountError,
  AccountSession,
  createOctavoFetch,
  OctavoClient,
  OctavoError,
  OidcClient,
  signIn,
  type AccountStore,
  type Fetch,
  type OctavoDeviceProof,
  type OctavoNotice,
  type OctavoReferrals,
  type StoredAccount,
  type TesseraConfig,
} from "@pine/tessera-client";
import type { Identity } from "@pine/rc-protocol";
import { syncPasskeyPage } from "./aldineAccountServices";
import { z } from "zod";
import type {
  AldineAccountCreditPacks,
  AldineAccountPage,
  AldineAccountPlanPreview,
  AldineAccountProblem,
  AldineAccountReferralsResult,
  AldineAccountResult,
  AldineAccountStatus,
  AldineAccountUsageHistoryResult,
  AldineAccountUsageResult,
  OctavoPlanDiscount,
  OctavoPlanUsage,
  OctavoUsageHistoryRequest,
  SignInAldineAccountRequest,
  SignOutAldineAccountResult,
} from "../shared/aldineAccount";
import { withFileLock } from "./fileLock";
import { proveDevice } from "./octavoDeviceProof";
import { writePrivateFile, type CredentialStorage } from "./webCredentials";

export { aldineAccountConfig } from "./aldineAccountServices";

/**
 * One file per pair of services: a development build shares the installed
 * Pine's data folder and must not replace its sign-in with a local one. The name
 * comes from what the tokens are for, so a sign-in outlives a new address.
 */
export function accountFile({ issuer, octavoResource }: TesseraConfig): string {
  const services = createHash("sha256").update(`${issuer}\n${octavoResource}`);
  return `aldine-account-${services.digest("hex").slice(0, 12)}`;
}

/** Signing out goes on without the service that does not answer. */
const FAREWELL_TIMEOUT_MS = 3_000;

/** A refresh takes at most 25 seconds, so a running one is waited for. */
const LOCK_TIMEOUT_MS = 30_000;

const StoredAccountSchema = z.object({
  issuer: z.string(),
  /** The resource, under the name it had when it was also the address. */
  octavoUrl: z.string(),
  refreshToken: z.string().min(1),
  identity: z.object({
    sub: z.string().min(1),
    name: z.string().optional(),
    email: z.string().optional(),
    picture: z.string().optional(),
  }),
});

class NoSecureStorageError extends Error {}

/**
 * The refresh token in the user's data folder, encrypted like the web search
 * keys beside it. It names the services it is for and goes to no others.
 */
class EncryptedAccountStore implements AccountStore {
  private readonly file: string;

  constructor(
    directory: string,
    private readonly storage: CredentialStorage,
    private readonly config: TesseraConfig,
  ) {
    this.file = path.join(directory, accountFile(config));
  }

  async read(): Promise<StoredAccount | undefined> {
    let encoded: string;
    try {
      encoded = await readFile(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
    this.requireEncryption();
    const { issuer, octavoUrl, identity, refreshToken } =
      StoredAccountSchema.parse(
        JSON.parse(this.storage.decryptString(Buffer.from(encoded, "base64"))),
      );
    if (
      issuer !== this.config.issuer ||
      octavoUrl !== this.config.octavoResource
    )
      throw new Error("The stored sign-in is for other services.");
    return { identity, refreshToken };
  }

  /** Pine processes that share the data folder take turns. */
  async exclusively<T>(work: () => Promise<T>): Promise<T> {
    await mkdir(path.dirname(this.file), { recursive: true });
    return withFileLock(`${this.file}.lock`, LOCK_TIMEOUT_MS, work);
  }

  async write(account: StoredAccount): Promise<void> {
    this.requireEncryption();
    // As every earlier Pine reads it, which may share the folder.
    const contents = JSON.stringify({
      issuer: this.config.issuer,
      octavoUrl: this.config.octavoResource,
      ...account,
    });
    await writePrivateFile(
      this.file,
      this.storage.encryptString(contents).toString("base64"),
    );
  }

  async clear(): Promise<void> {
    await unlink(this.file).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
  }

  requireEncryption(): void {
    if (!this.storage.isEncryptionAvailable()) throw new NoSecureStorageError();
  }
}

export interface AldineAccountOptions {
  config: TesseraConfig;
  directory: string;
  storage: CredentialStorage;
  fetch: Fetch;
  /** Pine's version, which a notice from Octavo can be for. */
  version: string;
  /** This device's key, which never leaves the main process. */
  deviceIdentity: () => Promise<Identity>;
  /** Opens an address in the system browser. */
  openExternal: (url: string) => Promise<void>;
  onStatus: (status: AldineAccountStatus) => void;
  /** Someone signed in or out; models and web search follow before it ends. */
  onSignedInChange: (signedIn: boolean) => Promise<void>;
  /** The last requests that still need the sign-in; not waited for long. */
  onSigningOut?: () => Promise<void>;
  /** Told each time a window has read the usage. */
  onUsage?: (usage: OctavoPlanUsage) => void;
}

/**
 * The person's Aldine Account in the main process. Tokens leave it only for
 * the agent process; errors and statuses never carry one.
 */
export class AldineAccount {
  private readonly store: EncryptedAccountStore;
  private readonly client: OidcClient;
  private readonly session: AccountSession;
  private readonly octavo: OctavoClient;
  private signingIn: AbortController | undefined;
  private isChangingPlan = false;
  private notice: OctavoNotice | null = null;
  private trialRequest: Promise<void> | undefined;
  /** Octavo declined the trial, and has not offered it again since. */
  private isTrialDeclined = false;
  private trialStartedAt: string | undefined;

  constructor(private readonly options: AldineAccountOptions) {
    const { config, fetch } = options;
    this.store = new EncryptedAccountStore(
      options.directory,
      options.storage,
      config,
    );
    this.client = new OidcClient(config, fetch);
    this.session = new AccountSession(this.client, this.store, {
      onChange: () => void this.signedInChanged(),
    });
    this.octavo = new OctavoClient(
      config.octavoUrl,
      createOctavoFetch({
        octavoUrl: config.octavoUrl,
        accessToken: (rejected) => this.session.accessToken(rejected),
        fetch,
        version: options.version,
        onNotice: (notice) => this.setNotice(notice),
      }),
    );
  }

  get octavoUrl(): string {
    return this.options.config.octavoUrl;
  }

  get isSignedIn(): boolean {
    return this.session.identity !== undefined;
  }

  /** The account's own address, which is also its device directory's. */
  get issuer(): string {
    return this.options.config.issuer;
  }

  /** The stable id of the signed-in person. */
  get userId(): string | undefined {
    return this.session.identity?.sub;
  }

  load(): Promise<void> {
    return this.session.load();
  }

  /** Waits for a refresh under way, whose new token must not be lost. */
  settled(): Promise<void> {
    return this.session.settled();
  }

  status(): AldineAccountStatus {
    if (this.signingIn) return { state: "signing-in" };
    const identity = this.session.identity;
    return identity
      ? {
          state: "signed-in",
          ...(identity.name ? { name: identity.name } : {}),
          ...(identity.email ? { email: identity.email } : {}),
          ...(identity.picture ? { picture: identity.picture } : {}),
          ...(this.notice ? { notice: this.notice } : {}),
          ...(this.trialStartedAt
            ? { trialStartedAt: this.trialStartedAt }
            : {}),
        }
      : { state: "signed-out" };
  }

  /** As the last reply from Octavo had it, here or in the agent process. */
  setNotice(notice: OctavoNotice | null): void {
    if (notice?.id === this.notice?.id) return;
    this.notice = notice;
    if (this.isSignedIn) this.options.onStatus(this.status());
  }

  /** For the agent process only. */
  accessToken(rejected?: string): Promise<string> {
    return this.session.accessToken(rejected);
  }

  /**
   * A token for another service of the account, such as the device directory
   * or the sync service. `rejected` is one that service just refused.
   */
  accessTokenFor(resource: string, rejected?: string): Promise<string> {
    return this.session.accessTokenFor(resource, rejected);
  }

  async signIn({
    pages,
  }: SignInAldineAccountRequest): Promise<AldineAccountResult> {
    // The newest attempt counts: the browser page of an earlier one may be gone.
    this.signingIn?.abort();
    const controller = new AbortController();
    this.signingIn = controller;
    this.options.onStatus(this.status());
    try {
      // Before the browser opens, rather than after all the work in it.
      this.store.requireEncryption();
      await signIn(this.client, {
        pages,
        signal: controller.signal,
        openBrowser: this.options.openExternal,
        keep: async (result) => {
          await this.session.adopt(result);
        },
      });
      if (this.signingIn === controller) this.signingIn = undefined;
      await this.signedInChanged();
      return { ok: true };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    } finally {
      if (this.signingIn === controller) {
        this.signingIn = undefined;
        this.options.onStatus(this.status());
      }
    }
  }

  cancelSignIn(): void {
    this.signingIn?.abort();
  }

  async signOut(): Promise<SignOutAldineAccountResult> {
    this.cancelSignIn();
    if (this.isSignedIn)
      await Promise.race([
        this.options.onSigningOut?.().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, FAREWELL_TIMEOUT_MS)),
      ]);
    const revoked = await this.session.signOut();
    await this.signedInChanged();
    return { revoked };
  }

  async usage(): Promise<AldineAccountUsageResult> {
    if (!this.isSignedIn) return { status: "signed-out" };
    // Shown beside the usage, and as likely to have changed in the browser.
    void this.updateIdentity();
    try {
      return { status: "ready", usage: await this.readUsage() };
    } catch (error) {
      const problem = problemOf(error);
      return problem === "signed-out"
        ? { status: "signed-out" }
        : { status: "failed", problem };
    }
  }

  private async readUsage(): Promise<OctavoPlanUsage> {
    const { userId } = this;
    const usage = await this.octavo.usage();
    if (userId !== undefined && userId === this.userId) {
      this.isTrialDeclined = false;
      this.options.onUsage?.(usage);
    }
    return usage;
  }

  /**
   * Begins the trial of somebody who was invited, right before their first
   * message. Never rejects: the message goes out whatever comes of it.
   */
  beginTrial(): Promise<void> {
    this.trialRequest ??= this.askForTrial().finally(() => {
      this.trialRequest = undefined;
    });
    return this.trialRequest;
  }

  private async askForTrial(): Promise<void> {
    const { userId } = this;
    if (userId === undefined) return;
    try {
      if (!this.isTrialDeclined) {
        const trial = await this.octavo.beginTrial(await this.proof(userId));
        if (userId !== this.userId) return;
        if (trial.state === "active") this.trialStartedAt = trial.startedAt;
      }
    } catch (error) {
      // Anything else may pass, and the next message asks again.
      if (!isTrialDeclined(error)) return;
      if (userId === this.userId) this.isTrialDeclined = true;
    }
    // The message goes out under the plan there is now.
    await this.readUsage().catch(() => undefined);
    if (userId === this.userId) this.options.onStatus(this.status());
  }

  referrals(): Promise<AldineAccountReferralsResult> {
    return this.readReferrals(() => this.octavo.referrals());
  }

  /** Makes the link to invite friends, or answers the one there is. */
  createReferralLink(): Promise<AldineAccountReferralsResult> {
    return this.readReferrals(async (userId) =>
      this.octavo.createReferralLink(await this.proof(userId)),
    );
  }

  private async readReferrals(
    read: (userId: string) => Promise<OctavoReferrals>,
  ): Promise<AldineAccountReferralsResult> {
    const { userId } = this;
    if (userId === undefined) return { ok: false, problem: "signed-out" };
    try {
      return { ok: true, referrals: await read(userId) };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    }
  }

  private async proof(userId: string): Promise<OctavoDeviceProof> {
    return proveDevice(await this.options.deviceIdentity(), userId);
  }

  async usageHistory(
    range: OctavoUsageHistoryRequest,
  ): Promise<AldineAccountUsageHistoryResult> {
    if (!this.isSignedIn) return { status: "failed", problem: "signed-out" };
    try {
      return {
        status: "ready",
        history: await this.octavo.usageHistory(range),
      };
    } catch (error) {
      return { status: "failed", problem: problemOf(error) };
    }
  }

  /** A failure keeps the name and picture as they were. */
  private async updateIdentity(): Promise<void> {
    const changed = await this.session.updateIdentity().catch(() => false);
    if (changed) this.options.onStatus(this.status());
  }

  openPage(page: AldineAccountPage): Promise<AldineAccountResult> {
    return this.open(() =>
      page === "subscription"
        ? this.octavo.portalUrl()
        : `${this.options.config.issuer}/account`,
    );
  }

  async openSyncPasskeyPage(request?: string): Promise<void> {
    await this.options.openExternal(syncPasskeyPage(this.issuer, request));
  }

  checkout(plan: string): Promise<AldineAccountResult> {
    return this.open(() => this.octavo.checkoutUrl(plan));
  }

  async previewPlan(plan: string): Promise<AldineAccountPlanPreview> {
    try {
      return { ok: true, charge: await this.octavo.previewPlan(plan) };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    }
  }

  /** One change at a time, whichever window asks: each can charge the person. */
  async changePlan(plan: string): Promise<AldineAccountResult> {
    if (this.isChangingPlan)
      return { ok: false, problem: "plan-change-unavailable" };
    this.isChangingPlan = true;
    try {
      await this.octavo.changePlan(plan);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        problem: isOutcomeUnknown(error)
          ? "plan-change-unknown"
          : problemOf(error),
      };
    } finally {
      this.isChangingPlan = false;
    }
  }

  async planDiscounts(): Promise<Record<string, OctavoPlanDiscount>> {
    // An Octavo from before has no such list.
    return this.octavo.planDiscounts().catch(() => ({}));
  }

  async creditPacks(): Promise<AldineAccountCreditPacks> {
    try {
      return { ok: true, packs: await this.octavo.creditPacks() };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    }
  }

  buyCredits(credits: number): Promise<AldineAccountResult> {
    return this.open(() => this.octavo.creditsUrl(credits));
  }

  private async open(
    address: () => string | Promise<string>,
  ): Promise<AldineAccountResult> {
    try {
      await this.options.openExternal(await address());
      return { ok: true };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    }
  }

  private async signedInChanged(): Promise<void> {
    if (!this.isSignedIn) this.notice = null;
    this.trialStartedAt = undefined;
    this.isTrialDeclined = false;
    await this.options
      .onSignedInChange(this.isSignedIn)
      .catch((error: unknown) =>
        console.error("Octavo did not follow Aldine Account.", error),
      );
    this.options.onStatus(this.status());
  }
}

/** The request may have arrived, and the payment gone through, all the same. */
function isOutcomeUnknown(error: unknown): boolean {
  return error instanceof OctavoError
    ? error.status >= 500
    : error instanceof AccountError && error.code === "unreachable";
}

const isTrialDeclined = (error: unknown) =>
  error instanceof OctavoError &&
  (error.code === "trial_unavailable" || error.code === "trial_in_review");

function problemOf(error: unknown): AldineAccountProblem {
  if (error instanceof AccountError) return error.code;
  if (error instanceof NoSecureStorageError) return "no-secure-storage";
  if (error instanceof OctavoError)
    switch (error.code) {
      case "invalid_token":
      case "insufficient_scope":
        return "no-access";
      case "account_blocked":
        return "blocked";
      case "plan_closed":
        return "plan-closed";
      case "already_subscribed":
        return "already-subscribed";
      case "payment_failed":
        return "payment-failed";
      case "plan_change_unavailable":
        return "plan-change-unavailable";
      case "referrals_closed":
        return "referrals-closed";
      case "invalid_request":
      case "not_found":
        return "failed";
      default:
        return "unreachable";
    }
  return "failed";
}
