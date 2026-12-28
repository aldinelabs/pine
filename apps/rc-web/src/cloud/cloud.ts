import { answerPine, createPineFrame } from "@/pineFrame";
import { COMPUTERS_HASH, siteLink } from "@/siteLinks";
import type { Message, ViewAction } from "@/view";
import { view, type MachineState } from "./view";

/** The Remote Control page, a site of its own with the paired computers. */
export const COMPUTERS_URL =
  (siteLink(import.meta.env.VITE_PINE_RC_URL) ?? "https://rc.aldine.cn/") +
  COMPUTERS_HASH;

const PINE_PATH = "/pine/";
const SIGN_IN_PATH = "/cloud/sign-in";
/** How often the page asks what the machine does. Asking does not wake it. */
const LOOK_EVERY_MS = 5_000;

let frame: HTMLIFrameElement | undefined;
/** Pine has been up in this frame. From then on it speaks for itself. */
let hasOpened = false;
let looking: ReturnType<typeof setTimeout> | undefined;
/** Each visit to the home page; answers for an earlier one are dropped. */
let visit = 0;
/** The person's other tabs of this page. */
const tabs = new BroadcastChannel("pine-cloud");

const signIn: ViewAction = {
  label: "cloudSignIn",
  run: () => location.assign(SIGN_IN_PATH),
  primary: true,
};
const computers: ViewAction = {
  label: "yourComputers",
  run: () => location.assign(COMPUTERS_URL),
};
const home: ViewAction = { label: "back", run: showHome };
const retry: ViewAction = { label: "retry", run: openPine, primary: true };

function busy(message: Message, ...actions: ViewAction[]): void {
  view.value = { kind: "status", message, busy: true, actions };
}

function notice(message: Message, ...actions: ViewAction[]): void {
  view.value = {
    kind: "status",
    title: "cloudTitle",
    message,
    busy: false,
    actions,
  };
}

function leavePine(): void {
  clearTimeout(looking);
  visit += 1;
  frame?.remove();
  frame = undefined;
  hasOpened = false;
}

function showSignedOut(message: Message = { key: "cloudSignedOut" }): void {
  leavePine();
  notice(message, signIn, computers);
}

/** Loads Pine, which wakes its machine, and covers it until it is up. */
function openPine(): void {
  leavePine();
  busy({ key: "cloudStarting" }, home);
  frame = createPineFrame(PINE_PATH);
  document.getElementById("app")!.append(frame);
}

function pineSaid(data: unknown): void {
  const { type, state } = (data ?? {}) as { type?: unknown; state?: unknown };
  if (type === "pine-cloud-signed-out") return showSignedOut();
  if (type !== "pine-cloud-state" || hasOpened) return;
  if (state === "awake") {
    hasOpened = true;
    view.value = { kind: "pine" };
  } else if (state === "failed") notice({ key: "cloudFailed" }, retry, home);
  else if (state === "empty") notice({ key: "cloudEmpty" }, retry, home);
  else if (state === "offline") busy({ key: "cloudOffline" }, home);
  else busy({ key: "cloudStarting" }, home);
}

function showHome(): void {
  leavePine();
  const mine = visit;
  const show = (machine?: MachineState) =>
    (view.value = { kind: "home", machine, open: openPine, signOut });
  show();
  const look = async () => {
    let response: Response | undefined;
    if (document.visibilityState === "visible")
      response = await fetch("/cloud/machine/status").catch(() => undefined);
    const machine = response?.ok
      ? ((await response.json()) as { state: MachineState }).state
      : undefined;
    if (mine !== visit) return;
    if (response?.status === 401) return showSignedOut();
    if (machine) show(machine);
    looking = setTimeout(() => void look(), LOOK_EVERY_MS);
  };
  void look();
}

async function signOut(): Promise<void> {
  const response = await fetch("/cloud/sign-out", { method: "POST" }).catch(
    () => undefined,
  );
  leavePine();
  if (!response?.ok)
    return notice(
      { key: "cloudUnreachable" },
      { label: "back", run: showHome, primary: true },
    );
  tabs.postMessage("signed-out");
  showSignedOut();
}

/** What became of a sign-in that did not work, told once. */
function takeSignInResult(): string | null {
  const result = new URLSearchParams(location.search).get("sign-in");
  if (result !== null) history.replaceState(null, "", "/");
  return result;
}

export async function start(): Promise<void> {
  answerPine({
    frame: () => frame,
    // Pine offers to go back to the list, which here is the home page.
    count: () => 1,
    onSwitch: showHome,
    onMessage: pineSaid,
  });
  tabs.onmessage = () => showSignedOut();

  const result = takeSignInResult();
  if (result === "refused")
    return notice(
      { key: "cloudRefused" },
      { ...signIn, label: "cloudOtherAccount" },
      computers,
    );
  if (result === "failed") return showSignedOut({ key: "cloudSignInFailed" });

  const session = await fetch("/cloud/session").catch(() => undefined);
  if (session?.status === 401) showSignedOut();
  else if (session?.ok) openPine();
  else
    notice(
      { key: session?.status === 503 ? "cloudNotReady" : "cloudUnreachable" },
      { label: "retry", run: () => location.reload(), primary: true },
      computers,
    );
}
