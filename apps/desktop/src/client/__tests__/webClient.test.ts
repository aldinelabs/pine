import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initializeWebClient } from "../webClient";

class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readyState = FakeEventSource.CONNECTING;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((message: MessageEvent<string>) => void) | null = null;

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  close(): void {
    this.readyState = FakeEventSource.CLOSED;
  }

  /** What a browser does when a retry gets an error response. */
  fail(): void {
    this.readyState = FakeEventSource.CLOSED;
    this.onerror?.();
  }

  emit(id: string, data: string): void {
    this.onmessage?.(new MessageEvent("message", { data, lastEventId: id }));
  }
}

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("initializeWebClient event stream", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ result: "1.0.0" }))),
      ),
    );
    delete (window as { pine?: unknown }).pine;
    setVisibility("visible");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (window as { pine?: unknown }).pine;
  });

  it("reconnects after the browser gives up, resuming from the last event", async () => {
    const client = await initializeWebClient();
    client!.connect();
    const first = FakeEventSource.instances[0];
    first.emit("7", JSON.stringify({ channel: "other", value: null }));

    first.fail();
    expect(FakeEventSource.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_000);

    expect(FakeEventSource.instances).toHaveLength(2);
    const url = new URL(FakeEventSource.instances[1].url, location.href);
    expect(url.searchParams.get("after")).toBe("7");
    client!.dispose();
  });

  it("waits until the page is visible again to reconnect", async () => {
    const client = await initializeWebClient();
    client!.connect();
    setVisibility("hidden");
    FakeEventSource.instances[0].fail();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeEventSource.instances).toHaveLength(1);

    setVisibility("visible");
    expect(FakeEventSource.instances).toHaveLength(2);
    client!.dispose();
  });

  it("leaves a stream the browser is still retrying alone", async () => {
    const client = await initializeWebClient();
    client!.connect();
    FakeEventSource.instances[0].onerror?.();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeEventSource.instances).toHaveLength(1);
    client!.dispose();
  });
});

describe("downloading a file", () => {
  const opened = vi.fn();
  const saved: { href: string; name: string }[] = [];
  let blobs: Blob[] = [];
  let file: () => Response;

  beforeEach(() => {
    saved.length = 0;
    blobs = [];
    opened.mockClear();
    file = () =>
      new Response("report", {
        headers: {
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent("报告 1.pdf")}`,
        },
      });
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          url.startsWith("/api/attachment?")
            ? file()
            : new Response(JSON.stringify({ result: "1.0.0" })),
        ),
      ),
    );
    vi.stubGlobal("open", opened);
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return "blob:pine/1";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ href: this.href, name: this.download });
    });
    delete (window as { pine?: unknown }).pine;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as { pine?: unknown }).pine;
  });

  /** Remote Control embeds the page in a frame of its own site. */
  function embed(): void {
    vi.spyOn(window, "parent", "get").mockReturnValue({} as Window);
  }

  it("saves it from the page over Remote Control, without a new tab", async () => {
    embed();
    await initializeWebClient();
    await expect(
      window.pine.openAttachment({ path: "/files/a.pdf" }),
    ).resolves.toEqual({ opened: true });

    expect(opened).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(
      "/api/attachment?p=%2Ffiles%2Fa.pdf&download=1",
    );
    expect(saved).toEqual([{ href: "blob:pine/1", name: "报告 1.pdf" }]);
    expect(await blobs[0].text()).toBe("report");
  });

  it("reports a file the computer refuses over Remote Control", async () => {
    embed();
    await initializeWebClient();
    file = () => new Response(null, { status: 403 });
    await expect(
      window.pine.openAttachment({ path: "/files/a.pdf" }),
    ).rejects.toThrow("has not been shared");
    expect(saved).toEqual([]);
  });

  it("lets the browser stream it in local browser access", async () => {
    await initializeWebClient();
    await window.pine.openAttachment({ path: "/files/a.pdf" });
    expect(opened).toHaveBeenCalledWith(
      "/api/attachment?p=%2Ffiles%2Fa.pdf&download=1",
      "_blank",
      "noopener,noreferrer",
    );
    expect(saved).toEqual([]);
  });
});

describe("uploading a file", () => {
  let received: unknown[] = [];
  let storedSize: number;

  beforeEach(() => {
    received = [];
    storedSize = 3;
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (!url.startsWith("/api/upload"))
          return Promise.resolve(
            new Response(JSON.stringify({ result: "1.0.0" })),
          );
        received.push(init?.body);
        return Promise.resolve(
          new Response(
            JSON.stringify({
              attachment: { name: "photo.jpg", size: storedSize },
            }),
          ),
        );
      }),
    );
    delete (window as { pine?: unknown }).pine;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (window as { pine?: unknown }).pine;
  });

  const photo = () => new File([new Uint8Array([1, 2, 3])], "photo.jpg");

  it("sends the file's bytes, not the file, which Safari can send empty", async () => {
    await initializeWebClient();
    const result = await window.pine.uploadAttachments!([photo()], "project");

    expect(received).toHaveLength(1);
    expect(received[0]).not.toBeInstanceOf(Blob);
    expect([...new Uint8Array(received[0] as ArrayBuffer)]).toEqual([1, 2, 3]);
    expect(result.attachments).toHaveLength(1);
  });

  it("fails instead of attaching a file that arrived empty", async () => {
    storedSize = 0;
    await initializeWebClient();
    await expect(
      window.pine.uploadAttachments!([photo()], "project"),
    ).rejects.toThrow("did not arrive in full");
  });
});
