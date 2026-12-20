import { AccountError } from "./errors";
import type { AccountIdentity, OidcClient } from "./oidc";
import type { SignInResult } from "./signIn";

/** What outlives the app: the only secret is the refresh token. */
export interface StoredAccount {
  identity: AccountIdentity;
  refreshToken: string;
}

/** Keeps the signed-in account; the host must encrypt it. */
export interface AccountStore {
  read(): Promise<StoredAccount | undefined>;
  write(account: StoredAccount): Promise<void>;
  clear(): Promise<void>;
}

/** Renewed this long before it ends, so that it lasts through a request. */
const RENEW_BEFORE_MS = 60_000;

/**
 * The signed-in account. Refresh tokens work once, and using an old one ends
 * the sign-in, so one refresh runs at a time and everyone waits for it.
 */
export class AccountSession {
  private account: StoredAccount | undefined;
  /** In memory only. */
  private access: { token: string; expiresAt: number } | undefined;
  private refreshing: Promise<string> | undefined;

  constructor(
    private readonly client: OidcClient,
    private readonly store: AccountStore,
    private readonly options: {
      /** The sign-in ended without the person asking for it. */
      onSignedOut?: () => void;
      now?: () => number;
    } = {},
  ) {}

  get identity(): AccountIdentity | undefined {
    return this.account?.identity;
  }

  async load(): Promise<void> {
    this.account = await this.store.read();
  }

  /** Replaces whoever was signed in. Nothing changes if it cannot be stored. */
  async adopt({ identity, tokens }: SignInResult): Promise<void> {
    await this.refreshing?.catch(() => undefined);
    const previous = this.account;
    const account = { identity, refreshToken: tokens.refreshToken };
    await this.store.write(account);
    this.account = account;
    this.access = { token: tokens.accessToken, expiresAt: tokens.expiresAt };
    if (previous)
      void this.client.revoke(previous.refreshToken).catch(() => undefined);
  }

  /**
   * An access token that works now. `rejected` is one a server just refused:
   * it is renewed, unless another request has already had it renewed.
   */
  accessToken(rejected?: string): Promise<string> {
    if (!this.account) return Promise.reject(signedOut());
    if (this.refreshing) return this.refreshing;
    const now = (this.options.now ?? Date.now)();
    if (
      this.access &&
      this.access.token !== rejected &&
      this.access.expiresAt - RENEW_BEFORE_MS > now
    )
      return Promise.resolve(this.access.token);
    const refreshing = this.refresh(this.account).finally(() => {
      if (this.refreshing === refreshing) this.refreshing = undefined;
    });
    this.refreshing = refreshing;
    return refreshing;
  }

  /**
   * Forgets the account here first, whatever the network does, then ends it
   * on the server. Resolves to whether the server confirmed that.
   */
  async signOut(): Promise<boolean> {
    const account = this.account;
    if (!account) return true;
    const refreshing = this.refreshing;
    this.forget();
    await this.store.clear();
    // A refresh under way has already used the stored token up; what it
    // brings is in `account` by then, and that is what has to be revoked.
    await refreshing?.catch(() => undefined);
    return this.client.revoke(account.refreshToken).catch(() => false);
  }

  private async refresh(account: StoredAccount): Promise<string> {
    try {
      const tokens = await this.client.refresh(account.refreshToken);
      if (tokens.refreshToken) account.refreshToken = tokens.refreshToken;
      if (this.account !== account) throw signedOut();
      if (tokens.refreshToken)
        // The old token is spent, so this session goes on with the new one
        // even if it could not be saved; only a restart would need it.
        await this.store.write(account).catch(() => undefined);
      // Signed out while it was being written: that file must not stay.
      if (this.account !== account) {
        await (this.account
          ? this.store.write(this.account)
          : this.store.clear());
        throw signedOut();
      }
      this.access = { token: tokens.accessToken, expiresAt: tokens.expiresAt };
      return tokens.accessToken;
    } catch (error) {
      if (
        error instanceof AccountError &&
        error.code === "signed-out" &&
        this.account === account
      ) {
        this.forget();
        await this.store.clear().catch(() => undefined);
        this.options.onSignedOut?.();
      }
      throw error;
    }
  }

  private forget(): void {
    this.account = undefined;
    this.access = undefined;
    this.refreshing = undefined;
  }
}

function signedOut(): AccountError {
  return new AccountError("signed-out", "Not signed in to Aldine Account.");
}
