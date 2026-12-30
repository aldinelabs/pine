import { gunzipSync } from "node:zlib";
import { createHash, randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import type { TesseraConfig } from "../config";

export interface OctavoRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: unknown;
}

interface Answer {
  status?: number;
  headers?: Record<string, string>;
  /** Sent as JSON, or as it is when it is a string. */
  body: unknown;
}

/** The fields of a chat request Octavo takes; any other one is refused. */
const CHAT_FIELDS = new Set(
  (
    "model messages stream stream_options max_tokens max_completion_tokens " +
    "temperature top_p top_k min_p frequency_penalty presence_penalty seed " +
    "stop tools tool_choice tool_stream parallel_tool_calls response_format " +
    "verbosity reasoning_effort reasoning thinking enable_thinking " +
    "chat_template_kwargs prompt_cache_key store prompt_cache_retention"
  ).split(" "),
);

const USER = {
  sub: "user-1",
  email: "ada@example.com",
};
export const FAKE_USAGE = {
  plan: "free",
  windows: [
    { id: "week", usedPercent: 37, resetsAt: "2027-01-20T00:00:00.000Z" },
  ],
  subscription: null,
};

const paidPlan = (id: string, name: string, timesFree: number) => ({
  id,
  name,
  paid: true,
  timesFree,
  usage: `${timesFree}x the usage of Free`,
  prices: { USD: `${timesFree}00` },
});
export const FAKE_CONTENT = {
  locale: "en-US",
  plans: [
    {
      id: "free",
      name: "Free",
      paid: false,
      timesFree: 1,
      usage: "Basic weekly usage",
      prices: null,
    },
    paidPlan("plus", "Plus", 10),
    paidPlan("pro", "Pro", 20),
  ],
  notes: { planValue: "Good value.", planPrice: "Monthly.", credits: "Once." },
  modelNotices: { retains_data: "Kept for a time" },
  changeNotes: [{ subject: "title", to: "fish-1", text: "Shorter titles." }],
  usageHints: {
    lowPercent: 90,
    fastFromPercent: 50,
    fastFactor: 1.5,
    littleLeftPercent: 20,
  },
};

/**
 * Aldine Account and Octavo in this process, for tests. Tokens are for the
 * Octavo at its address unless a resource is named.
 */
