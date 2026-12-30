# @pine/tessera-client

The public contract between a client such as Pine and two services: **Aldine Account**
(an OpenID Connect provider) and **Octavo** (models, web search and usage).

- `oidc.ts`: discovery, the authorization code flow with PKCE S256, refresh and revocation.
- `loopback.ts`: the `http://127.0.0.1:{port}/callback` listener a sign-in comes back to.
- `signIn.ts`: one whole sign-in, from the browser to the tokens.
- `session.ts`: the signed-in account. It keeps the access token in memory, refreshes it once
  at a time and stores every rotated refresh token before using what came with it.
- `octavo.ts`: usage, billing links, the prices of an account with a discount, and a `fetch` that authorizes requests to Octavo.
- `content.ts`: what Octavo wants shown about itself: plans, notes, notices and when to warn.
- `errors.ts`: the error codes of both services.
- `testing/`: both services in one process, for tests.

It has no runtime dependencies and knows nothing about Electron. `fetch`, the browser and the
storage of the refresh token come from the host.
