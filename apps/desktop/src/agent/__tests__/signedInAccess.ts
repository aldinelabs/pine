import {
  AccountSession,
  OidcClient,
  signIn,
  type StoredAccount,
} from "@pine/tessera-client";
import type { FakeTessera } from "@pine/tessera-client/testing";
import type { OctavoAccountAccess } from "../octavoAccount";

/** A real sign-in against the fake services, as the agent gets to use it. */
export async function signedInAccess(
  tessera: FakeTessera,
): Promise<OctavoAccountAccess> {
  const client = new OidcClient(tessera.config, fetch);
  let stored: StoredAccount | undefined;
  const session = new AccountSession(client, {
    read: () => Promise.resolve(stored),
    write: (account) => {
      stored = account;
      return Promise.resolve();
    },
    clear: () => Promise.resolve(),
    exclusively: (work) => work(),
  });
  const page = { title: "", description: "" };
  await signIn(client, {
    pages: { success: page, failure: page },
    keep: (result) => session.adopt(result),
    openBrowser: (url) => {
      void tessera.browse(url);
      return Promise.resolve();
    },
  });
  return {
    octavoUrl: tessera.config.octavoUrl,
    accessToken: (rejected) => session.accessToken(rejected),
  };
}