export async function startFakeTessera(
  options: { octavoResource?: string } = {},
) {
  const codes = new Map<
    string,
    { challenge: string; nonce: string; redirectUri: string }
  >();
  /** Refresh tokens that still work, with the family they belong to. */
  const refreshTokens = new Map<string, string>();
  const spentTokens = new Map<
    string,
    { family: string; at: number; answer: Answer }
  >();
  /** Refresh tokens that were sent more than once. */
  const reused: string[] = [];
  /** Access tokens that still work, with the service they are for. */
  const accessTokens = new Map<string, string>();
  const tokenRequests: Record<string, string>[] = [];
  const revoked: string[] = [];
  const requests: OctavoRequest[] = [];
  /** What tests change. */
  const behavior = {
    /** The access tokens' lifetime in seconds. */
    expiresIn: 900,
    /** Replaces the answer of the token endpoint. */
    token: undefined as (() => Answer | undefined) | undefined,
    /** What `userinfo` tells besides the ID token's claims. */
    profile: { name: "Ada Example" } as Record<string, unknown>,
    /** Changes the ID token's claims. */
    claims: {} as Record<string, unknown>,
    sendsIssuer: true,
    /** How long a used refresh token gets its first answer again. */
    graceMs: 30_000,
    /** Loses this many answers of the token endpoint on the way. */
    lostTokenAnswers: 0,
    /** Delays the token endpoint, so that requests overlap. */
    tokenDelayMs: 0,
    usage: FAKE_USAGE as unknown,
    /** Answers the flags of the account; Aldine Account's, not Octavo's. */
    features: (): Answer => ({ body: { flags: {} } }),
    content: (): Answer => ({ body: FAKE_CONTENT }),
    models: [
      {
        id: "fish-1",
        object: "model",
        created: 0,
        owned_by: "octavo",
        context_window: 64_000,
        max_output_tokens: 4_000,
        input_modalities: ["text", "image"],
        supports_reasoning: false,
        supports_tools: true,
      },
    ] as unknown[],
    /** Answers an authorized request to Octavo; undefined for the usual. */
    octavo: undefined as
      | ((
          request: OctavoRequest,
        ) => Answer | undefined | Promise<Answer | undefined>)
      | undefined,
  };

  const account = await listen(async (request, response) => {
    const url = new URL(request.url ?? "/", config.issuer);
    switch (url.pathname) {
      case "/.well-known/openid-configuration":
        return send(response, {
          body: {
            issuer: config.issuer,
            authorization_endpoint: `${config.issuer}/oauth2/authorize`,
            token_endpoint: `${config.issuer}/oauth2/token`,
            revocation_endpoint: `${config.issuer}/oauth2/revoke`,
            userinfo_endpoint: `${config.issuer}/oauth2/userinfo`,
            code_challenge_methods_supported: ["S256"],
            authorization_response_iss_parameter_supported:
              behavior.sendsIssuer,
          },
        });
      case "/oauth2/token": {
        const form = await readForm(request);
        tokenRequests.push(form);
        if (behavior.tokenDelayMs)
          await new Promise((resolve) =>
            setTimeout(resolve, behavior.tokenDelayMs),
          );
        const answer = behavior.token?.() ?? answerToken(form);
        if (behavior.lostTokenAnswers > 0) {
          behavior.lostTokenAnswers -= 1;
          response.destroy();
          return;
        }
        return send(response, answer);
      }
      case "/oauth2/revoke": {
        const { token } = await readForm(request);
        revoked.push(token ?? "");
        endFamily(refreshTokens.get(token ?? ""));
        return send(response, { body: {} });
      }
      case "/api/features": {
        const token = request.headers.authorization?.replace(/^Bearer /, "");
        return send(
          response,
          accessTokens.get(token ?? "") === config.issuer
            ? behavior.features()
            : { status: 401, body: { error: { code: "invalid_token" } } },
        );
      }
      case "/oauth2/userinfo":
        return send(
          response,
          accessTokens.has(
            request.headers.authorization?.replace(/^Bearer /, "") ?? "",
          )
            ? { body: { ...USER, ...behavior.profile } }
            : { status: 401, body: {} },
        );
      default:
        return send(response, { status: 404, body: {} });
    }
  });

  const octavo = await listen(async (request, response) => {
    const body = await readBody(request);
    const received: OctavoRequest = {
      method: request.method ?? "",
      path: request.url ?? "",
      headers: request.headers,
      body: body ? (JSON.parse(body) as unknown) : undefined,
    };
    requests.push(received);
    // Open to anyone.
    if (received.path.startsWith("/v1/content?"))
      return send(response, behavior.content());
    const token = request.headers.authorization?.replace(/^Bearer /, "");
    if (!token || accessTokens.get(token) !== config.octavoResource)
      return send(response, octavoError(401, "invalid_token"));
    send(
      response,
      (await behavior.octavo?.(received)) ?? answerOctavo(received),
    );
  });

  const config: TesseraConfig = {
    issuer: account.url,
    octavoUrl: octavo.url,
    octavoResource: options.octavoResource ?? octavo.url,
  };

  /** The services it issues tokens for; it is one of them itself. */
  const resources = new Set([config.octavoResource, config.issuer]);

  function issueTokens(
    family: string,
    resource: string,
    nonce?: string,
  ): Answer {
    const refreshToken = `refresh-${randomUUID()}`;
    const accessToken = `access-${randomUUID()}`;
    refreshTokens.set(refreshToken, family);
    accessTokens.set(accessToken, resource);
    const claims = {
      iss: config.issuer,
      aud: "pine-desktop",
      exp: Math.floor(Date.now() / 1000) + 900,
      ...USER,
      nonce,
      ...behavior.claims,
    };
    return {
      body: {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: "Bearer",
        expires_in: behavior.expiresIn,
        ...(nonce === undefined
          ? {}
          : {
              id_token: `e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`,
            }),
      },
    };
  }

  function endFamily(family: string | undefined): void {
    for (const [token, owner] of refreshTokens)
      if (owner === family) refreshTokens.delete(token);
  }

  function answerToken(form: Record<string, string>): Answer {
    const refused = { status: 400, body: { error: "invalid_grant" } };
    if (
      form.client_id !== "pine-desktop" ||
      !resources.has(form.resource ?? "")
    )
      return { status: 400, body: { error: "invalid_target" } };
    const resource = form.resource ?? "";
    if (form.grant_type === "authorization_code") {
      const grant = codes.get(form.code ?? "");
      codes.delete(form.code ?? "");
      const challenge = createHash("sha256")
        .update(form.code_verifier ?? "")
        .digest("base64url");
      return grant?.challenge === challenge &&
        grant.redirectUri === form.redirect_uri
        ? issueTokens(randomUUID(), resource, grant.nonce)
        : refused;
    }
    const token = form.refresh_token ?? "";
    const spent = spentTokens.get(token);
    if (spent) {
      reused.push(token);
      if (Date.now() - spent.at < behavior.graceMs) return spent.answer;
      endFamily(spent.family);
      return refused;
    }
    const family = refreshTokens.get(token);
    if (!family) return refused;
    refreshTokens.delete(token);
    const answer = issueTokens(family, resource);
    spentTokens.set(token, { family, at: Date.now(), answer });
    return answer;
  }

  function answerOctavo({ method, path, body }: OctavoRequest): Answer {
    switch (path) {
      case "/v1/usage":
        return { body: behavior.usage };
      case "/v1/models":
      case "/v1/models?test=true":
        return { body: { object: "list", data: behavior.models } };
      case "/v1/billing/checkout":
        return { body: { url: "https://pay.example.com/checkout" } };
      case "/v1/billing/plan/preview":
        return {
          body: {
            charge:
              (body as { plan: string }).plan === "pro"
                ? { amount: "321", currency: "USD" }
                : null,
          },
        };
      case "/v1/billing/plan":
        return { status: 204, body: "" };
      case "/v1/billing/plans":
        return {
          body: {
            plans: [
              { plan: "plus", prices: { USD: "499", CNY: "3500" } },
              {
                plan: "pro",
                prices: { USD: "999", CNY: "6900" },
                discount: { prices: { USD: "499" }, payments: 1 },
              },
            ],
          },
        };
      case "/v1/billing/credits":
        return {
          body:
            method === "POST"
              ? { url: "https://pay.example.com/credits" }
              : {
                  packs: [
                    { credits: 600, prices: { USD: "500", CNY: "3500" } },
                    { credits: 1_300, prices: null },
                  ],
                },
        };
      case "/v1/billing/portal":
        return { body: { url: "https://pay.example.com/portal" } };
      case "/v1/search":
        return {
          body: {
            results: [
              {
                url: "https://example.com",
                title: "Example",
                excerpts: ["An example."],
              },
            ],
          },
        };
      case "/v1/extract":
        return {
          body: {
            results: [
              {
                url: "https://example.com",
                title: "Example",
                full_content: "The whole example.",
              },
            ],
          },
        };
      case "/v1/chat/completions":
        if (refusedChat(body))
          return octavoError(400, "invalid_request", {
            message: refusedChat(body),
          });
        return chatAnswer(
          "Hello from Octavo",
          (body as { model: string }).model,
          0.0125,
        );
      default:
        return octavoError(404, "model_not_found");
    }
  }

  return {
    config,
    behavior,
    /** The bodies the token endpoint got. */
    tokenRequests,
    reused,
    revoked,
    /** Every request Octavo got, refused ones included. */
    requests,
    /**
     * What the person does in the browser: opens the sign-in page, agrees,
     * and is sent back. `change` alters the way back.
     */
    async browse(
      url: string,
      change: (callback: URL) => void = () => undefined,
    ): Promise<{ status: number; text: string }> {
      const request = new URL(url).searchParams;
      const code = `code-${randomUUID()}`;
      const redirectUri = request.get("redirect_uri") ?? "";
      codes.set(code, {
        challenge: request.get("code_challenge") ?? "",
        nonce: request.get("nonce") ?? "",
        redirectUri,
      });
      const callback = new URL(redirectUri);
      callback.searchParams.set("code", code);
      callback.searchParams.set("state", request.get("state") ?? "");
      if (behavior.sendsIssuer) callback.searchParams.set("iss", config.issuer);
      change(callback);
      const response = await fetch(callback);
      return { status: response.status, text: await response.text() };
    },
    resources,
    /** The service a working access token is for. */
    resourceOf: (token: string) => accessTokens.get(token),
    /** Octavo refuses every access token given out so far. */
    expireAccessTokens: () => accessTokens.clear(),
    /** The account's sign-ins end on the server. */
    endSignIns: () => refreshTokens.clear(),
    isRefreshTokenValid: (token: string) => refreshTokens.has(token),
    async close(): Promise<void> {
      await Promise.all([account.close(), octavo.close()]);
    },
  };
}

