import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type {
  ConnectedInputDevice,
  DictationEvent,
  DictationStartRequest,
} from "../shared/dictation";

/** The helper process, as much of a ChildProcess as dictation uses. */
export interface DictationHelperProcess {
  stdin: Writable;
  stdout: Readable;
  stderr: Readable;
  /** `close` comes once the output has been read to its end. */
  once(event: "close" | "error", listener: () => void): unknown;
  kill(): boolean;
}

/** The window dictating. */
export interface DictationOwner {
  id: number;
  emit(event: DictationEvent): void;
}

export interface DictationServiceOptions {
  available(): boolean;
  spawnHelper(): DictationHelperProcess;
  /** The id of the microphone to use; undefined for the system's. */
  inputDevice?(): string | undefined;
  /** macOS is asking for the microphone, until `answered` resolves. */
  onPermissionPrompt?(ownerId: number, answered: Promise<void>): void;
  /** How long `stop` waits for the last words before killing the helper. */
  stopTimeoutMs?: number;
  /** Stops by itself after hearing nothing said for this long. */
  silenceMs?: number;
}

interface Dictation {
  id: string;
  owner: DictationOwner;
  helper: DictationHelperProcess;
  listening: boolean;
  ended: boolean;
  closed: Promise<void>;
  silence?: ReturnType<typeof setTimeout>;
  permissionAnswered?: () => void;
}

/**
 * Runs the one dictation app-wide with its own Live Context helper process,
 * apart from a Live Context capture. Text goes to the window that asked and
 * nowhere else; neither audio nor text is written to disk. The helper exits
 * when its stdin closes, so it never listens on after Pine.
 */
export class DictationService {
  private current: Dictation | undefined;

  constructor(private readonly options: DictationServiceOptions) {}

  available(): boolean {
    return this.options.available();
  }

  start(owner: DictationOwner, request: DictationStartRequest): void {
    if (!this.available()) throw new Error("Dictation is unavailable.");
    if (this.current) this.end(this.current);
    const micDevice = this.options.inputDevice?.();
    const helper = this.options.spawnHelper();
    const dictation: Dictation = {
      id: request.id,
      owner,
      helper,
      listening: false,
      ended: false,
      closed: new Promise<void>((resolve) => {
        const finish = (): void => {
          resolve();
          // On its own it only closes by failing.
          this.end(dictation, "helper_exited");
        };
        helper.once("close", finish);
        helper.once("error", finish);
      }),
    };
    this.current = dictation;
    createInterface({ input: helper.stdout }).on("line", (line) =>
      this.handleLine(dictation, line),
    );
    // Diagnostics only; keep the pipe drained.
    helper.stderr.on("data", () => undefined);
    helper.stdin.on("error", () => undefined);
    helper.stdin.write(
      `${JSON.stringify({
        type: "start",
        sources: ["mic"],
        locale: request.locale,
        // While it is not connected, the helper uses the system's.
        ...(micDevice ? { micDevice } : {}),
      })}\n`,
    );
  }

  /** Stops listening, waits for the last words, then ends. */
  async stop(ownerId: number, id: string): Promise<void> {
    const dictation = this.find(ownerId, id);
    if (dictation) await this.finish(dictation);
  }

  cancel(ownerId: number, id: string): void {
    const dictation = this.find(ownerId, id);
    if (dictation) this.end(dictation);
  }

  /** The window went away or loaded another page. */
  ownerGone(ownerId: number): void {
    if (this.current?.owner.id === ownerId) this.end(this.current);
  }

  dispose(): void {
    if (this.current) this.end(this.current);
  }

  private find(ownerId: number, id: string): Dictation | undefined {
    const dictation = this.current;
    return dictation?.owner.id === ownerId && dictation.id === id
      ? dictation
      : undefined;
  }

  private async finish(dictation: Dictation): Promise<void> {
    // Nothing was heard yet, and the helper answers only once it listens.
    if (!dictation.listening) {
      this.end(dictation);
      return;
    }
    clearTimeout(dictation.silence);
    const { stdin } = dictation.helper;
    if (!stdin.writableEnded)
      stdin.end(`${JSON.stringify({ type: "stop" })}\n`);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, this.options.stopTimeoutMs ?? 5000);
    });
    await Promise.race([dictation.closed, timeout]);
    clearTimeout(timer);
    this.end(dictation);
  }

  /** Ends it once, with the helper gone and the window told. */
  private end(dictation: Dictation, error?: string): void {
    if (dictation.ended) return;
    dictation.ended = true;
    clearTimeout(dictation.silence);
    dictation.permissionAnswered?.();
    if (this.current === dictation) this.current = undefined;
    const { stdin } = dictation.helper;
    // A helper asked to stop closes its output by itself: no error then.
    const asked = stdin.writableEnded;
    if (!asked) stdin.end();
    dictation.helper.kill();
    dictation.owner.emit({
      id: dictation.id,
      kind: "ended",
      ...(error && !(asked && error === "helper_exited") ? { error } : {}),
    });
  }

  private handleLine(dictation: Dictation, line: string): void {
    if (dictation.ended) return;
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    const { id, owner } = dictation;
    switch (event.type) {
      case "status":
        if (event.state === "preparing" || event.state === "downloading") {
          owner.emit({
            id,
            kind: "state",
            state: event.state,
            ...(typeof event.progress === "number"
              ? { progress: clampUnit(event.progress) }
              : {}),
          });
        } else if (event.state === "listening") {
          dictation.listening = true;
          this.watchSilence(dictation);
          owner.emit({ id, kind: "state", state: "listening" });
        }
        return;
      case "permission":
        if (event.status === "prompting") {
          this.options.onPermissionPrompt?.(
            owner.id,
            new Promise<void>((resolve) => {
              dictation.permissionAnswered = resolve;
            }),
          );
        } else dictation.permissionAnswered?.();
        return;
      case "error":
        this.end(
          dictation,
          typeof event.code === "string" ? event.code : "error",
        );
        return;
      case "segment":
        if (typeof event.id !== "string" || typeof event.text !== "string")
          return;
        this.watchSilence(dictation);
        owner.emit({
          id,
          kind: "segment",
          segment: {
            id: event.id,
            text: event.text,
            final: event.final === true,
          },
        });
        return;
      case "level": {
        const levels = event.levels as
          { mic?: { rms?: unknown } } | null | undefined;
        const rms = levels?.mic?.rms;
        if (typeof rms === "number")
          owner.emit({ id, kind: "level", level: clampUnit(rms) });
        return;
      }
      default:
        return;
    }
  }

  private watchSilence(dictation: Dictation): void {
    clearTimeout(dictation.silence);
    // Already stopping: the last words need no watch.
    if (dictation.helper.stdin.writableEnded) return;
    dictation.silence = setTimeout(
      () => void this.finish(dictation),
      this.options.silenceMs ?? 60_000,
    );
  }
}

/** What the helper's `--input-devices` prints. */
export function parseInputDevices(output: string): ConnectedInputDevice[] {
  for (const line of output.split("\n")) {
    let event: { type?: unknown; devices?: unknown } | null;
    try {
      event = JSON.parse(line) as typeof event;
    } catch {
      continue;
    }
    if (event?.type !== "input-devices" || !Array.isArray(event.devices))
      continue;
    return (event.devices as Record<string, unknown>[]).flatMap((device) =>
      typeof device.id === "string" && typeof device.name === "string"
        ? [
            {
              id: device.id,
              name: device.name,
              isDefault: device.default === true,
            },
          ]
        : [],
    );
  }
  throw new Error("The Live Context helper listed no input devices.");
}

function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
