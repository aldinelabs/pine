// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DeviceConversations } from "../../../shared/deviceConversations";
import { DeviceConversationsService } from "../deviceConversations";
import type {
  DeviceLinkState,
  DeviceRoute,
  DeviceRouteEvents,
} from "../deviceLink";
import { DeviceLinks, type DeviceLinksOptions } from "../deviceLinks";
import { cloudConversation, connectTo, FakeCloud } from "./fakeCloud";

const conversation = {
  sessionId: "s1",
  projectId: "p1",
  projectName: "Pine",
  title: "Fix it",
  updatedAt: "2026-12-28T00:00:00.000Z",
  status: "running",
};

/** A device's Pine behind a route that a test connects and cuts. */
class Route implements DeviceRoute {
  state: DeviceLinkState = { state: "connecting" };
  asked = false;
  isClosed = false;
  status = 200;
  private stream: ReadableStreamDefaultController<Uint8Array> | undefined;
  requests: string[] = [];

  constructor(private readonly onState: (state: DeviceLinkState) => void) {}

  set(state: DeviceLinkState) {
    this.state = state;
    this.onState(state);
  }
  connect({ ask = true } = {}) {
    this.asked ||= ask;
  }
  recheck() {
    this.set({ state: "connecting" });
  }
  close() {
    this.isClosed = true;
  }
  say(text: string) {
    this.stream!.enqueue(new TextEncoder().encode(text));
  }
  async handle(request: Request) {
    const { pathname, search } = new URL(request.url);
    this.requests.push(`${request.method} ${pathname}${search}`);
    if (pathname === "/api/conversations")
      return new Response(
        this.status === 200
          ? new ReadableStream<Uint8Array<ArrayBuffer>>({
              start: (controller) => {
                this.stream = controller;
              },
            })
          : null,
        { status: this.status },
      );
    if (pathname === "/api/upload") {
      const { byteLength } = await request.arrayBuffer();
      return Response.json({
        attachment: {
          name: "a.txt",
          path: "/there/a.txt",
          extension: "txt",
          kind: "file",
          size: byteLength,
          modifiedAt: "2026-12-28T00:00:00.000Z",
        },
      });
    }
    return new Response("page");
  }
}

let directory: string;
let userId: string | undefined;
let hosts: Array<{ id: string; name: string }>;
let routes: Map<string, Route>;
let links: DeviceLinks;
let service: DeviceConversationsService;
const onChange =
  vi.fn<(devices: DeviceConversations[], clientIds: number[]) => void>();

function start() {
  routes = new Map();
  links = new DeviceLinks({
    store: { hosts: () => hosts, removeHost: () => Promise.resolve() },
    account: {
      get userId() {
        return userId;
      },
      ownId: () => Promise.resolve("own"),
      list: () =>
        Promise.resolve([
          { id: "own", name: "Laptop", kind: "desktop" },
          { id: "desk", name: "Desk", kind: "desktop" },
          { id: "box", name: "Box", kind: "server" },
        ]),
    },
    route: (id: string, events: DeviceRouteEvents) => {
      const route = new Route((state) => events.onState(state));
      routes.set(id, route);
      return route;
    },
  } as unknown as DeviceLinksOptions);
  service = new DeviceConversationsService({
    links,
    userId: () => userId,
    filePath: path.join(directory, "lists.json"),
    scope: "/data",
    onChange,
    settleMs: 1,
  });
}

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-device-lists-"));
  userId = "ann";
  hosts = [{ id: "desk", name: "Desk" }];
  onChange.mockReset();
  start();
});
afterEach(async () => {
  service.close();
  await service.settled();
  await rm(directory, { recursive: true, force: true, maxRetries: 5 });
});

const latest = () => onChange.mock.lastCall![0];

async function connectDesk() {
  await service.list(1);
  const desk = routes.get("desk")!;
  desk.set({ state: "connected" });
  await vi.waitFor(() => expect(desk.requests).toHaveLength(1));
  return desk;
}

it("lists paired devices and follows their conversations", async () => {
  const desk = await connectDesk();
  expect(desk.asked).toBe(false);
  const line = JSON.stringify({ conversations: [conversation] });
  desk.say(line.slice(0, 20));
  desk.say(`${line.slice(20)}\n`);
  await vi.waitFor(() =>
    expect(latest()).toMatchObject([
      {
        deviceId: "desk",
        connection: { state: "connected" },
        canEmbed: "yes",
        conversations: [{ title: "Fix it", status: "running" }],
      },
    ]),
  );
  expect(onChange.mock.lastCall![1]).toEqual([1]);
  expect(latest()[0].origin).toMatch(/^pine-device:\/\/[0-9a-f]{32}$/);
});

it("keeps the last list for when the device is away, also later", async () => {
  const desk = await connectDesk();
  desk.say(`${JSON.stringify({ conversations: [conversation] })}\n`);
  await vi.waitFor(() => expect(latest()[0].canEmbed).toBe("yes"));
  desk.set({ state: "failed", problem: "offline" });
  await vi.waitFor(() =>
    expect(latest()[0]).toMatchObject({
      connection: { state: "failed" },
      conversations: [{ title: "Fix it", status: "idle" }],
    }),
  );
  await service.settled();
  service.close();
  start();
  expect(await service.list(1)).toMatchObject([
    { deviceId: "desk", conversations: [{ title: "Fix it" }] },
  ]);
});

