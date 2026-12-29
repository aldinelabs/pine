# @pine/rc-web

The page other devices open for Pine's Remote Control, served at
`https://rc.aldine.cn`. It pairs by QR code or link, keeps the device's key and
the paired computers in IndexedDB, and opens one WebRTC DataChannel to the
desktop. A service worker sends every request from the embedded
`/pine/<token>/` page through that channel to the desktop's local web
server, so the device runs the desktop's own web interface.

The build writes the version in `apps/desktop/package.json` to
`/version.json`. A desktop that is a big release behind it pauses Remote
Control until it is updated; see
[远程控制](../../docs/architecture/remote-control.md#版本).

It is a static site with no server code. The signaling service it talks to is
`apps/rc-signal`; the protocol is `packages/rc-protocol`.

## Develop

```sh
bun run --filter @pine/rc-web build
bun run --filter @pine/rc-web preview   # http://localhost:5180
```

Use the preview, not `vite` dev: Chromium does not register the development
service worker reliably. To pair a local desktop with the local page, run a
signaling service that allows `http://localhost:5180` and start Pine with:

```sh
PINE_RC_PAGE_ORIGIN=http://localhost:5180 \
PINE_RC_SIGNALING=http://localhost:8788 bun run dev
```

Set `VITE_ALDINE_ACCOUNT_URL` when building to sign in with a local Aldine
Account. It has to know the client `pine-rc` with the redirect address
`http://localhost:5180/callback`, and allow that origin (CORS) for
`/oauth2/token`, `/oauth2/revoke`, `/api/devices` and
`/api/features`.

## Signing in

Signing in brings only the cloud features, which Aldine Account opens for one
account at a time ([开关](../../docs/account-sync.md#开关)). So the page does not
mention it: open `/#account`. For an account that has them, the page then lists
its computers; for any other it stays as it is.

`src/account/` signs in, remembers who did, and loads the list;
`src/accountDevices.ts` is the only file that talks to the device directory
and connects to computers of the account. What is kept where, and how
tabs share one refresh token, is in
[远程控制](../../docs/architecture/remote-control.md#网页的登录).

## Interface

The page uses Vue with shadcn-vue in the same style and olive palette as the
desktop app (`components.json`), so it looks like the Pine it embeds. Add
components from this directory with `bun run --bun shadcn-vue add <name>`, and
keep `src/components/ui/` as the CLI generates it. Text lives in
`src/i18n/locales/`; the page follows the language chosen inside the embedded
Pine, which shares its origin, and otherwise the browser's.

## Pine in the cloud

`bun run build:cloud` builds another page into `dist-cloud`, from
`src/cloud/` and the same components, texts and styles: signing in with
Aldine Account, starting, and the way back to the list of computers. The
service that runs Pine serves it at the root of its own site, with Pine at
`/pine/` in a frame, and answers:

| Request                     | Answer                                                                |
| --------------------------- | --------------------------------------------------------------------- |
| `GET /cloud/session`        | `204` signed in, `401` not, `503` not set up                          |
| `GET /cloud/sign-in`        | Starts signing in; comes back to `/`, `/?sign-in=refused` or `failed` |
| `POST /cloud/sign-out`      | `204`                                                                 |
| `GET /cloud/machine/status` | `{ "state": "asleep" \| "stopping" \| "waking" \| "awake" }`          |

Pine's frame reports with `pine-cloud-state` (`state` as above, or
`offline`, `failed`, `empty`) and `pine-cloud-signed-out`.

The two pages must never share an origin: this one holds the keys of paired
computers. They only link to each other, each address set when the page is
built:

- `VITE_PINE_CLOUD_URL` for `bun run build`: adds Pine in the cloud to the
  list of computers, for accounts with the cloud features. Unset, as on the live
  page, the list does not mention it.
- `VITE_PINE_RC_URL` for `bun run build:cloud`: the way back, by default
  `https://rc.aldine.cn`. The link ends in `#computers`, which shows the list
  instead of connecting to the last computer.

## Deploy to EdgeOne Pages

EdgeOne builds the site from `main` on every push:

| Setting          | Value                                                                             |
| ---------------- | --------------------------------------------------------------------------------- |
| Root directory   | `apps/rc-web`                                                                     |
| Install command  | `npm install -g bun@1.3.4 && bun install --frozen-lockfile --filter @pine/rc-web` |
| Build command    | `bun run build`                                                                   |
| Output directory | `dist`                                                                            |

`dist/edgeone.json` sets the response headers, and serves the page at
`/callback`, where Aldine Account sends people back to. The custom domain
`rc.aldine.cn` needs HTTPS: service workers, WebRTC and Web Crypto refuse
plain HTTP.

The signaling service must list the page origin in `RC_SIGNAL_ORIGINS`.

Deploy only what this repository builds. Whoever can change this site can
serve code that uses a paired device's key, so protect the EdgeOne account and
the DNS for `aldine.cn` with two-factor sign-in.

## Policies the site depends on

- The embedded Pine inherits this site's Content Security Policy, because its
  responses are made by the service worker. The policy therefore only sets
  `frame-ancestors`, `object-src` and `base-uri`; Pine's own page brings its
  own policy.
- Pine answers `X-Frame-Options: DENY`; the worker rewrites it to
  `SAMEORIGIN` so this site's page can embed it and other sites still cannot.
- Changing the domain loses every paired device: keys live in the origin's
  storage.
