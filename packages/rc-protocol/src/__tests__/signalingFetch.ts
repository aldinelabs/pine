import type { Fetch } from "../signaling";

/** The signaling service in memory, behind a `fetch`. */
export function signalingFetch(): Fetch {
  const streams = new Map<
    string,
    ReadableStreamDefaultController<Uint8Array>
  >();
  const encoder = new TextEncoder();
  return (address, init) => {
    const url = new URL(address);
    const [, room, action] = /rooms\/([^/]+)\/(\w+)$/.exec(url.pathname)!;
    const role = url.searchParams.get("role");
    if (action === "turn")
      return Promise.resolve(
        Response.json({ iceServers: [] }, { status: 201 }),
      );
    if (action === "messages") {
      const target = streams.get(
        `${room}/${role === "host" ? "client" : "host"}`,
      );
      target?.enqueue(encoder.encode(`data: ${String(init?.body)}\n\n`));
      return Promise.resolve(
        Response.json({ delivered: Boolean(target) }, { status: 202 }),
      );
    }
    const key = `${room}/${role}`;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        streams.set(key, controller);
        init?.signal?.addEventListener("abort", () => {
          if (streams.get(key) === controller) streams.delete(key);
          controller.close();
        });
      },
    });
    return Promise.resolve(new Response(body, { status: 200 }));
  };
}
