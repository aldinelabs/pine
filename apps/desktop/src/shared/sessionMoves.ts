import type { AccountDevice } from "@pine/account-sync";
import type { PineApprovalMode } from "./agent";
import type { PineAttachment } from "./attachments";
import type { CloudStatus } from "./pineCloud";

/** For the interface of this device. */
export const LIST_ENVIRONMENTS_CHANNEL = "session-moves:environments" as const;
export const LIST_SESSION_MOVES_CHANNEL = "session-moves:list" as const;
export const MOVE_SESSION_CHANNEL = "session-moves:move" as const;
export const CANCEL_SESSION_MOVE_CHANNEL = "session-moves:cancel" as const;
export const CONTINUE_HERE_CHANNEL = "session-moves:continue-here" as const;
export const SYNC_FOR_MOVE_CHANNEL = "session-moves:sync-now" as const;
export const FIND_MOVED_SESSION_CHANNEL = "session-moves:find" as const;
export const SEND_DRAFT_CHANNEL = "session-moves:send-draft" as const;
export const TAKE_OPENING_CHANNEL = "session-moves:take-opening" as const;
/** Main → renderer: `SessionMovesChange` of one project. */
export const SESSION_MOVES_CHANGED_CHANNEL = "session-moves:changed" as const;

/** What one device of the account asks another. */
export const HAS_WORKSPACE_CHANNEL = "session-moves:has-workspace" as const;
export const BRING_SESSION_CHANNEL = "session-moves:bring" as const;
export const CHECK_MOVES_CHANNEL = "session-moves:check" as const;
export const LOCATE_WORKSPACE_CHANNEL = "session-moves:locate" as const;
export const RECEIVE_DRAFT_FILE_CHANNEL = "session-moves:draft-file" as const;
export const RECEIVE_DRAFT_CHANNEL = "session-moves:draft" as const;

export interface MoveDevice {
  id: string;
  name: string;
}

/** Why a device cannot be chosen now. */
export type EnvironmentProblem =
  | "offline"
  /** Moving needs the project's cloud workspace on both devices. */
  | "no-workspace"
  /** This device has yet to be let in there, which a person has to ask for. */
  | "not-paired"
  /** Pine Cloud cannot open the account's private key yet. */
  | "locked"
  /** Pine Cloud stopped, as Octavo's allowance is used up. */
  | "used-up"
  /** A page in a browser cannot show another device's Pine. */
  | "browser";

export interface WorkEnvironment extends MoveDevice {
  kind: AccountDevice["kind"];
  isThisDevice: boolean;
  problem?: EnvironmentProblem;
  /** What the machine does, for Pine Cloud. */
  cloud?: CloudStatus;
}

/** Why the conversation cannot leave this device now. */
export type SessionMoveBlocker =
  /** The project is not a cloud workspace. */
  | "no-sync"
  /** Its files are not up to date in the cloud. */
  | "not-synced"
  /** The account's key changed, and nothing syncs until that is confirmed. */
  | "key-untrusted"
  | "running"
  /** It goes along with the conversation that started it. */
  | "sub-session"
  | "assistant";

/**
 * The other device a conversation is on, which then answers; its project and
 * session ids are the ones there. Absent for one of this device.
 */
export interface OnDevice {
  onDevice?: string;
}

export interface EnvironmentsRequest extends OnDevice {
  projectId: string;
  /** Absent for a draft. */
  sessionId?: string;
}

export interface EnvironmentsResult {
  /** This device first; empty when there is nothing to choose. */
  environments: WorkEnvironment[];
  blocker?: SessionMoveBlocker;
  /** The project in the cloud, for the device that asked. */
  workspaceId?: string;
}

export type SessionMoveState =
  /** Being uploaded; `percent` once that is known. */
  | { phase: "uploading"; device: MoveDevice; percent?: number }
  /** Uploaded; the other device has not taken it yet. */
  | { phase: "waiting"; device: MoveDevice }
  /** Goes on there; here it can only be read. */
  | {
      phase: "away";
      device: MoveDevice;
      /** Being continued here. */
      isReturning?: true;
      /**
       * `running`: works there now, so it cannot be continued here yet.
       * `interrupted`: that device went away while it worked, so the last of
       * it may be missing here.
       */
      activity?: "running" | "interrupted";
    };

export type ProjectSessionMoves = Record<string, SessionMoveState>;

export interface ProjectMovesView {
  moves: ProjectSessionMoves;
  /**
   * Whether the conversations of cloud projects go to every device by
   * themselves. Without it, they are only moved.
   */
  syncsConversations: boolean;
}

export interface SessionMovesChange extends ProjectMovesView {
  projectId: string;
  /** Conversations that just arrived; their history has to be read again. */
  arrived?: string[];
  /** Another device went on with these; here they are only shown. */
  updated?: string[];
  /** Went on in two places: what only `device`, this one, had is kept here. */
  kept?: { sessionId: string; device: string };
}

export type SessionMoveProblem =
  | SessionMoveBlocker
  | Exclude<EnvironmentProblem, "browser">
  /** Background tasks would end; ask, then send `endsTasks`. */
  | "background-tasks"
  | "full"
  /** The account's plan keeps no projects, which moving goes through. */
  | "needs-plan"
  /** Pine Cloud did not start. */
  | "not-started"
  | "cancelled"
  | "failed";

export type SessionMoveResult =
  { ok: true } | { ok: false; problem: SessionMoveProblem };

export interface SessionMoveTarget {
  projectId: string;
  sessionId: string;
}

export interface MoveSessionRequest extends SessionMoveTarget, OnDevice {
  deviceId: string;
  /** The person agreed that background tasks end, or is never asked. */
  endsTasks?: boolean;
}

export interface ContinueHereRequest extends SessionMoveTarget {
  endsTasks?: boolean;
}

export interface SendDraftRequest {
  deviceId: string;
  projectId: string;
  text: string;
  approvalMode: PineApprovalMode;
  attachments: PineAttachment[];
}

/** `left`: attachments that could not go along, by name. */
export type SendDraftResult =
  | {
      ok: true;
      /** Names the draft there; the device's page takes it with this. */
      opening: string;
      left: string[];
    }
  | {
      ok: false;
      problem:
        "offline" | "browser" | "used-up" | "locked" | "not-started" | "failed";
    };

/** Where a conversation that moved away continues. */
export type FindMovedResult =
  | {
      ok: true;
      device: MoveDevice & Pick<WorkEnvironment, "kind">;
      projectId: string;
    }
  | { ok: false; problem: SessionMoveProblem };

/** A draft that another device sent here. */
export interface DeviceOpening {
  /** Absent when the project is not on this device. */
  projectId?: string;
  text: string;
  approvalMode: PineApprovalMode;
  attachments: PineAttachment[];
}

export interface PineSessionMovesApi {
  environments(request: EnvironmentsRequest): Promise<EnvironmentsResult>;
  list(projectId: string): Promise<ProjectMovesView>;
  onChanged(listener: (change: SessionMovesChange) => void): () => void;
  move(request: MoveSessionRequest): Promise<SessionMoveResult>;
  cancel(request: SessionMoveTarget): Promise<SessionMoveResult>;
  /** Takes it over through the cloud, or asks for it back without sync. */
  continueHere(request: ContinueHereRequest): Promise<SessionMoveResult>;
  syncNow(projectId: string, onDevice?: string): Promise<{ ok: boolean }>;
  findMoved(request: SessionMoveTarget): Promise<FindMovedResult>;
  sendDraft(request: SendDraftRequest): Promise<SendDraftResult>;
  takeOpening(id: string): Promise<DeviceOpening | null>;
}
