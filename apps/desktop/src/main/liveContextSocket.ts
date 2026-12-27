import {
  CLIENT_VERSION_HEADER,
  noticeIn,
  OctavoError,
  readOctavoError,
  type OctavoNotice,
} from "@pine/tessera-client";
import type { OctavoConnection } from "../agent/octavoConnection";

/** What a transcription connection tells, `closed` once and last. */
export interface TranscriptionHandlers {
  opened(): void;
  event(event: Record<string, unknown>): void;
  /** With why, when Octavo refused it before it opened. */
  closed(refusal?: OctavoError): void;
}

/** One live transcription connection, as much of it as a source uses. */
export interface TranscriptionSocket {
  send(data: Uint8Array | string): void;
  /** Ends it at once; what was not final is lost. */
  close(): void;
}

export type OpenTranscription = (
  handlers: TranscriptionHandlers,
) => TranscriptionSocket;

export interface TranscriptionSocketOptions {
  octavoUrl: string;
  connection: Pick<OctavoConnection, "openWebSocket">;
  /** A working access token; a new one for one Octavo `rejected`. */
  accessToken: (rejected?: string) => Promise<string>;
  /** Octavo picks its notices by it. */
  appVersion: string;
  onNotice?: (notice: OctavoNotice | null) => void;
}

/** Opens Octavo's live transcription. The token never leaves this module. */
export function transcriptionOpener({
  octavoUrl,
  connection,
  accessToken,
  appVersion,
  onNotice,
}: TranscriptionSocketOptions): OpenTranscription {
  const url = `${octavoUrl.replace(/^http/, "ws")}/v1/transcription`;
  return (handlers) => {
    let socket: Parameters<
      Parameters<OctavoConnection["openWebSocket"]>[1]["attach"]
    >[0];
    let isOpen = false;
    let isDone = false;
    const done = (refusal?: OctavoError) => {
      if (isDone) return;
      isDone = true;
      handlers.closed(refusal);
    };
    const attempt = async (token: string) =>
      connection.openWebSocket(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          [CLIENT_VERSION_HEADER]: appVersion,
        },
        attach: (opening) => {
          socket = opening;
          opening.addEventListener("open", () => {
            isOpen = true;
            if (isDone) opening.close();
            else handlers.opened();
          });
          opening.addEventListener("message", ({ data }) => {
            if (isDone || typeof data !== "string") return;
            let event: unknown;
            try {
              event = JSON.parse(data);
            } catch {
              return;
            }
            if (typeof event === "object" && event !== null)
              handlers.event(event as Record<string, unknown>);
          });
          opening.addEventListener("close", () => {
            if (isOpen) done();
          });
          // `close` follows; without a listener it would be thrown.
          opening.addEventListener("error", () => undefined);
        },
      });
    void (async () => {
      const token = await accessToken();
      if (isDone) return;
      let answer = await attempt(token);
      if (answer?.status === 401) {
        const next = await accessToken(token);
        if (isDone) return;
        answer = await attempt(next);
      }
      if (!answer) return;
      const notice = noticeIn(answer);
      if (notice !== undefined) onNotice?.(notice);
      done(await readOctavoError(answer));
    })().catch((error: unknown) =>
      done(
        // The sign-in ended: nothing to try again with.
        error instanceof Error &&
          (error as { code?: unknown }).code === "signed-out"
          ? new OctavoError("invalid_token", { status: 401 })
          : undefined,
      ),
    );
    return {
      send: (data) => {
        if (isOpen && !isDone) socket.send(data);
      },
      close: () => {
        if (isDone) return;
        if (isOpen) socket.close();
        done();
      },
    };
  };
}
