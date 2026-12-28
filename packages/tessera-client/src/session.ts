import { AccountError } from "./errors";
import type { AccountIdentity, OidcClient, TokenSet } from "./oidc";
import type { SignInResult } from "./signIn";

/** What outlives the app: the only secret is the refresh token. */
export interface StoredAccount {
  identity: AccountIdentity;
  refreshToken: string;
}

/** Keeps the signed-in account; the host must encrypt it. */
export interface AccountStore {
  /**
   * Undefined when nobody is signed in; rejects when something is there that
   * cannot be read.
   */
  read(): Promise<StoredAccount | undefined>;
  write(account: StoredAccount): Promise<void>;
  clear(): Promise<void>;
  /**
   * Runs the work while no other process that shares this store runs any.
   * Rejects without running it when that cannot be had.
   */
  exclusively<T>(work: () => Promise<T>): Promise<T>;
}

/** Renewed this long before it ends, so that it lasts through a request. */
const RENEW_BEFORE_MS = 60_000;

/**
 * The signed-in account. A refresh token works once, and using an old one
 * ends every sign-in this person has in Pine, on all devices. So one refresh
 * runs at a time, across processes too, always with the token stored last,
 * and what it brings is stored before it is used.
 */
export class AccountSession {
  private account: StoredAccount | undefined;
  /** By the service (resource) each is for. In memory only. */
  private readonly access = new Map<
    string,
    { token: string; expiresAt: number }
  >();
  /** Also by service. The store lets only one of them run at a time. */
  private readonly refreshing = new Map<string, Promise<string>>();
  private updating: Promise<boolean> | undefined;
  /** The used-up token the store may still hold because a write failed. */
  private spent: string | undefined;

  constructor(
    private readonly client: OidcClient,
    private readonly store: AccountStore,
    private readonly options: {
      /**
       * The sign-in ended, or another process replaced it, without the
       * person asking for it here.
       */
      onChange?: () => void;
      now?: () => number;
    } = {},
  ) {}

  get identity(): AccountIdentity | undefined {
    return this.account?.identity;
  }

  /** What cannot be read counts as signed out: the person signs in again. */
  async load(): Promise<void> {
    this.account = await this.store.read().catch(() => undefined);
  }

  /** Waits for a refresh under way, whose new token must not be lost. */
  async settled(): Promise<void> {
    await Promise.allSettled(this.refreshing.values());
  }

  /** Replaces whoever was signed in. Nothing changes if it cannot be stored. */
  async adopt({ identity, tokens }: SignInResult): Promise<void> {
    await this.settled();
    const previous = await this.store.exclusively(async () => {
      const stored = await this.readStored().catch(() => undefined);
      const former = stored ?? this.account;
      const account = { identity, refreshToken: tokens.refreshToken };
      await this.store.write(account);
      this.forget();
      this.account = account;
      this.keepAccess(this.client.config.octavoResource, tokens);
      return former;
    });
    if (previous)
      void this.client.revoke(previous.refreshToken).catch(() => undefined);
  }

  /**
   * An access token for Octavo that works now. `rejected` is one a server just
   * refused: it is renewed, unless another request has already had it renewed.
   */
  accessToken(rejected?: string): Promise<string> {
    return this.accessTokenFor(this.client.config.octavoResource, rejected);
  }

  /** The same for any service of the account, named by its resource. */
  accessTokenFor(resource: string, rejected?: string): Promise<string> {
    if (!this.account) return Promise.reject(signedOut());
    const underWay = this.refreshing.get(resource);
    if (underWay) return underWay;
    const usable = this.usableToken(resource, rejected);
    if (usable) return Promise.resolve(usable);
    const refreshing = this.store
      .exclusively(() => this.refresh(resource, rejected))
      .finally(() => {
        if (this.refreshing.get(resource) === refreshing)
          this.refreshing.delete(resource);
      });
    this.refreshing.set(resource, refreshing);
    return refreshing;
  }

  /**
   * Reads the person's name, email and picture again. Resolves to whether
   * any of them changed; rejects when they could not be read.
   */
  updateIdentity(): Promise<boolean> {
    this.updating ??= this.readIdentity().finally(() => {
      this.updating = undefined;
    });
    return this.updating;
  }

  private async readIdentity(): Promise<boolean> {
    const accessToken = await this.accessToken();
    const account = this.account;
    if (!account) throw signedOut();
    const before = account.identity;
    const identity = await this.client.profile(before, accessToken);
    if (this.account !== account) throw signedOut();
    if (
      identity.name === before.name &&
      identity.email === before.email &&
      identity.picture === before.picture
    )
      return false;
    account.identity = identity;
    // Only for the next start, so a failure to store it does not matter.
    await this.store
      .exclusively(() => this.storeIdentity(account))
      .catch(() => undefined);
    return this.account === account;
  }

