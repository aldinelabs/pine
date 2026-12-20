import { AccountSession, OidcClient, signIn } from "@pine/tessera-client";
import type { FakeTessera } from "@pine/tessera-client/testing";
import type { OctavoAccountAccess } from "../octavoAccount";

/** A real sign-in against the fake services, as the agent gets to use it. */
export async function signedInAccess(
  tessera: FakeTessera,
): Promise<OctavoAccountAccess> {
  const client = new OidcClient(tessera.config, fetch);
  const session = new AccountSession(client, {
    read: () => Promise.resolve(undefined),
    write: () => Promise.resolve(),
    clear: () => Promise.resolve(),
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