export type FakeTessera = Awaited<ReturnType<typeof startFakeTessera>>;

/** What Octavo would not take in a chat request. */
function refusedChat(body: unknown): string | undefined {
  const request = body as Record<string, unknown>;
  const field = Object.keys(request).find((name) => !CHAT_FIELDS.has(name));
  if (field) return `\`${field}\` is not supported.`;
  const tools = (request.tools ?? []) as { type: string }[];
  if (tools.some(({ type }) => type !== "function"))
    return "Only tools of type `function` are supported.";
  const parts = ((request.messages ?? []) as { content: unknown }[]).flatMap(
    ({ content }) =>
      Array.isArray(content)
        ? (content as {
            type: string;
            image_url?: { url: string };
            video_url?: { url: string };
          }[])
        : [],
  );
  return parts.every(
    ({ type, image_url, video_url }) =>
      type === "text" ||
      (type === "image_url" && image_url?.url.startsWith("data:")) ||
      (type === "video_url" && video_url?.url.startsWith("data:")),
  )
    ? undefined
    : "A message part has an unsupported type.";
}

export function octavoError(
  status: number,
  code: string,
  more: { message?: string; resetsAt?: string } = {},
  headers?: Record<string, string>,
): Answer {
  return {
    status,
    ...(headers ? { headers } : {}),
    body: { error: { code, message: `Octavo says ${code}.`, ...more } },
  };
}

