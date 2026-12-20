import { timingSafeEqual } from "node:crypto";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { AccountError } from "./errors";

/** What the browser shows once the sign-in came back. */
export interface CallbackPage {
  title: string;
  description: string;
}

export interface CallbackPages {
  success: CallbackPage;
  failure: CallbackPage;
}

export interface CallbackResult {
  code: string;
  /** Answers the waiting browser; later calls do nothing. */
  finish(succeeded: boolean): void;
}

export interface CallbackListener {
  redirectUri: string;
  /** Resolves with the first callback that carries this sign-in's state. */
  result: Promise<CallbackResult>;
  close(): void;
}

/**
 * Listens on a random port of 127.0.0.1 for one sign-in (RFC 8252). Anything
 * can send a request there, so one without the right state is turned away and
 * neither ends nor completes the sign-in.
 */
export async function listenForCallback(options: {
  state: string;
  pages: CallbackPages;
  /** The issuer as discovery gives it, and whether it must name itself. */
  issuer: string;
  requiresIssuer: boolean;
}): Promise<CallbackListener> {
  let settle: (result: CallbackResult) => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const result = new Promise<CallbackResult>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  // The caller may stop listening without waiting for the result.
  result.catch(() => undefined);

  let host = "";
  let handled = false;
  const server = createServer((request, response) => {
    const send = (status: number, page: CallbackPage) =>
      respond(response, status, page);
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    // A page elsewhere that resolves its own name to this computer.
    if (
      request.method !== "GET" ||
      request.headers.host !== host ||
      url.pathname !== "/callback"
    ) {
      response.writeHead(404, { Connection: "close" }).end();
      return;
    }
    const parameter = (name: string) => {
      const values = url.searchParams.getAll(name);
      return values.length === 1 ? values[0] : undefined;
    };
    const issuer = url.searchParams.get("iss");
    if (
      handled ||
      !sameText(parameter("state") ?? "", options.state) ||
      (issuer === null ? options.requiresIssuer : issuer !== options.issuer)
    ) {
      send(400, options.pages.failure);
      return;
    }
    const code = parameter("code");
    handled = true;
    if (!code || url.searchParams.has("error")) {
      send(200, options.pages.failure);
      fail(
        new AccountError(
          parameter("error") === "access_denied" ? "denied" : "failed",
          "Aldine Account did not allow the sign-in.",
        ),
      );
      return;
    }
    let finished = false;
    settle({
      code,
      finish: (succeeded) => {
        if (finished) return;
        finished = true;
        send(200, succeeded ? options.pages.success : options.pages.failure);
      },
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    redirectUri: `http://${host}/callback`,
    result,
    close: () => {
      server.close();
      // An answer on its way out still reaches the browser.
      server.closeIdleConnections();
      setTimeout(() => server.closeAllConnections(), 1_000).unref();
    },
  };
}

function sameText(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}

function respond(
  response: ServerResponse,
  status: number,
  page: CallbackPage,
): void {
  const [title, description] = [page.title, page.description].map(escapeHtml);
  response
    .writeHead(status, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      Connection: "close",
    })
    .end(
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;display:grid;place-content:center;min-height:100vh;margin:0;padding:0 24px;box-sizing:border-box;text-align:center}h1{font-size:22px;margin:0 0 8px}p{margin:0;opacity:.7}</style></head><body><h1>${title}</h1><p>${description}</p></body></html>`,
    );
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) => `&#${character.charCodeAt(0)};`,
  );
}
