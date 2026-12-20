#!/usr/bin/env bun
/**
 * Checks, without signing anyone in, that the Aldine Account and Octavo that
 * Pine would use accept Pine: the issuer's discovery document reads as Pine
 * reads it, its authorization endpoint takes Pine's own request (client id,
 * loopback redirect, scopes, PKCE and the Octavo resource) and sends it on to
 * the sign-in page, and Octavo answers an unsigned request with its own
 * `invalid_token` error.
 *
 * The services are the ones Pine is built with, or PINE_ACCOUNT_ISSUER and
 * PINE_OCTAVO_URL. While Pine has no Octavo address, the planned one is used
 * and an Octavo that cannot be reached is only reported.
 *
 * Usage: bun run verify:account
 */
import {
  ACCOUNT_SCOPES,
  OidcClient,
  readOctavoError,
  tesseraConfig,
} from "@pine/tessera-client";
import {
  aldineAccountConfig,
  ALDINE_ACCOUNT_SERVICES,
} from "../src/main/aldineAccountServices";

const PLANNED_OCTAVO_URL = "https://octavo.aldine.cn";

const built = aldineAccountConfig(process.env);
const config =
  built ??
  tesseraConfig({
    issuer: process.env.PINE_ACCOUNT_ISSUER ?? ALDINE_ACCOUNT_SERVICES.issuer,
    octavoUrl: process.env.PINE_OCTAVO_URL ?? PLANNED_OCTAVO_URL,
  });
if (!config) {
  console.error("No usable Aldine Account address.");
  process.exit(1);
}

let failed = false;
const pass = (message: string) => console.log(`ok    ${message}`);
const fail = (message: string) => {
  failed = true;
  console.log(`FAIL  ${message}`);
};
const note = (message: string) => console.log(`note  ${message}`);

console.log(`Aldine Account  ${config.issuer}`);
console.log(
  `Octavo          ${config.octavoUrl}${built ? "" : " (planned; Pine has no Octavo address yet)"}`,
);

const client = new OidcClient(config, fetch);
const discovery = await client.discover().catch((error: unknown) => {
  fail(`discovery: ${String(error)}`);
  return undefined;
});

if (discovery) {
  pass("discovery reads as Pine reads it");
  const raw = (await (
    await fetch(`${config.issuer}/.well-known/openid-configuration`)
  ).json()) as Record<string, unknown>;
  const includes = (field: string, values: readonly string[]) => {
    const list = raw[field];
    const missing = Array.isArray(list)
      ? values.filter((value) => !list.includes(value))
      : values;
    if (missing.length) fail(`${field} lacks ${missing.join(", ")}`);
    else pass(`${field} has ${values.join(", ")}`);
  };
  includes("scopes_supported", ACCOUNT_SCOPES);
  includes("grant_types_supported", ["authorization_code", "refresh_token"]);
  includes("token_endpoint_auth_methods_supported", ["none"]);
  if (discovery.sendsIssuer) pass("callbacks name the issuer (RFC 9207)");
  else note("callbacks do not name the issuer");
  if (discovery.revocationEndpoint) pass("sign-out revokes on the server");
  else fail("no revocation endpoint: signing out would leave tokens valid");

  // Pine's own request, sent to a port nobody listens on: only the answer of
  // the authorization endpoint itself is read.
  const redirectUri = "http://127.0.0.1:9/callback";
  const request = client.authorizationUrl(discovery, {
    redirectUri,
    state: "verify",
    nonce: "verify",
    challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  });
  const response = await fetch(request, { redirect: "manual" });
  await response.body?.cancel();
  const location = response.headers.get("location");
  const next = location ? new URL(location, request) : undefined;
  if (!next) {
    fail(`authorization answered HTTP ${response.status} without a redirect`);
  } else if (next.href.startsWith(redirectUri)) {
    fail(
      `authorization refused: ${next.searchParams.get("error")} ${next.searchParams.get("error_description") ?? ""}`,
    );
  } else if (next.origin !== new URL(config.issuer).origin) {
    fail(`authorization sent the browser elsewhere: ${next.origin}`);
  } else if (next.searchParams.has("error")) {
    fail(
      `authorization refused: ${next.searchParams.get("error")} ${next.searchParams.get("error_description") ?? ""}`,
    );
  } else {
    pass(`authorization takes Pine's request and opens ${next.pathname}`);
  }
}

try {
  const response = await fetch(`${config.octavoUrl}/v1/usage`, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  const error = response.ok ? undefined : await readOctavoError(response);
  if (response.status === 401 && error?.code === "invalid_token")
    pass("Octavo asks for an Aldine Account token");
  else
    fail(
      `Octavo answered an unsigned request with HTTP ${response.status}${error ? ` (${error.code})` : ""}`,
    );
} catch (error) {
  const message = `Octavo cannot be reached: ${String(error)}`;
  if (built) fail(message);
  else note(message);
}

process.exit(failed ? 1 : 0);