/** A streamed reply, as OpenAI's API sends it. */
export function chatAnswer(
  text: string,
  model: string,
  /** In USD, as Octavo states it; left out when it cannot tell. */
  cost?: number,
  /** How long the prompt cache is kept, in seconds; left out when unknown. */
  cacheTtlSeconds?: number,
): Answer {
  const base = { id: "chat-1", object: "chat.completion.chunk", created: 0 };
  const chunks = [
    ...text.split(/(?<= )/).map((content) => ({
      choices: [{ index: 0, delta: { role: "assistant", content } }],
    })),
    { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
    {
      choices: [],
      usage: {
        prompt_tokens: 1_000,
        completion_tokens: 500,
        total_tokens: 1_500,
        ...(cost === undefined ? {} : { cost }),
        ...(cacheTtlSeconds === undefined
          ? {}
          : { cache_ttl_seconds: cacheTtlSeconds }),
      },
    },
  ];
  return {
    headers: { "Content-Type": "text/event-stream" },
    body: `${chunks
      .map(
        (chunk) => `data: ${JSON.stringify({ ...base, model, ...chunk })}\n\n`,
      )
      .join("")}data: [DONE]\n\n`,
  };
}

async function listen(
  handle: (request: IncomingMessage, response: ServerResponse) => unknown,
): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer((request, response) => {
    void (async () => handle(request, response))().catch((error: unknown) =>
      send(response, { status: 500, body: String(error) }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

function send(response: ServerResponse, answer: Answer): void {
  response.writeHead(answer.status ?? 200, {
    "Content-Type": "application/json",
    ...answer.headers,
  });
  response.end(
    typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body),
  );
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const body = Buffer.concat(chunks);
  return (
    request.headers["content-encoding"] === "gzip" ? gunzipSync(body) : body
  ).toString("utf8");
}

async function readForm(
  request: IncomingMessage,
): Promise<Record<string, string>> {
  return Object.fromEntries(new URLSearchParams(await readBody(request)));
}
