import type { DeviceWindowTexts } from "../../shared/deviceLinks";
import type { DeviceLinkState } from "../remote/deviceLink";

/** Followed by the page's only link; no Pine serves anything there. */
export const RETRY_PATH = "/.pine-link/retry";
export const STATUS_PATH = "/.pine-link/status";

const STYLE = `
:root { color-scheme: light dark; }
body { margin: 0; min-height: 100vh; box-sizing: border-box; padding: 32px;
  display: grid; place-content: center; justify-items: center; gap: 8px;
  text-align: center; font: 14px/1.5 system-ui, sans-serif;
  background: light-dark(#fff, #171717); color: light-dark(#171717, #fafafa); }
h1 { margin: 0; font-size: 18px; font-weight: 600; }
p { margin: 0; max-width: 420px; color: light-dark(#737373, #a3a3a3); }
.code { margin: 16px 0 0; font: 600 36px/1.2 ui-monospace, monospace;
  letter-spacing: 0.08em; color: inherit; }
a { margin-top: 16px; padding: 7px 14px; border-radius: 10px;
  font-weight: 500; text-decoration: none;
  background: light-dark(#171717, #fafafa); color: light-dark(#fafafa, #171717); }
a:focus-visible { outline: 2px solid light-dark(#737373, #a3a3a3);
  outline-offset: 2px; }
`;

/** What a device's window shows while its Pine cannot. It runs no script. */
export function deviceStatusPage(
  state: DeviceLinkState,
  name: string,
  texts: DeviceWindowTexts,
): string {
  const { title, description } =
    state.state === "failed"
      ? texts.problems[state.problem]
      : state.state === "confirming"
        ? texts.confirming
        : texts.connecting;
  const code =
    state.state === "confirming"
      ? `<p class="code">${escapeHtml(`${state.code.slice(0, 3)} ${state.code.slice(3)}`)}</p>`
      : "";
  const retry =
    state.state === "failed"
      ? `<a href="${RETRY_PATH}">${escapeHtml(texts.retry)}</a>`
      : "";
  return `<!doctype html><html lang="${escapeHtml(texts.locale)}"><head><meta charset="utf-8"><title>${escapeHtml(name)}</title><style>${STYLE}</style></head><body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p>${code}${retry}</body></html>`;
}

export function statusResponse(page: string): Response {
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      "Cache-Control": "no-store",
    },
  });
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) => `&#${character.charCodeAt(0)};`,
  );
}