  /** Runs with the store to itself, and leaves its refresh token as it is. */
  private async storeIdentity(account: StoredAccount): Promise<void> {
    const stored = await this.readStored();
    const { identity } = account;
    if (this.account !== account || stored?.identity.sub !== identity.sub)
      return;
    await this.store.write({ ...stored, identity });
    // Signed out while it was being written: that file must not stay.
    if (this.account !== account) await this.store.clear();
  }

  /**
   * Forgets the account here first, whatever the network does, then ends it
   * on the server. Resolves to whether the server confirmed that.
   */
  async signOut(): Promise<boolean> {
    const account = this.account;
    if (!account) return true;
    const before = account.refreshToken;
    const refreshing = [...this.refreshing.values()];
    // Another process may have renewed it since.
    const stored = this.readStored().catch(() => undefined);
    this.forget();
    const latest = (await stored)?.refreshToken ?? before;
    await this.store.clear();
    // A refresh under way has already used the stored token up; what it
    // brings is in `account` by then, and that is what has to be revoked.
    await Promise.allSettled(refreshing);
    return this.client
      .revoke(account.refreshToken === before ? latest : account.refreshToken)
      .catch(() => false);
  }

  private usableToken(resource: string, rejected?: string): string | undefined {
    const now = (this.options.now ?? Date.now)();
    const access = this.access.get(resource);
    return access &&
      access.token !== rejected &&
      access.expiresAt - RENEW_BEFORE_MS > now
      ? access.token
      : undefined;
  }

  private keepAccess(resource: string, tokens: TokenSet): void {
    this.access.set(resource, {
      token: tokens.accessToken,
      expiresAt: tokens.expiresAt,
    });
  }

  /** What the store holds, unless that is known to be used up. */
  private async readStored(): Promise<StoredAccount | undefined> {
    const { spent } = this;
    const stored = await this.store.read();
    return stored?.refreshToken === spent ? undefined : stored;
  }

  /** Runs with the store to itself. */
  private async refresh(resource: string, rejected?: string): Promise<string> {
    // While this waited for its turn, the person may have signed in anew.
    const usable = this.usableToken(resource, rejected);
    if (usable) return usable;
    const account = await this.catchUp();
    let tokens: TokenSet;
    try {
      tokens = await this.client.refresh(account.refreshToken, resource);
    } catch (error) {
      if (
        error instanceof AccountError &&
        error.code === "signed-out" &&
        this.account === account
      ) {
        this.forget();
        await this.store.clear().catch(() => undefined);
        this.options.onChange?.();
      }
      throw error;
    }
    const used = account.refreshToken;
    if (tokens.refreshToken) account.refreshToken = tokens.refreshToken;
    // `signOut` waits for this and revokes the new token.
    if (this.account !== account) throw signedOut();
    if (tokens.refreshToken) {
      if (await this.isSignedOutElsewhere()) {
        this.forget();
        this.options.onChange?.();
        void this.client.revoke(account.refreshToken).catch(() => undefined);
        throw signedOut();
      }
      await this.save(account, used);
    }
    // Signed out while it was being written: that file must not stay.
    if (this.account !== account) {
      await this.store.clear();
      throw signedOut();
    }
    this.keepAccess(resource, tokens);
    return tokens.accessToken;
  }

  /** Follows what other processes did to the account since it was read. */
  private async catchUp(): Promise<StoredAccount> {
    const account = this.account;
    if (!account) throw signedOut();
    let stored: StoredAccount | undefined;
    try {
      stored = await this.readStored();
    } catch {
      // Nobody who could read the token wrote that, so this one is unused.
      return account;
    }
    if (this.account !== account) throw signedOut();
    if (stored) {
      this.spent = undefined;
      if (stored.identity.sub === account.identity.sub) {
        account.refreshToken = stored.refreshToken;
        return account;
      }
      this.account = stored;
      // These are still the former person's.
      this.access.clear();
      this.options.onChange?.();
      return stored;
    }
    // Missing because it could not be saved, not because of a sign-out.
    if (this.spent !== undefined) return account;
    this.forget();
    this.options.onChange?.();
    throw signedOut();
  }

  private async isSignedOutElsewhere(): Promise<boolean> {
    if (this.spent !== undefined) return false;
    return this.store.read().then(
      (stored) => stored === undefined,
      () => false,
    );
  }

  /**
   * If the new token cannot be saved, the used one must not stay behind: the
   * next start would use it again. This session then goes on from memory, and
   * after a restart the person signs in again.
   */
  private async save(account: StoredAccount, used: string): Promise<void> {
    try {
      await this.store.write(account);
      this.spent = undefined;
    } catch {
      this.spent = used;
      await this.store.clear().catch(() => undefined);
    }
  }

  private forget(): void {
    this.account = undefined;
    this.access.clear();
    this.refreshing.clear();
    this.spent = undefined;
  }
}

function signedOut(): AccountError {
  return new AccountError("signed-out", "Not signed in to Aldine Account.");
}
