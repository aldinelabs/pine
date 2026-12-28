import {
  deriveRoomId,
  fromBase64Url,
  readPairingUrl,
  toBase64Url,
  type Identity,
} from "@pine/rc-protocol";
import { loadDevices, type ListedDevice } from "./account/devices";
import {
  accountState,
  adopt,
  currentToken,
  dropToken,
  endSession,
} from "./account/session";
import {
  CALLBACK_PATH,
  SignInError,
  beginSignIn,
  finishSignIn,
  takeAttempt,
} from "./account/signIn";
import {
  connectDevice,
  registerDevice,
  removeDevice,
  type AccountDevice,
  type AccountLinkStage,
} from "./accountDevices";
import { serveRequest } from "./bridge";
import {
  PINE_PREFIX,
  type BridgeRequest,
  type ShellHello,
} from "./bridgeMessages";
import { createApp } from "vue";
import App from "./App.vue";
import { i18n, t, type MessageKey } from "./i18n";
import "./index.css";
import { LinkError, connect, type Link, type LinkStage } from "./link";
import { answerPine, createPineFrame } from "./pineFrame";
import { followScheme } from "./scheme";
import { CLOUD_URL, COMPUTERS_HASH } from "./siteLinks";
import {
  deviceIdentity,
  forgetHost,
  keepStorage,
  listHosts,
  saveHost,
  type StoredHost,
} from "./store";
import { view, type Message, type ViewAction } from "./view";

const PAIRING_ANSWER_TIMEOUT_MS = 120_000;
const ANSWER_TIMEOUT_MS = 15_000;
const PAIRED_TIMEOUT_MS = 10_000;

const root = document.getElementById("app")!;
/** Names this page to the service worker, so it knows where to send requests. */
const token = crypto.randomUUID();
let identity: Identity;
let link: Link | undefined;
let host: StoredHost | undefined;
let frame: HTMLIFrameElement | undefined;
/** Each connection attempt; a newer one makes older results irrelevant. */
let attempt = 0;
/** Ends a first connection that waits for someone to agree. */
let waiting: AbortController | undefined;
/** What to show again if the browser comes back without signing in. */
let beforeSignIn: (() => void) | undefined;
/** The person's other tabs of this page. */
const tabs = new BroadcastChannel("pine-rc");

/** Shows a message above Pine, or in its place before Pine has loaded. */
function status(message: Message, ...actions: ViewAction[]): void {
  view.value = { kind: "status", message, busy: true, actions };
}

/** Like status, but nothing is in progress: the person decides what next. */
function notice(message: Message, ...actions: ViewAction[]): void {
  view.value = { kind: "status", message, busy: false, actions };
}

const chooseAnother: ViewAction = {
  label: "otherComputers",
  run: () => void showList(),
};

function failure(error: unknown, name: string): Message {
  const reason = error instanceof LinkError ? error.reason : "failed";
  return { key: reason, values: { name } };
}

function stageMessage(
  stage: LinkStage,
  name: string,
  pairing: boolean,
): Message {
  if (stage === "waiting")
    return pairing
      ? { key: "confirmOnComputer" }
      : { key: "connecting", values: { name } };
  if (stage === "connecting") return { key: "handshaking" };
  return pairing ? { key: "pairing" } : { key: "connecting", values: { name } };
}

function deviceName(): string {
  const agent = navigator.userAgent;
  if (/iPad/.test(agent)) return "iPad";
  if (/iPhone/.test(agent)) return "iPhone";
  if (/Android/.test(agent)) return "Android";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Firefox\//.test(agent)
      ? "Firefox"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Safari\//.test(agent)
          ? "Safari"
          : undefined;
  const system = /Windows/.test(agent)
    ? "Windows"
    : /Mac OS X/.test(agent)
      ? "macOS"
      : /CrOS/.test(agent)
        ? "ChromeOS"
        : /Linux/.test(agent)
          ? "Linux"
          : undefined;
  if (browser && system) return `${browser} · ${system}`;
  return browser ?? system ?? t("device");
}

function showPine(): void {
  // From here on the computer's own page runs in this origin.
  dropToken();
  view.value = { kind: "pine" };
  if (frame && frame.dataset.host === host?.id) return;
  frame?.remove();
  frame = createPineFrame(`${PINE_PREFIX}${token}/`);
  frame.dataset.host = host?.id ?? "";
  root.append(frame);
}

