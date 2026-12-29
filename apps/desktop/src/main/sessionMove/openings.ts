import { randomUUID } from "node:crypto";
import {
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  isReferenceAttachment,
  type PineAttachment,
} from "../../shared/attachments";
import {
  RECEIVE_DRAFT_CHANNEL,
  RECEIVE_DRAFT_FILE_CHANNEL,
  type DeviceOpening,
  type SendDraftRequest,
  type SendDraftResult,
} from "../../shared/sessionMoves";
import { cloudProblemOf, problemOfAnswer } from "./deviceProblems";
import type { MoveWorkspace, SessionMovePorts } from "./ports";

/** A request between devices holds 36 MB; base64 adds a third. */
const PART_BYTES = 8 * 1024 * 1024;
const MOST_ATTACHMENT_BYTES = 200 * 1024 * 1024;
const MOST_ATTACHMENTS = 100;
const KEPT_MS = 24 * 60 * 60_000;

const Id = z.uuid();
const FileIndex = z.number().int().min(0).max(MOST_ATTACHMENTS);

export const DraftFileSchema = z.object({
  draftId: Id,
  index: FileIndex,
  offset: z.number().int().min(0).max(MOST_ATTACHMENT_BYTES),
  data: z.base64().max(Math.ceil((PART_BYTES * 4) / 3) + 8),
});

export const DraftSchema = z.object({
  draftId: Id,
  workspaceId: z.string().optional(),
  text: z.string().max(2_000_000),
  approvalMode: z.enum(["let-me-review", "auto-approve", "autonomous", "YOLO"]),
  attachments: z
    .array(
      z.object({
        /** The attachment as the composer had it, without its path. */
        details: z.record(z.string(), z.unknown()),
        name: z.string().min(1).max(500),
        content: z.union([
          z.object({ index: FileIndex, size: z.number().int().min(0) }),
          z.object({ folderId: z.string(), relativePath: z.string() }),
        ]),
      }),
    )
    .max(MOST_ATTACHMENTS),
});
type Draft = z.infer<typeof DraftSchema>;

/** What becomes of drafts that other devices send. */
export interface OpeningHost {
  /** Holds drafts that arrived, until a page takes them. */
  directory: string;
  attachmentsRoot(projectId: string | undefined): string;
  projectOf(workspaceId: string): Promise<string | undefined>;
  workspace(projectId: string): Promise<MoveWorkspace | undefined>;
  /** Its files are still being downloaded. */
  isArriving?(projectId: string): boolean;
}

function relativeInside(folder: string, file: string): string | undefined {
  const relative = path.relative(folder, file);
  return relative === "" ||
    path.isAbsolute(relative) ||
    relative.split(path.sep)[0] === ".."
    ? undefined
    : relative.split(path.sep).join("/");
}

/** Sends a draft to another device, whose page then takes it. */
export async function sendDraft(
  ports: SessionMovePorts,
  request: SendDraftRequest,
): Promise<SendDraftResult> {
  const device = (await ports.devices().catch(() => undefined))?.find(
    ({ id, isThisDevice }) => id === request.deviceId && !isThisDevice,
  );
  if (!device?.isOnline) return { ok: false, problem: "offline" };
  const workspace = await ports.workspace(request.projectId);
  const problem = cloudProblemOf(device, workspace);
  if (problem) return { ok: false, problem };
  const draftId = randomUUID();
  const left: string[] = [];
  const attachments: Draft["attachments"] = [];
  try {
    for (const attachment of request.attachments.slice(0, MOST_ATTACHMENTS)) {
      const { path: file, ...details } = attachment;
      const folder = workspace?.folders.find(
        (item) => relativeInside(item.path, file) !== undefined,
      );
      const relativePath = folder && relativeInside(folder.path, file);
      if (folder && relativePath) {
        attachments.push({
          details,
          name: attachment.name,
          content: { folderId: folder.id, relativePath },
        });
        continue;
      }
      const stats = isReferenceAttachment(attachment)
        ? undefined
        : await stat(file).catch(() => undefined);
      if (!stats?.isFile() || stats.size > MOST_ATTACHMENT_BYTES) {
        left.push(attachment.name);
        continue;
      }
      const index = attachments.length;
      const size = await sendFile(ports, device.id, { draftId, index, file });
      attachments.push({
        details,
        name: attachment.name,
        content: { index, size },
      });
    }
    const draft: Draft = {
      draftId,
      ...(workspace ? { workspaceId: workspace.id } : {}),
      text: request.text,
      approvalMode: request.approvalMode,
      attachments,
    };
    const answer = z
      .object({ id: Id, left: z.array(z.string()) })
      .parse(await ports.invoke(device.id, RECEIVE_DRAFT_CHANNEL, draft));
    return {
      ok: true,
      opening: answer.id,
      left: [...left, ...answer.left],
    };
  } catch (error) {
    console.error("A draft could not be sent to another device.", error);
    const reason = problemOfAnswer(error);
    // Whatever else it is, the device was reached before.
    return { ok: false, problem: reason === "offline" ? "failed" : reason };
  }
}

