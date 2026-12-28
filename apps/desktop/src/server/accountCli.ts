import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { writePrivateFile } from "../main/webCredentials";
import type { AldineAccount } from "../main/aldineAccount";
import type { LinkRequests } from "../main/remote/linkRequests";
import type { DeviceLinkRequest } from "../shared/deviceLinks";
import type { TerminalPrompt } from "./wechatCli";

const POLL_MS = 500;
const ALLOW_TIMEOUT_MS = 4_000;

export const SIGN_IN_NEEDS_TTY =
  "--sign-in needs an interactive terminal, because it asks for the address the browser ends at. Run `pine-server --sign-in` once in the foreground, or use `docker run -it`. Serving without signing in.";

/** Where `pine-server remote allow` leaves the digits for a running server. */
function answerPath(dataDirectory: string): string {
  return path.join(dataDirectory, "agent", "device-link-answer");
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Agrees to the device that shows these digits. The running server takes the
 * file away once it did, so a file that stays means there was none.
 */
export async function allowDevice(
  dataDirectory: string,
  code: string,
  timeoutMs = ALLOW_TIMEOUT_MS,
): Promise<string> {
  const file = answerPath(dataDirectory);
  await mkdir(path.dirname(file), { recursive: true });
  await writePrivateFile(file, code);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await pause(100);
    if ((await readAnswer(file)) === undefined)
      return "Allowed. The device connects now and no longer has to ask.";
  }
  await rm(file, { force: true });
  throw new Error(
    "No device that shows these digits is asking a running server. Check the digits, and that --data-dir is the server's.",
  );
}

async function readAnswer(file: string): Promise<string | undefined> {
  return readFile(file, "utf8").catch(() => undefined);
}

/**
 * Tells the terminal that a device of the account asks to connect, and waits
 * for `pine-server remote allow`. The digits are not printed: whoever allows
 * the device has to read them off its screen.
 */
export class TerminalLinkRequests {
  private timer: ReturnType<typeof setInterval> | undefined;
  private known = new Set<string>();
  private isReading = false;

  constructor(
    private readonly options: {
      dataDirectory: string;
      requests: () => Pick<LinkRequests, "allowCode">;
      write: (line: string) => void;
      pollMs?: number;
    },
  ) {}

  update(requests: readonly DeviceLinkRequest[]): void {
    for (const { id, name } of requests)
      if (!this.known.has(id))
        this.options.write(
          `${printable(name)}, a device of your Aldine Account, wants to connect. If that is you, run \`pine-server remote allow <the six digits it shows>\` within two minutes, or allow it in Pine in a browser.`,
        );
    this.known = new Set(requests.map(({ id }) => id));
    if (requests.length === 0) this.stop();
    else if (!this.timer) {
      this.timer = setInterval(
        () => void this.read(),
        this.options.pollMs ?? POLL_MS,
      );
      this.timer.unref();
    }
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private async read(): Promise<void> {
    if (this.isReading) return;
    this.isReading = true;
    try {
      const file = answerPath(this.options.dataDirectory);
      const code = (await readAnswer(file))?.trim();
      if (!code) return;
      const allowed = this.options.requests().allowCode(code);
      if (!allowed) return;
      await rm(file, { force: true });
      this.options.write(`Allowed ${printable(allowed.name)}.`);
    } finally {
      this.isReading = false;
    }
  }
}

/** A name comes from the other device; it must not steer the terminal. */
function printable(name: string): string {
  return name.replace(/\p{C}/gu, "").trim() || "A device";
}

/**
 * The address a browser ended at after signing in, as long as it is the one
 * this sign-in waits at.
 */
export function readCallbackAddress(
  text: string,
  authorizationUrl: string,
): string | undefined {
  try {
    const expected = new URL(
      new URL(authorizationUrl).searchParams.get("redirect_uri") ?? "",
    );
    const given = new URL(text.trim());
    return given.origin === expected.origin &&
      given.pathname === expected.pathname
      ? given.href
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Signs in from a terminal. The browser may be on another computer, where the
 * last page cannot load; its address then finishes the sign-in here.
 */
export class TerminalSignIn {
  private readonly ended = new AbortController();

  constructor(
    private readonly options: {
      write: (text: string) => void;
      prompt: () => TerminalPrompt;
      fetch?: typeof fetch;
    },
  ) {}

  /** Stands in for opening the system browser. */
  open(url: string): Promise<void> {
    this.options.write(
      `Open this address in a browser on any device and sign in:\n\n${url}\n\nIf the browser then ends at a page that does not load, copy its address (it starts with http://127.0.0.1), and paste it here.`,
    );
    void this.ask(url);
    return Promise.resolve();
  }

  private async ask(url: string): Promise<void> {
    const prompt = this.options.prompt();
    const { signal } = this.ended;
    try {
      while (!signal.aborted) {
        const text = await prompt.question("Address: ", signal);
        const address = readCallbackAddress(text, url);
        if (!address) {
          this.options.write("That is not the address this sign-in ends at.");
          continue;
        }
        const answer = await (this.options.fetch ?? fetch)(address, { signal });
        if (answer.ok) return;
        this.options.write("That address belongs to another sign-in.");
      }
    } catch {
      // The sign-in ended, or the listener went; `run` says how it went.
    } finally {
      prompt.close();
    }
  }

  async run(account: Pick<AldineAccount, "signIn">): Promise<void> {
    const page = { title: "Pine", description: "You can close this page." };
    const result = await account.signIn({
      pages: {
        success: { ...page, title: "Signed in to Pine" },
        failure: { ...page, title: "Pine could not sign you in" },
      },
    });
    this.ended.abort();
    this.options.write(
      result.ok
        ? "Signed in to Aldine Account."
        : `Could not sign in to Aldine Account (${result.problem}).`,
    );
  }
}