function lost(closed: Link): void {
  if (link !== closed) return;
  link = undefined;
  const current = host;
  if (!current) return;
  notice(
    { key: "disconnected", values: { name: current.name } },
    { label: "reconnect", run: () => void open(current), primary: true },
    chooseAnother,
  );
  // Coming back to the device is the usual way a connection is lost.
  if (document.visibilityState === "visible") void open(current);
}

async function finishLink(next: Link, target: StoredHost, mine: number) {
  if (mine !== attempt) {
    next.close();
    return;
  }
  const previous = link;
  link = next;
  previous?.close();
  host = target;
  await saveHost({ ...target, lastConnectedAt: Date.now() });
  if (mine === attempt && link === next) showPine();
}

/** False, with the sign-in page on screen, when nobody is signed in. */
async function requireAccount(pairing?: string): Promise<boolean> {
  const { state } = await accountState();
  if (state === "signed-in") return true;
  showSignIn(state === "expired" ? "signInExpired" : undefined, pairing);
  return false;
}

/**
 * Connects to a paired computer. `device` is the same computer as the account
 * knows it: if it no longer listens for this pair, it is asked anew.
 */
async function open(target: StoredHost, device?: AccountDevice): Promise<void> {
  const mine = ++attempt;
  if (!(await requireAccount()) || mine !== attempt) return;
  releaseConnection(host?.id === target.id);
  status({ key: "connecting", values: { name: target.name } }, chooseAnother);
  let next: Link | undefined;
  try {
    next = await connect({
      signaling: target.signaling,
      room: await deriveRoomId(fromBase64Url(target.roomSecret), "device"),
      identity,
      hostKey: fromBase64Url(target.id),
      answerTimeoutMs: ANSWER_TIMEOUT_MS,
      onControl: () => undefined,
      onClose: () => next && lost(next),
      onStage: (stage) => {
        if (mine === attempt)
          status(stageMessage(stage, target.name, false), chooseAnother);
      },
    });
  } catch (error) {
    if (mine !== attempt) return;
    if (
      device?.host &&
      error instanceof LinkError &&
      error.reason === "offline"
    )
      return openDevice(device);
    notice(
      failure(error, target.name),
      { label: "retry", run: () => void open(target, device), primary: true },
      chooseAnother,
    );
    return;
  }
  await finishLink(next, target, mine);
}

/** The computer sends `paired` over the new connection once it agreed. */
function awaitPaired() {
  let paired: (message: Record<string, unknown>) => void = () => undefined;
  const received = new Promise<Record<string, unknown>>((resolve) => {
    paired = resolve;
  });
  return {
    onControl: (message: Record<string, unknown>) => {
      if (message.type === "paired") paired(message);
    },
    message: () =>
      Promise.race([
        received,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new LinkError("failed")), PAIRED_TIMEOUT_MS),
        ),
      ]),
  };
}

async function finishPairing(
  next: Link,
  message: Record<string, unknown>,
  mine: number,
  computer: Pick<StoredHost, "id" | "name" | "signaling">,
): Promise<void> {
  if (typeof message.roomSecret !== "string") throw new LinkError("failed");
  next.tunnel.send({
    type: "control",
    stream: 0,
    message: { type: "name", name: deviceName() },
  });
  await finishLink(
    next,
    {
      ...computer,
      name:
        typeof message.hostName === "string" && message.hostName
          ? message.hostName.slice(0, 60)
          : computer.name,
      roomSecret: message.roomSecret,
      pairedAt: Date.now(),
    },
    mine,
  );
}

function showDeviceStage(stage: AccountLinkStage, name: string): void {
  if (stage.stage !== "confirming")
    return status(stageMessage(stage.stage, name, false), chooseAnother);
  view.value = {
    kind: "status",
    message: { key: "compareCode", values: { name } },
    code: stage.code,
    busy: true,
    actions: [chooseAnother],
  };
}