async function sendFile(
  ports: SessionMovePorts,
  deviceId: string,
  { draftId, index, file }: { draftId: string; index: number; file: string },
): Promise<number> {
  const handle = await open(file, "r");
  try {
    const buffer = Buffer.allocUnsafe(PART_BYTES);
    let offset = 0;
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, PART_BYTES, offset);
      if (bytesRead === 0 && offset > 0) return offset;
      await ports.invoke(deviceId, RECEIVE_DRAFT_FILE_CHANNEL, {
        draftId,
        index,
        offset,
        data: buffer.subarray(0, bytesRead).toString("base64"),
      });
      offset += bytesRead;
      if (bytesRead < PART_BYTES) return offset;
    }
  } finally {
    await handle.close();
  }
}

/** Keeps the drafts other devices sent until their page asks for them. */
export class DeviceOpenings {
  constructor(private readonly host: OpeningHost) {}

  async receiveFile(part: z.infer<typeof DraftFileSchema>): Promise<void> {
    if (part.index === 0 && part.offset === 0) await this.removeOld();
    const directory = path.join(this.host.directory, part.draftId);
    await mkdir(directory, { recursive: true });
    const handle = await open(
      path.join(directory, String(part.index)),
      part.offset === 0 ? "w" : "r+",
    );
    try {
      await handle.write(
        Buffer.from(part.data, "base64"),
        0,
        null,
        part.offset,
      );
    } finally {
      await handle.close();
    }
  }

  async receiveDraft(draft: Draft): Promise<{ id: string; left: string[] }> {
    const projectId =
      draft.workspaceId === undefined
        ? undefined
        : await this.host.projectOf(draft.workspaceId);
    const folders = projectId
      ? ((await this.host.workspace(projectId))?.folders ?? [])
      : [];
    const directory = path.join(this.host.directory, draft.draftId);
    await mkdir(directory, { recursive: true });
    const root = this.host.attachmentsRoot(projectId);
    const attachments: PineAttachment[] = [];
    const left: string[] = [];
    for (const { details, name, content } of draft.attachments) {
      let file: string | undefined;
      if ("folderId" in content) {
        const folder = folders.find(({ id }) => id === content.folderId);
        const candidate =
          folder && path.join(folder.path, ...content.relativePath.split("/"));
        if (candidate && relativeInside(folder.path, candidate))
          file = candidate;
      } else {
        const received = path.join(directory, String(content.index));
        if ((await stat(received)).size !== content.size)
          throw new Error("An attachment arrived incomplete.");
        await mkdir(root, { recursive: true });
        const extension = path.extname(name).replace(/[^.A-Za-z0-9]/g, "");
        file = path.join(root, `${randomUUID()}${extension.slice(0, 20)}`);
        await rename(received, file);
      }
      const stats = file && (await stat(file).catch(() => undefined));
      if (
        file &&
        !stats &&
        "folderId" in content &&
        projectId &&
        this.host.isArriving?.(projectId)
      ) {
        // The message waits for the files, and this is one of them.
        attachments.push({
          ...(details as unknown as PineAttachment),
          name,
          path: file,
        });
        continue;
      }
      if (!file || !stats) {
        left.push(name);
        continue;
      }
      attachments.push({
        ...(details as unknown as PineAttachment),
        kind: stats.isDirectory() ? "directory" : "file",
        name,
        path: file,
        size: stats.isDirectory() ? 0 : stats.size,
        modifiedAt: stats.mtime.toISOString(),
      });
    }
    const opening: DeviceOpening = {
      ...(projectId ? { projectId } : {}),
      text: draft.text,
      approvalMode: draft.approvalMode,
      attachments,
    };
    await writeFile(
      path.join(directory, "opening.json"),
      JSON.stringify(opening),
    );
    return { id: draft.draftId, left };
  }

  /** Each opening is given out once; a reload starts with nothing. */
  async take(id: string): Promise<DeviceOpening | null> {
    if (!Id.safeParse(id).success) return null;
    const directory = path.join(this.host.directory, id);
    try {
      const opening = JSON.parse(
        await readFile(path.join(directory, "opening.json"), "utf8"),
      ) as DeviceOpening;
      await rm(directory, { recursive: true, force: true });
      return opening;
    } catch {
      return null;
    }
  }

  private async removeOld(): Promise<void> {
    for (const name of await readdir(this.host.directory).catch(() => [])) {
      const directory = path.join(this.host.directory, name);
      const stats = await stat(directory).catch(() => undefined);
      if (stats && Date.now() - stats.mtimeMs > KEPT_MS)
        await rm(directory, { recursive: true, force: true });
    }
  }
}
