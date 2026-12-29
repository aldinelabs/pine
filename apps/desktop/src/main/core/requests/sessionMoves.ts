import { z } from "zod";
import {
  BRING_SESSION_CHANNEL,
  CANCEL_SESSION_MOVE_CHANNEL,
  CHECK_MOVES_CHANNEL,
  CONTINUE_HERE_CHANNEL,
  HAS_WORKSPACE_CHANNEL,
  LIST_ENVIRONMENTS_CHANNEL,
  LIST_SESSION_MOVES_CHANNEL,
  MOVE_SESSION_CHANNEL,
  FIND_MOVED_SESSION_CHANNEL,
  LOCATE_WORKSPACE_CHANNEL,
  RECEIVE_DRAFT_CHANNEL,
  RECEIVE_DRAFT_FILE_CHANNEL,
  SEND_DRAFT_CHANNEL,
  SYNC_FOR_MOVE_CHANNEL,
  TAKE_OPENING_CHANNEL,
  type SendDraftRequest,
} from "../../../shared/sessionMoves";
import {
  DraftFileSchema,
  DraftSchema,
  sendDraft,
} from "../../sessionMove/openings";
import type { PineCore } from "../pineCore";

const Project = z.object({ projectId: z.uuid() });
const Target = Project.extend({ sessionId: z.uuid() });
/** Pages in a browser see only the device they are connected to. */
const OnDevice = { onDevice: z.string().min(1).optional() };
const EndsTasks = { endsTasks: z.boolean().optional() };
const Workspace = z.object({ workspaceId: z.string().min(1) });
const Draft = Project.extend({
  deviceId: z.string().min(1),
  text: z.string(),
  approvalMode: DraftSchema.shape.approvalMode,
  attachments: z.array(z.looseObject({ path: z.string(), name: z.string() })),
});

function refuseWeb(source: string | undefined): void {
  if (source === "web")
    throw new Error("Only this device's own windows reach other devices.");
}

/** Moving conversations and drafts between the account's devices. */
export function registerSessionMoveRequests(core: PineCore): void {
  const { sessionMoves: moves, openings } = core;

  core.handle(LIST_ENVIRONMENTS_CHANNEL, async (context, request) => {
    const { onDevice, ...parsed } = Project.extend({
      sessionId: z.uuid().optional(),
      askedBy: z.string().min(1).optional(),
      ...OnDevice,
    }).parse(request);
    if (onDevice) {
      refuseWeb(context.source);
      return moves.environmentsOn(onDevice, parsed);
    }
    const result = await moves.environments(parsed);
    // A page cannot show the device a draft would continue on.
    if (context.source === "web" && !parsed.sessionId)
      result.environments = result.environments.map((environment) =>
        environment.isThisDevice || environment.problem
          ? environment
          : { ...environment, problem: "browser" as const },
      );
    return result;
  });
  core.handle(LIST_SESSION_MOVES_CHANNEL, async (_context, request) => ({
    moves: await moves.list(Project.parse(request).projectId),
    syncsConversations: moves.syncsConversations,
  }));
  core.handle(MOVE_SESSION_CHANNEL, (context, request) => {
    const { onDevice, ...move } = Target.extend({
      deviceId: z.string().min(1),
      ...EndsTasks,
      ...OnDevice,
    }).parse(request);
    if (!onDevice) return moves.move(move);
    refuseWeb(context.source);
    return moves.moveOn(onDevice, move);
  });
  core.handle(CANCEL_SESSION_MOVE_CHANNEL, (_context, request) =>
    moves.cancel(Target.parse(request)),
  );
  core.handle(CONTINUE_HERE_CHANNEL, (_context, request) =>
    moves.continueHere(Target.extend(EndsTasks).parse(request)),
  );
  core.handle(SYNC_FOR_MOVE_CHANNEL, (context, request) => {
    const { projectId, onDevice } = Project.extend(OnDevice).parse(request);
    if (!onDevice) return moves.syncNow(projectId);
    refuseWeb(context.source);
    return moves.syncOn(onDevice, projectId);
  });
  core.handle(FIND_MOVED_SESSION_CHANNEL, (context, request) => {
    refuseWeb(context.source);
    return moves.findMoved(Target.parse(request));
  });
  core.handle(SEND_DRAFT_CHANNEL, (context, request) => {
    if (context.source === "web") return { ok: false, problem: "browser" };
    const draft = Draft.parse(request) as unknown as SendDraftRequest;
    return moves.ports
      ? sendDraft(moves.ports, draft)
      : { ok: false, problem: "failed" };
  });
  core.handle(TAKE_OPENING_CHANNEL, async (context, request) => {
    const { id } = z.object({ id: z.string() }).parse(request);
    const opening = await openings.take(id);
    if (opening)
      core.rememberAttachments(
        context.clientId,
        opening.attachments.map((attachment) => attachment.path),
      );
    return opening;
  });

  // From here on, what another device of the account asks.
  core.handle(HAS_WORKSPACE_CHANNEL, (_context, request) =>
    moves.hasWorkspace(Workspace.parse(request).workspaceId),
  );
  core.handle(BRING_SESSION_CHANNEL, (_context, request) =>
    moves.bring(
      Workspace.extend({
        sessionId: z.uuid(),
        to: z.string().min(1),
        ...EndsTasks,
      }).parse(request),
    ),
  );
  core.handle(CHECK_MOVES_CHANNEL, (_context, request) => {
    void moves.checkWorkspace(Workspace.parse(request).workspaceId);
  });
  core.handle(
    LOCATE_WORKSPACE_CHANNEL,
    async (_context, request) =>
      (await moves.useWorkspace(Workspace.parse(request).workspaceId)) ?? null,
  );
  core.handle(RECEIVE_DRAFT_FILE_CHANNEL, (_context, request) =>
    openings.receiveFile(DraftFileSchema.parse(request)),
  );
  core.handle(RECEIVE_DRAFT_CHANNEL, (_context, request) =>
    openings.receiveDraft(DraftSchema.parse(request)),
  );
}