/** Connects to a computer of the account that does not know this browser. */
async function openDevice(device: AccountDevice): Promise<void> {
  const mine = ++attempt;
  if (!(await requireAccount()) || mine !== attempt) return;
  const { host: address, name } = device;
  releaseConnection();
  if (!address) return showList();
  const controller = new AbortController();
  waiting = controller;
  const agreement = awaitPaired();
  status({ key: "connecting", values: { name } }, chooseAnother);
  let next: Link | undefined;
  try {
    next = await connectDevice({
      device: { ...device, host: address },
      identity,
      signal: controller.signal,
      onControl: agreement.onControl,
      onClose: () => next && lost(next),
      onStage: (stage) => {
        if (mine === attempt) showDeviceStage(stage, name);
      },
    });
    await finishPairing(next, await agreement.message(), mine, {
      id: device.id,
      name,
      signaling: address.signaling,
    });
  } catch (error) {
    next?.close();
    if (mine !== attempt) return;
    notice(
      failure(error, name),
      { label: "retry", run: () => void openDevice(device), primary: true },
      chooseAnother,
    );
  }
}

async function pair(url: string): Promise<void> {
  let offer;
  try {
    offer = readPairingUrl(url, Date.now());
  } catch (error) {
    const expired = error instanceof Error && /expired/i.test(error.message);
    notice(
      { key: expired ? "expired" : "invalid" },
      { label: "back", run: () => void showList(), primary: true },
    );
    return;
  }
  const mine = ++attempt;
  releaseConnection();
  const secret = fromBase64Url(offer.secret);
  const name = t("computer");
  const agreement = awaitPaired();
  status({ key: "pairing" });
  let next: Link | undefined;
  try {
    next = await connect({
      signaling: offer.signaling,
      room: await deriveRoomId(secret, "pairing"),
      identity,
      hostKey: fromBase64Url(offer.hostKey),
      pairingSecret: secret,
      answerTimeoutMs: PAIRING_ANSWER_TIMEOUT_MS,
      onControl: agreement.onControl,
      onClose: () => next && lost(next),
      onStage: (stage) => {
        if (mine === attempt) status(stageMessage(stage, name, true));
      },
    });
    await finishPairing(next, await agreement.message(), mine, {
      id: offer.hostKey,
      name,
      signaling: offer.signaling,
    });
  } catch (error) {
    next?.close();
    if (mine !== attempt) return;
    notice(failure(error, name), {
      label: "back",
      run: () => void showList(),
      primary: true,
    });
  }
}

function releaseConnection(preserveFrame = false): void {
  waiting?.abort();
  waiting = undefined;
  const previous = link;
  link = undefined;
  host = undefined;
  previous?.close();
  if (!preserveFrame) {
    frame?.remove();
    frame = undefined;
  }
}

async function showList(): Promise<void> {
  const mine = ++attempt;
  releaseConnection();
  const current = await accountState();
  if (mine !== attempt) return;
  if (current.state !== "signed-in") return void (await requireAccount());
  const show = (shown: {
    devices: ListedDevice[];
    loadingRows?: number;
    problem?: { message: Message; action: ViewAction };
  }) =>
    (view.value = {
      kind: "list",
      ...shown,
      pair: (url) => void pair(url),
      open: ({ host: paired, device }) =>
        void (paired ? open(paired, device) : device && openDevice(device)),
      forget,
      refresh: refreshDevices,
      signOut: () => void signOut(),
    });
  const { devices, problem } = await loadDevices({
    sub: current.account.sub,
    identity,
    name: deviceName(),
    onRows: (loadingRows) => {
      if (mine === attempt) show({ devices: [], loadingRows });
    },
  });
  if (mine !== attempt) return;
  show({
    devices,
    ...(problem
      ? {
          problem: {
            message: { key: problem },
            action: {
              label: problem === "signInExpired" ? "cloudSignIn" : "retry",
              run: refreshDevices,
            },
          },
        }
      : {}),
  });
}

/** Asking the account needs a token, and a new one means going there. */
function refreshDevices(): void {
  if (currentToken()) void showList();
  else void signIn(() => void showList());
}

function showSignIn(message?: MessageKey, pairing?: string): void {
  attempt += 1;
  releaseConnection();
  dropToken();
  const back = () => showSignIn(message, pairing);
  view.value = {
    kind: "status",
    title: "title",
    message: { key: message ?? (pairing ? "signInToPair" : "signInLead") },
    busy: false,
    actions: [
      {
        label: "cloudSignIn",
        run: () => void signIn(back, pairing),
        primary: true,
      },
    ],
  };
}

function signInMessage(error: unknown): MessageKey {
  if (!(error instanceof SignInError)) return "cloudSignInFailed";
  if (error.reason === "network") return "accountUnreachable";
  return error.reason === "cancelled" ? "signInCancelled" : "cloudSignInFailed";
}