it("says when that Pine is too old to show one conversation", async () => {
  await service.list(1);
  const desk = routes.get("desk")!;
  desk.status = 404;
  desk.set({ state: "connected" });
  await vi.waitFor(() => expect(latest()[0].canEmbed).toBe("no"));
});

it("takes nothing that is not a list", async () => {
  const desk = await connectDesk();
  desk.say(`{"conversations":[{"sessionId":1}]}\n`);
  desk.say(`${JSON.stringify({ conversations: [conversation] })}\n`);
  await vi.waitFor(() => expect(latest()[0].conversations).toHaveLength(1));
});

it("holds a connection for a tab until it is closed", async () => {
  const held = await service.hold(1, { deviceId: "box", holder: "t1" });
  expect(held).toMatchObject({ name: "Box", kind: "server" });
  const box = routes.get("box")!;
  expect(box.asked).toBe(true);
  await service.hold(2, { deviceId: "box", holder: "t1" });
  service.release(1, "t1");
  expect(box.isClosed).toBe(false);
  // The same tab goes on to another device.
  await service.hold(2, { deviceId: "desk", holder: "t1" });
  service.releaseClient(2);
  expect(routes.get("desk")!.isClosed).toBe(true);
  expect(box.isClosed).toBe(true);
  await expect(
    service.hold(1, { deviceId: "own", holder: "t1" }),
  ).rejects.toThrow("No such device.");
});

it("answers a frame only while a tab shows the device", async () => {
  const [{ origin }] = await service.list(1);
  const get = (url: string) => service.handle(new Request(url));
  expect((await get(`${origin}/`)).status).toBe(503);
  await service.hold(1, { deviceId: "desk", holder: "t1" });
  expect(await (await get(`${origin}/?a=1`)).text()).toBe("page");
  expect(routes.get("desk")!.requests).toContain("GET /?a=1");
  expect((await get(`pine-device://${"0".repeat(32)}/`)).status).toBe(404);
});

it("copies files to the device", async () => {
  await connectDesk();
  const file = {
    name: "a.txt",
    read: () => Promise.resolve(new Uint8Array([1, 2, 3])),
  };
  await expect(service.sendFiles("desk", "p1", [file])).resolves.toMatchObject([
    { path: "/there/a.txt", size: 3 },
  ]);
  expect(routes.get("desk")!.requests).toContain(
    "POST /api/upload?projectId=p1&name=a.txt",
  );
  routes.get("desk")!.set({ state: "reconnecting" });
  await expect(service.sendFiles("desk", "p1", [file])).rejects.toThrow();
});

it("forgets everything when the person signs out", async () => {
  const desk = await connectDesk();
  desk.say(`${JSON.stringify({ conversations: [conversation] })}\n`);
  await vi.waitFor(() => expect(latest()[0].conversations).toHaveLength(1));
  userId = undefined;
  hosts = [];
  links.accountChanged();
  await vi.waitFor(() => expect(latest()).toEqual([]));
  expect(desk.isClosed).toBe(true);
  await service.settled();
  await expect(
    readFile(path.join(directory, "lists.json"), "utf8"),
  ).rejects.toThrow();
});

it("has Pine Cloud among the devices once the service allows it", async () => {
  const machine = new FakeCloud();
  machine.view = { state: "asleep", conversations: [cloudConversation] };
  const cloud = connectTo(machine, {
    filePath: path.join(directory, "pine-cloud.json"),
    userId: () => userId,
  });
  const box = new DeviceLinks({
    store: { hosts: () => [], removeHost: () => Promise.resolve() },
    account: {
      get userId() {
        return userId;
      },
      ownId: () => Promise.resolve("own"),
      list: () => Promise.reject(new Error("offline")),
    },
    host: { checkMembers: () => Promise.resolve() },
    cloud,
  } as unknown as DeviceLinksOptions);
  const cloudService = new DeviceConversationsService({
    links: box,
    userId: () => userId,
    filePath: path.join(directory, "cloud-lists.json"),
    scope: "/data",
    onChange,
    settleMs: 1,
  });
  try {
    expect(await cloudService.list(1)).toEqual([]);
    await cloud.start();
    await vi.waitFor(() =>
      expect(latest()).toMatchObject([
        {
          deviceId: "pine-cloud",
          kind: "cloud",
          connection: { state: "connected" },
          cloud: { state: "asleep" },
          // Nothing runs there while it sleeps.
          conversations: [{ sessionId: "c1", status: "idle" }],
        },
      ]),
    );
    expect(machine.wakes).toEqual([]);
    machine.set({ state: "awake" });
    await vi.waitFor(() =>
      expect(latest()[0]).toMatchObject({
        cloud: { state: "awake" },
        conversations: [{ status: "running" }],
      }),
    );
    machine.set({ state: "asleep" });
    // Opening one of its conversations is what a person does.
    await cloudService.hold(1, { deviceId: "pine-cloud", holder: "tab" });
    await vi.waitFor(() => expect(machine.wakes).toEqual(["own"]));
    machine.set({ state: "asleep" });
    cloudService.use("pine-cloud");
    await vi.waitFor(() => expect(machine.wakes).toEqual(["own", "own"]));
    cloudService.release(1, "tab");
    await expect(box.remove("pine-cloud")).rejects.toThrow("can be removed");
    machine.isAllowed = false;
    machine.cut();
    machine.isDown = false;
    await vi.waitFor(() => expect(latest()).toEqual([]));
  } finally {
    cloudService.close();
    box.closeAll();
    await cloudService.settled();
  }
});
