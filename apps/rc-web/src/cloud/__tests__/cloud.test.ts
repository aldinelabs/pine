import { afterEach, beforeEach, expect, it, vi } from "vitest";

interface Frame {
  contentWindow: { postMessage: ReturnType<typeof vi.fn> };
  src?: string;
  remove: ReturnType<typeof vi.fn>;
}

const origin = "https://cloud.test";
let frames: Frame[];
let listeners: Map<string, (event: unknown) => void>;
let answers: Record<string, () => Response>;
let assign: ReturnType<typeof vi.fn>;
let replaceState: ReturnType<typeof vi.fn>;
let fetched: string[];

beforeEach(() => {
  frames = [];
  listeners = new Map();
  fetched = [];
  assign = vi.fn();
  replaceState = vi.fn();
  answers = {
    "/cloud/session": () => new Response(null, { status: 204 }),
    "/cloud/machine/status": () => Response.json({ state: "asleep" }),
    "/cloud/sign-out": () => new Response(null, { status: 204 }),
  };
  vi.useFakeTimers();
  vi.stubEnv("VITE_PINE_RC_URL", "https://rc.test");
  vi.stubGlobal("document", {
    getElementById: () => ({ append: vi.fn() }),
    visibilityState: "visible",
    createElement: (name: string) => {
      // Vue makes a template of its own when it loads.
      if (name !== "iframe") return {};
      const frame = {
        contentWindow: { postMessage: vi.fn() },
        remove: vi.fn(),
      };
      frames.push(frame);
      return frame;
    },
  });
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener),
  });
  vi.stubGlobal("history", { replaceState });
  vi.stubGlobal(
    "BroadcastChannel",
    class {
      postMessage = vi.fn();
    },
  );
  vi.stubGlobal("fetch", async (path: string) => {
    fetched.push(path);
    return answers[path]!();
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function open(search = "") {
  vi.stubGlobal("location", { origin, search, assign, reload: vi.fn() });
  const { start } = await import("../cloud");
  const { view } = await import("../view");
  await start();
  return view;
}

function say(data: unknown, from: Partial<{ origin: string }> = {}) {
  const source = frames.at(-1)!.contentWindow;
  listeners.get("message")!({ origin, source, data, ...from });
}

type Shown = Awaited<ReturnType<typeof open>>;

function messageOf(view: Shown): string {
  if (view.value.kind !== "status") throw new Error(view.value.kind);
  return view.value.message.key;
}

function press(view: Shown, label: string): void {
  if (view.value.kind !== "status") throw new Error(view.value.kind);
  view.value.actions.find((action) => action.label === label)!.run();
}

it("covers Pine until its machine is up, and then leaves it alone", async () => {
  const view = await open();
  expect(messageOf(view)).toBe("cloudStarting");
  expect(frames[0]!.src).toBe("/pine/");
  say({ type: "pine-cloud-state", state: "awake" }, { origin: "https://x" });
  expect(view.value.kind).toBe("status");
  say({ type: "pine-cloud-state", state: "offline" });
  expect(messageOf(view)).toBe("cloudOffline");
  say({ type: "pine-cloud-state", state: "awake" });
  expect(view.value.kind).toBe("pine");
  say({ type: "pine-cloud-state", state: "asleep" });
  expect(view.value.kind).toBe("pine");
});

it("sends whoever is not signed in to sign in, or back to the computers", async () => {
  answers["/cloud/session"] = () => new Response(null, { status: 401 });
  const view = await open();
  expect(messageOf(view)).toBe("cloudSignedOut");
  expect(frames).toHaveLength(0);
  press(view, "cloudSignIn");
  expect(assign).toHaveBeenLastCalledWith("/cloud/sign-in");
  press(view, "yourComputers");
  expect(assign).toHaveBeenLastCalledWith("https://rc.test/#computers");
});

it("says once that an account is refused", async () => {
  const view = await open("?sign-in=refused");
  expect(messageOf(view)).toBe("cloudRefused");
  expect(replaceState).toHaveBeenCalledWith(null, "", "/");
  expect(fetched).toEqual([]);
});

it("tells a service that is not set up from one that cannot be reached", async () => {
  answers["/cloud/session"] = () => new Response(null, { status: 503 });
  expect(messageOf(await open())).toBe("cloudNotReady");
  vi.resetModules();
  answers["/cloud/session"] = () => {
    throw new TypeError("offline");
  };
  expect(messageOf(await open())).toBe("cloudUnreachable");
});

it("shows what the machine does on the home page, without Pine", async () => {
  const view = await open();
  say({ type: "pine-cloud-state", state: "awake" });
  say({ type: "pine-switch-computer" });
  await vi.waitFor(() =>
    expect(view.value).toMatchObject({ kind: "home", machine: "asleep" }),
  );
  expect(frames[0]!.remove).toHaveBeenCalled();
  if (view.value.kind !== "home") throw new Error("Expected the home page");
  view.value.open();
  expect(frames).toHaveLength(2);
  expect(messageOf(view)).toBe("cloudStarting");
  const looks = fetched.length;
  await vi.advanceTimersByTimeAsync(20_000);
  expect(fetched).toHaveLength(looks);
});

it("signs out only when the service did", async () => {
  const view = await open();
  say({ type: "pine-switch-computer" });
  const signOut = () => {
    if (view.value.kind !== "home") throw new Error("Expected the home page");
    view.value.signOut();
  };
  answers["/cloud/sign-out"] = () => new Response(null, { status: 500 });
  signOut();
  await vi.waitFor(() => expect(messageOf(view)).toBe("cloudUnreachable"));
  press(view, "back");
  answers["/cloud/sign-out"] = () => new Response(null, { status: 204 });
  signOut();
  await vi.waitFor(() => expect(messageOf(view)).toBe("cloudSignedOut"));
});

it("leaves Pine when the sign-in has ended", async () => {
  const view = await open();
  say({ type: "pine-cloud-state", state: "awake" });
  say({ type: "pine-cloud-signed-out" });
  expect(messageOf(view)).toBe("cloudSignedOut");
  expect(frames[0]!.remove).toHaveBeenCalled();
});
