// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PineAttachment } from "../../../shared/attachments";
import type {
  DeviceOpening,
  SendDraftResult,
} from "../../../shared/sessionMoves";
import { sendDraft } from "../openings";
import { DeviceAnswerError } from "../ports";
import { PROJECT, TestNetwork, type TestDevice } from "./devices";

let root: string;
let network: TestNetwork;
let a: TestDevice;
let b: TestDevice;

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  root = await mkdtemp(path.join(tmpdir(), "pine-openings-"));
  network = new TestNetwork();
  a = await network.add("a", path.join(root, "a"));
  b = await network.add("b", path.join(root, "b"));
});

afterEach(async () => {
  for (const device of network.devices.values()) device.moves.stop();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

function attachment(file: string): PineAttachment {
  return {
    path: file,
    name: path.basename(file),
    kind: "file",
    extension: path.extname(file).slice(1),
    size: 1,
    modifiedAt: "2026-12-01T00:00:00.000Z",
  };
}

const send = (attachments: PineAttachment[] = []) =>
  sendDraft(a.moves.ports!, {
    deviceId: "b",
    projectId: PROJECT,
    text: "Hello",
    approvalMode: "autonomous",
    attachments,
  });

async function taken(sent: SendDraftResult): Promise<DeviceOpening> {
  if (!sent.ok) throw new Error("The draft was not sent.");
  const opening = await b.openings.take(sent.opening);
  if (!opening) throw new Error("No draft arrived.");
  expect(await b.openings.take(sent.opening)).toBeNull();
  return opening;
}

it("takes text, approval mode and files along", async () => {
  // Larger than one request between devices.
  const large = Buffer.alloc(9 * 1024 * 1024, 7);
  const outside = path.join(root, "large.bin");
  await writeFile(outside, large);
  await writeFile(path.join(a.folder, "notes.md"), "here");
  await writeFile(path.join(b.folder, "notes.md"), "there");
  const sent = await send([
    attachment(outside),
    attachment(path.join(a.folder, "notes.md")),
  ]);
  expect(sent).toMatchObject({ ok: true, left: [] });
  const draft = await taken(sent);
  expect(draft).toMatchObject({
    projectId: PROJECT,
    text: "Hello",
    approvalMode: "autonomous",
    attachments: [
      { name: "large.bin", size: large.length },
      { name: "notes.md", path: path.join(b.folder, "notes.md") },
    ],
  });
  const copy = await readFile(draft.attachments[0].path);
  expect(copy.equals(large)).toBe(true);
});

it("names what could not come along", async () => {
  await writeFile(path.join(a.folder, "only-here.md"), "x");
  const sent = await send([
    attachment(path.join(root, "gone.txt")),
    attachment(path.join(a.folder, "only-here.md")),
  ]);
  expect(sent).toMatchObject({ left: ["gone.txt", "only-here.md"] });
  expect((await taken(sent)).attachments).toEqual([]);
});

it("arrives without a project where the project is missing", async () => {
  b.hasWorkspace = false;
  expect(await taken(await send())).not.toHaveProperty("projectId");
});

it("keeps the draft here when the other device does not answer", async () => {
  b.isOnline = false;
  expect(await send()).toEqual({ ok: false, problem: "offline" });
  b.isOnline = true;
  network.isCut = true;
  expect(await send()).toEqual({ ok: false, problem: "failed" });
});

it("does not follow a path out of the workspace", async () => {
  const { left } = await b.openings.receiveDraft({
    draftId: "44444444-4444-4444-8444-444444444444",
    workspaceId: "workspace",
    text: "",
    approvalMode: "autonomous",
    attachments: [
      {
        name: "secret",
        details: {},
        content: { folderId: "shared", relativePath: "../../a/files" },
      },
    ],
  });
  expect(left).toEqual(["secret"]);
});

it("keeps a file of the project that is still on its way", async () => {
  await writeFile(path.join(a.folder, "notes.md"), "here");
  const notes = attachment(path.join(a.folder, "notes.md"));
  expect(await send([notes])).toMatchObject({ left: ["notes.md"] });
  b.isArriving = true;
  const sent = await send([notes]);
  expect(sent).toMatchObject({ ok: true, left: [] });
  expect((await taken(sent)).attachments).toMatchObject([
    { name: "notes.md", path: path.join(b.folder, "notes.md") },
  ]);
});

it("says why Pine Cloud cannot take it", async () => {
  b.cloud = { state: "empty" };
  expect(await send()).toEqual({ ok: false, problem: "used-up" });
  b.cloud = { state: "asleep", isLocked: true };
  expect(await send()).toEqual({ ok: false, problem: "locked" });
  b.cloud = { state: "asleep" };
  for (const [status, problem] of [
    [402, "used-up"],
    [503, "not-started"],
    [500, "failed"],
  ] as const) {
    vi.spyOn(network, "invoke").mockRejectedValueOnce(
      new DeviceAnswerError(status),
    );
    expect(await send()).toEqual({ ok: false, problem });
  }
});