/** Off to Aldine Account, which comes back to `CALLBACK_PATH`. */
async function signIn(back: () => void, pairing?: string): Promise<void> {
  const mine = ++attempt;
  releaseConnection();
  beforeSignIn = back;
  status({ key: "signingIn" }, { label: "back", run: back });
  try {
    const address = await beginSignIn(pairing);
    if (mine === attempt) location.assign(address);
  } catch (error) {
    if (mine !== attempt) return;
    notice(
      { key: signInMessage(error) },
      { label: "retry", run: () => void signIn(back, pairing), primary: true },
      { label: "back", run: back },
    );
  }
}

/** Back from Aldine Account, in a page that has not shown Pine yet. */
async function finish(query: URLSearchParams): Promise<void> {
  status({ key: "signingIn" });
  const begun = await takeAttempt();
  try {
    await adopt(await finishSignIn(query, begun));
  } catch (error) {
    const key = signInMessage(error);
    // Refreshing the list also comes through here, and leaves the person
    // signed in when it does not work out.
    if ((await accountState()).state === "signed-in")
      notice(
        { key },
        { label: "back", run: () => void showList(), primary: true },
      );
    else showSignIn(key, begun?.pairing);
    return;
  }
  identity = await deviceIdentity();
  if (!begun?.pairing) return showList();
  // The computer looks this browser up in the account before it agrees.
  await registerSelf();
  await pair(begun.pairing);
}

async function registerSelf(): Promise<void> {
  const current = await accountState();
  const token = currentToken();
  if (current.state !== "signed-in" || !token) return;
  await registerDevice({
    token,
    sub: current.account.sub,
    identity,
    name: deviceName(),
    // Computers from before accounts do not ask, so pairing goes on anyway.
  }).catch(() => undefined);
}

async function signOut(): Promise<void> {
  attempt += 1;
  releaseConnection();
  status({ key: "signingOut" });
  const token = currentToken();
  if (token)
    await removeDevice(token, toBase64Url(identity.publicKey)).catch(
      () => undefined,
    );
  await endSession();
  tabs.postMessage("signed-out");
  showSignIn();
}

async function forget(item: StoredHost): Promise<void> {
  await forgetHost(item.id);
  if (host?.id === item.id) {
    releaseConnection();
  }
  await showList();
}

async function hello(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  registration.active?.postMessage({
    type: "pine-shell",
    token,
  } satisfies ShellHello);
}

async function boot(): Promise<void> {
  // Neither the sign-in's code nor a pairing secret should linger in history
  // or the address bar.
  const { pathname, search, hash, href } = location;
  if (pathname === CALLBACK_PATH || hash) history.replaceState(null, "", "/");
  if (
    !("serviceWorker" in navigator) ||
    typeof RTCPeerConnection === "undefined"
  ) {
    notice({ key: "unsupported" });
    return;
  }
  tabs.onmessage = () => showSignIn();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) beforeSignIn?.();
  });
  navigator.serviceWorker.addEventListener(
    "message",
    (event: MessageEvent<BridgeRequest>) => {
      const port = event.ports[0];
      if (event.data?.type === "pine-request" && port)
        void serveRequest(event.data, port, link?.tunnel);
    },
  );
  navigator.serviceWorker.addEventListener(
    "controllerchange",
    () => void hello(),
  );
  answerPine({
    frame: () => frame,
    // Pine in the cloud is on the list too.
    count: async () => (await listHosts()).length + (CLOUD_URL ? 1 : 0),
    onSwitch: () => void showList(),
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !link && host && frame)
      void open(host);
  });
  await navigator.serviceWorker.register(
    import.meta.env.DEV ? "/src/sw.ts" : "/sw.js",
    { scope: "/", type: import.meta.env.DEV ? "module" : "classic" },
  );
  await hello();
  void keepStorage();

  if (pathname === CALLBACK_PATH) return finish(new URLSearchParams(search));
  const pairing = hash.startsWith("#pair=") ? href : undefined;
  if (!(await requireAccount(pairing))) return;
  identity = await deviceIdentity();
  if (pairing) return pair(pairing);
  if (hash === COMPUTERS_HASH) return showList();
  const hosts = await listHosts();
  if (hosts[0]) await open(hosts[0]);
  else await showList();
}

followScheme();
createApp(App).use(i18n).mount("#ui");
void boot().catch((error: unknown) => {
  console.error(error);
  notice({ key: "failed" });
});
