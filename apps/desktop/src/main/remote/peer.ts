import type { DataChannel, PeerConnection } from "node-datachannel";
import {
  GATHER_MAX_MS,
  GatherWatch,
  wantedCandidate,
  type IceServer,
  type OfferingPeer,
} from "@pine/rc-protocol";

/**
 * Everything the Remote Control host needs from WebRTC. This file is the only
 * one that touches the native library, so the host can be tested with fakes.
 */
export interface ChannelHandle {
  readonly label: string;
  isOpen(): boolean;
  onOpen(handler: () => void): void;
  onMessage(handler: (bytes: Uint8Array) => void): void;
  onClosed(handler: () => void): void;
  /** Throws once the channel cannot send. */
  send(bytes: Uint8Array): void;
  /** Resolves once the send buffer has emptied enough to send more. */
  drained(): Promise<void>;
  close(): void;
}

export interface PeerHandle {
  /**
   * Applies the device's offer and resolves with the answer once this
   * computer's connection candidates are gathered, or after the timeout with
   * the ones found so far.
   */
  answer(offerSdp: string, timeoutMs: number): Promise<string>;
  onChannel(handler: (channel: ChannelHandle) => void): void;
  /** `closed` covers every way the connection can end. */
  onState(handler: (state: "connected" | "closed") => void): void;
  close(): void;
}

/**
 * Resolves with a connection, or rejects when the native library cannot be
 * loaded. It loads on first use, so a platform without its binary only loses
 * Remote Control instead of failing to start.
 */
export type PeerFactory = (iceServers: IceServer[]) => Promise<PeerHandle>;

const LOW_WATER_BYTES = 64 * 1024;

/** libdatachannel takes credentials inside the URL. */
export function iceUrls(servers: IceServer[]): string[] {
  return servers.flatMap((server) =>
    server.urls.map((url) => {
      const separator = url.indexOf(":");
      const scheme = url.slice(0, separator);
      if (
        (scheme !== "turn" && scheme !== "turns") ||
        !server.username ||
        !server.credential
      )
        return url;
      return `${scheme}:${encodeURIComponent(server.username)}:${encodeURIComponent(server.credential)}@${url.slice(separator + 1)}`;
    }),
  );
}

/** Exported for tests. */
export function wrapChannel(channel: DataChannel): ChannelHandle {
  const waiting: Array<() => void> = [];
  const release = () => {
    for (const resolve of waiting.splice(0)) resolve();
  };
  channel.setBufferedAmountLowThreshold(LOW_WATER_BYTES);
  channel.onBufferedAmountLow(release);
  channel.onClosed(release);
  return {
    label: channel.getLabel(),
    isOpen: () => channel.isOpen(),
    onOpen: (handler) => channel.onOpen(handler),
    onMessage: (handler) =>
      channel.onMessage((message) => {
        if (typeof message === "string") return;
        handler(
          message instanceof ArrayBuffer
            ? new Uint8Array(message)
            : new Uint8Array(
                message.buffer,
                message.byteOffset,
                message.byteLength,
              ),
        );
      }),
    onClosed: (handler) => channel.onClosed(handler),
    send(bytes) {
      if (!channel.isOpen()) throw new Error("The channel is closed.");
      // False only means the message was buffered rather than sent at once.
      channel.sendMessageBinary(bytes);
    },
    drained() {
      if (!channel.isOpen() || channel.bufferedAmount() <= LOW_WATER_BYTES)
        return Promise.resolve();
      return new Promise((resolve) => waiting.push(resolve));
    },
    close: () => channel.close(),
  };
}

/** Set once the native library has made a connection that is not freed. */
let library: { cleanup(): void } | undefined;

/**
 * Closes every native connection and waits for the library's threads, which
 * takes some 20 ms. An object that is not fully closed when the process tears
 * down Node locks memory Node has already freed, so the exit hangs or crashes.
 */
export function releasePeers(): void {
  const loaded = library;
  library = undefined;
  try {
    loaded?.cleanup();
  } catch (error) {
    console.error("Failed to close Remote Control's connections.", error);
  }
}

async function openConnection(
  iceServers: IceServer[],
): Promise<PeerConnection> {
  const { default: nodeDataChannel } = await import("node-datachannel");
  library = nodeDataChannel;
  return new nodeDataChannel.PeerConnection("pine-rc", {
    iceServers: iceUrls(iceServers),
  });
}

function watchGathering(
  connection: PeerConnection,
  iceServers: IceServer[],
  timeoutMs: number,
): GatherWatch {
  const watch = new GatherWatch(wantedCandidate(iceServers), timeoutMs);
  connection.onLocalCandidate((candidate) => watch.candidate(candidate));
  connection.onGatheringStateChange((state) => {
    if (state === "complete") watch.complete();
  });
  return watch;
}

function hasEnded(state: string): boolean {
  return state === "closed" || state === "failed" || state === "disconnected";
}

/** This computer's end of a connection to another device's Pine. */
export interface NodeOfferingPeer extends OfferingPeer {
  readonly channel: ChannelHandle;
  onClosed(handler: () => void): void;
}

export type OfferingPeerFactory = (
  iceServers: IceServer[],
) => Promise<NodeOfferingPeer>;

export const nodeOfferingPeer: OfferingPeerFactory = async (iceServers) => {
  const connection = await openConnection(iceServers);
  // Making the channel starts the gathering, which can end inside the call.
  const watch = watchGathering(connection, iceServers, GATHER_MAX_MS);
  const channel = wrapChannel(connection.createDataChannel("pine-rc"));
  return {
    channel,
    async offer() {
      if (connection.gatheringState() === "complete") watch.complete();
      await watch.ready;
      const description = connection.localDescription();
      if (!description) throw new Error("No offer was produced.");
      return description.sdp;
    },
    accept(answerSdp) {
      connection.setRemoteDescription(answerSdp, "answer");
      return Promise.resolve();
    },
    onClosed: (handler) =>
      connection.onStateChange((state) => {
        if (hasEnded(state)) handler();
      }),
    close() {
      channel.close();
      connection.close();
    },
  };
};

export const nodePeer: PeerFactory = async (iceServers) => {
  const connection = await openConnection(iceServers);
  return {
    async answer(offerSdp, timeoutMs) {
      const watch = watchGathering(connection, iceServers, timeoutMs);
      connection.setRemoteDescription(offerSdp, "offer");
      // Gathering can finish inside the call above, before any event is heard.
      if (connection.gatheringState() === "complete") watch.complete();
      await watch.ready;
      const description = connection.localDescription();
      if (!description) throw new Error("No answer was produced.");
      return description.sdp;
    },
    onChannel: (handler) =>
      connection.onDataChannel((channel) => handler(wrapChannel(channel))),
    onState: (handler) =>
      connection.onStateChange((state) => {
        if (state === "connected") handler("connected");
        else if (hasEnded(state)) handler("closed");
      }),
    close: () => connection.close(),
  };
};
