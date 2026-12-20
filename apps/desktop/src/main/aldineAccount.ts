import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  AccountError,
  AccountSession,
  createOctavoFetch,
  OctavoClient,
  OctavoError,
  OidcClient,
  signIn,
  tesseraConfig,
  type AccountStore,
  type Fetch,
  type StoredAccount,
  type TesseraConfig,
} from "@pine/tessera-client";
import { z } from "zod";
import type {
  AldineAccountPage,
  AldineAccountProblem,
  AldineAccountResult,
  AldineAccountStatus,
  AldineAccountUsageResult,
  SignInAldineAccountRequest,
  SignOutAldineAccountResult,
} from "../shared/aldineAccount";
import { writePrivateFile, type CredentialStorage } from "./webCredentials";

/**
 * Where Aldine Account and Octavo are. The public addresses are not decided
 * yet: until they are set here, Pine has no accounts unless a developer names
 * local ones with PINE_ACCOUNT_ISSUER and PINE_OCTAVO_URL.
 */
const PRODUCTION: { issuer?: string; octavoUrl?: string } = {};

export function aldineAccountConfig(
  env: NodeJS.ProcessEnv,
): TesseraConfig | undefined {
  return tesseraConfig({
    issuer: env.PINE_ACCOUNT_ISSUER ?? PRODUCTION.issuer,
    octavoUrl: env.PINE_OCTAVO_URL ?? PRODUCTION.octavoUrl,
  });
}

const ACCOUNT_FILE = "aldine-account";

const StoredAccountSchema = z.object({
  issuer: z.string(),
  octavoUrl: z.string(),
  refreshToken: z.string().min(1),
  identity: z.object({
    sub: z.string().min(1),
    name: z.string().optional(),
    email: z.string().optional(),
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
    this.file = path.join(directory, ACCOUNT_FILE);
  }

  async read(): Promise<StoredAccount | undefined> {
    try {
      if (!this.storage.isEncryptionAvailable()) return undefined;
      const encoded = await readFile(this.file, "utf8");
      const { issuer, octavoUrl, identity, refreshToken } =
        StoredAccountSchema.parse(
          JSON.parse(
            this.storage.decryptString(Buffer.from(encoded, "base64")),
          ),
        );
      return issuer === this.config.issuer &&
        octavoUrl === this.config.octavoUrl
        ? { identity, refreshToken }
        : undefined;
    } catch {
      // Missing or unreadable: the person signs in again.
      return undefined;
    }
  }

  async write(account: StoredAccount): Promise<void> {
    this.requireEncryption();
    const contents = JSON.stringify({ ...this.config, ...account });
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
  /** Opens an address in the system browser. */
  openExternal: (url: string) => Promise<void>;
  onStatus: (status: AldineAccountStatus) => void;
  /** Someone signed in or out; models and web search follow before it ends. */
  onSignedInChange: (signedIn: boolean) => Promise<void>;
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

  constructor(private readonly options: AldineAccountOptions) {
    const { config, fetch } = options;
    this.store = new EncryptedAccountStore(
      options.directory,
      options.storage,
      config,
    );
    this.client = new OidcClient(config, fetch);
    this.session = new AccountSession(this.client, this.store, {
      onSignedOut: () => void this.signedInChanged(),
    });
    this.octavo = new OctavoClient(
      config.octavoUrl,
      createOctavoFetch({
        octavoUrl: config.octavoUrl,
        accessToken: (rejected) => this.session.accessToken(rejected),
        fetch,
      }),
    );
  }

  get octavoUrl(): string {
    return this.options.config.octavoUrl;
  }

  get isSignedIn(): boolean {
    return this.session.identity !== undefined;
  }

  load(): Promise<void> {
    return this.session.load();
  }

  status(): AldineAccountStatus {
    if (this.signingIn) return { state: "signing-in" };
    const identity = this.session.identity;
    return identity
      ? {
          state: "signed-in",
          ...(identity.name ? { name: identity.name } : {}),
          ...(identity.email ? { email: identity.email } : {}),
        }
      : { state: "signed-out" };
  }

  /** For the agent process only. */
  accessToken(rejected?: string): Promise<string> {
    return this.session.accessToken(rejected);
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
    const revoked = await this.session.signOut();
    await this.signedInChanged();
    return { revoked };
  }

  async usage(): Promise<AldineAccountUsageResult> {
    if (!this.isSignedIn) return { status: "signed-out" };
    try {
      return { status: "ready", usage: await this.octavo.usage() };
    } catch (error) {
      const problem = problemOf(error);
      return problem === "signed-out"
        ? { status: "signed-out" }
        : { status: "failed", problem };
    }
  }

  async openPage(page: AldineAccountPage): Promise<AldineAccountResult> {
    try {
      const url =
        page === "upgrade"
          ? await this.octavo.checkoutUrl()
          : page === "subscription"
            ? await this.octavo.portalUrl()
            : `${this.options.config.issuer}/account`;
      await this.options.openExternal(url);
      return { ok: true };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    }
  }

  private async signedInChanged(): Promise<void> {
    await this.options
      .onSignedInChange(this.isSignedIn)
      .catch((error: unknown) =>
        console.error("Octavo did not follow Aldine Account.", error),
      );
    this.options.onStatus(this.status());
  }
}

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
      case "already_subscribed":
        return "already-subscribed";
      default:
        return "unreachable";
    }
  return "failed";
}
