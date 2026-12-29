import { rm } from "node:fs/promises";
import path from "node:path";
import { SyncError, type SessionPlace } from "@pine/account-sync";
import type { AccountDeviceView } from "../../shared/accountSync";
import type { PineProject } from "../../shared/projects";
import {
  BRING_SESSION_CHANNEL,
  CHECK_MOVES_CHANNEL,
  HAS_WORKSPACE_CHANNEL,
  LIST_ENVIRONMENTS_CHANNEL,
  LOCATE_WORKSPACE_CHANNEL,
  MOVE_SESSION_CHANNEL,
  SYNC_FOR_MOVE_CHANNEL,
  type EnvironmentsRequest,
  type FindMovedResult,
  type EnvironmentsResult,
  type MoveDevice,
  type MoveSessionBackRequest,
  type MoveSessionRequest,
  type ProjectSessionMoves,
  type SessionMoveBlocker,
  type SessionMoveProblem,
  type SessionMoveResult,
  type SessionMoveState,
  type SessionMoveTarget,
  type SessionMovesChange,
  type WorkEnvironment,
} from "../../shared/sessionMoves";
import { PINE_CLOUD_ID } from "../../shared/pineCloud";
import type { ProjectDataPaths } from "../projects/projectRepository";
// Not in the package's index: only the main process moves conversations.
import {
  SessionMoveError,
  SessionMover,
} from "../../../../../packages/workspace-sync/src/sessionMove";
import { cloudProblemOf, problemOfAnswer } from "./deviceProblems";
import {
  FilesNotSyncedError,
  type MoveWorkspace,
  type SessionMovePorts,
} from "./ports";
import {
  MoveRecordFile,
  emptyRecords,
  type MoveRecords,
  type OutgoingMove,
} from "./records";
import {
  findSessionFiles,
  packSession,
  readPackage,
  unpackSession,
  type PackagePlace,
} from "./sessionPackage";

const MOVES_DIRECTORY = "session-moves";
const ASK_TIMEOUT_MS = 6_000;
/** Pine Cloud may have to start first. */
const ASK_CLOUD_TIMEOUT_MS = 120_000;
/** Nobody else wakes Pine Cloud for a conversation that waits for it. */
const TELL_DELAYS_MS = [0, 5_000, 30_000, 120_000];
const RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000];
/** Changes arrive as events; this only finds what an event missed. */
const CHECK_INTERVAL_MS = 5 * 60_000;
/** How long "moving back" shows while nothing arrives. */
const RETURN_TIMEOUT_MS = 10 * 60_000;

/** What moving needs from the rest of Pine. */
export interface SessionMoveHost {
  /** This computer as the other one names it. */
  device: { name: string; platform: string };
  projects(): Promise<PineProject[]>;
  project(projectId: string): Promise<PineProject>;
  dataPaths(projectId: string): ProjectDataPaths;
  isBusy(sessionId: string): boolean;
  hasRunningTasks(sessionId: string): boolean;
  isAssistant(projectId: string, sessionId: string): Promise<boolean>;
  /** Closes a session everywhere, so its file is complete and stays as it is. */
  release(projectId: string, sessionId: string): Promise<void>;
  /** Records the sub-sessions of a conversation that arrived. */
  link(projectId: string, parent: string, children: string[]): Promise<void>;
  sessionsChanged(): void;
  /** Without the cloud features every conversation here goes on here. */
  isOn?(): boolean;
  changed(change: SessionMovesChange): void;
}

interface ProjectMoves {
  records: MoveRecords;
  file: MoveRecordFile;
  /** One check at a time; another one asked for meanwhile follows it. */
  checking?: Promise<void>;
  isStale: boolean;
  retry?: ReturnType<typeof setTimeout>;
  failures: number;
}

interface ActiveMove {
  abort: AbortController;
  percent?: number;
}

class MoveFailure extends Error {
  constructor(readonly problem: SessionMoveProblem) {
    super(problem);
  }
}

/** Thrown at whatever would change a conversation that is not here. */
export class SessionElsewhereError extends Error {
  constructor(device: string) {
    super(
      `This conversation continues on ${device}. Move it back to continue it here.`,
    );
  }
}

/**
 * Moves conversations between this device and the others of the account. A
 * conversation goes on in one place at a time: from the moment it starts to
 * leave until the cloud says it is here, this device only shows it.
 */
export class SessionMoves {
  private readonly projects = new Map<string, ProjectMoves>();
  private readonly active = new Map<string, ActiveMove>();
  private readonly returning = new Map<string, ReturnType<typeof setTimeout>>();
  /** Every conversation that is not to be continued here, with its device. */
  private readonly elsewhere = new Map<string, string>();
  private mover: {
    key: string;
    service: unknown;
    cipher: unknown;
    mover: SessionMover;
  }[] = [];
  private interval: ReturnType<typeof setInterval> | undefined;
  private stopListening: (() => void) | undefined;
  private isStopped = false;
  private receiving = 0;

  constructor(
    private readonly host: SessionMoveHost,
    readonly ports: SessionMovePorts | undefined,
  ) {}

  /** Reads what was under way, before anything can continue a conversation. */
  async load(): Promise<void> {
    await Promise.all(
      (await this.host.projects()).map(({ id }) => this.open(id)),
    );
  }

  start(): void {
    const { ports } = this;
    if (!ports) return;
    this.stopListening = ports.onChange((workspaceId) => {
      void this.checkWorkspace(workspaceId);
    });
    this.interval = setInterval(
      () => void this.checkWorkspace(),
      CHECK_INTERVAL_MS,
    );
    this.interval.unref?.();
    void this.checkWorkspace();
  }

  stop(): void {
    this.isStopped = true;
    this.stopListening?.();
    clearInterval(this.interval);
    for (const { abort } of this.active.values()) abort.abort();
    for (const { retry } of this.projects.values()) clearTimeout(retry);
    for (const timer of this.returning.values()) clearTimeout(timer);
  }

  /** The cloud features came or went, so conversations are elsewhere or not. */
  featuresChanged(): void {
    if (!this.isOn) for (const { abort } of this.active.values()) abort.abort();
    this.refreshElsewhere();
    for (const [projectId, state] of this.projects)
      this.announce(projectId, state);
    if (this.isOn) void this.checkWorkspace();
  }

  private get isOn(): boolean {
    return this.host.isOn?.() ?? true;
  }

  isElsewhere(sessionId: string): boolean {
    return this.elsewhere.has(sessionId);
  }

  /** Call before anything that would change a conversation. */
  assertHere(sessionId: string): void {
    const device = this.elsewhere.get(sessionId);
    if (device !== undefined) throw new SessionElsewhereError(device);
  }

  async list(projectId: string): Promise<ProjectSessionMoves> {
    return this.statesOf(await this.open(projectId));
  }

  /** `askedBy`: another device that shows the conversation. */
  async environments({
    projectId,
    sessionId,
    askedBy,
  }: EnvironmentsRequest & {
    askedBy?: string;
  }): Promise<EnvironmentsResult> {
    const { ports } = this;
    // What cannot move anywhere needs no menu about it.
    if (sessionId && !ports?.hasSync()) return { environments: [] };
    const devices = await ports?.devices().catch(() => undefined);
    const known = devices ? this.selectable(devices, askedBy) : [];
    if (!ports || !known.some(({ isThisDevice }) => !isThisDevice))
      return { environments: [] };
    const project = await ports.workspace(projectId);
    const workspace = sessionId ? project : undefined;
    const environments = await Promise.all(
      known.map(async (device): Promise<WorkEnvironment> => {
        const { id, name, kind, isThisDevice } = device;
        // The device that asks knows best how it is there.
        const problem =
          isThisDevice || id === askedBy
            ? undefined
            : !device.isOnline
              ? "offline"
              : (cloudProblemOf(device, project) ??
                (workspace
                  ? await this.problemOf(device, workspace.id)
                  : undefined));
        return {
          id,
          name,
          kind,
          isThisDevice,
          ...(problem ? { problem } : {}),
          ...(device.cloud ? { cloud: device.cloud } : {}),
        };
      }),
    );
    environments.sort(
      (a, b) =>
        Number(b.isThisDevice) - Number(a.isThisDevice) ||
        Number(a.kind === "cloud") - Number(b.kind === "cloud") ||
        a.name.localeCompare(b.name),
    );
    const blocker = sessionId
      ? await this.blockerOf(projectId, sessionId, workspace)
      : undefined;
    return {
      environments,
      ...(blocker ? { blocker } : {}),
      ...(workspace ? { workspaceId: workspace.id } : {}),
    };
  }

  /**
   * Devices a conversation can run on; the page on the web is none. The one
   * that asks need not be reachable: it comes for the conversation itself.
   */
  private selectable(
    devices: AccountDeviceView[],
    askedBy?: string,
  ): AccountDeviceView[] {
    return devices.filter(
      (device) =>
        device.isThisDevice ||
        device.id === askedBy ||
        device.id === PINE_CLOUD_ID ||
        (device.kind !== "web" && device.host !== undefined),
    );
  }

  private async problemOf(
    device: Pick<AccountDeviceView, "id" | "isPaired">,
    workspaceId: string,
  ): Promise<"offline" | "no-workspace" | "not-paired" | undefined> {
    // It has all of the account's workspaces, and is not woken to say so.
    if (device.id === PINE_CLOUD_ID) return undefined;
    if (!device.isPaired) return "not-paired";
    try {
      const answer = await this.ask(device.id, HAS_WORKSPACE_CHANNEL, {
        workspaceId,
      });
      return answer === true ? undefined : "no-workspace";
    } catch {
      return "offline";
    }
  }

  private async ask(
    deviceId: string,
    channel: string,
    request: unknown,
    timeoutMs = deviceId === PINE_CLOUD_ID
      ? ASK_CLOUD_TIMEOUT_MS
      : ASK_TIMEOUT_MS,
  ): Promise<unknown> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        this.ports!.invoke(deviceId, channel, request),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("The other device did not answer.")),
            timeoutMs,
          );
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async blockerOf(
    projectId: string,
    sessionId: string,
    workspace: MoveWorkspace | undefined,
  ): Promise<SessionMoveBlocker | undefined> {
    if (await this.host.isAssistant(projectId, sessionId)) return "assistant";
    const project = await this.host.project(projectId);
    if (
      project.sessionParents?.[sessionId] &&
      !project.sessionParentProjects?.[sessionId]
    )
      return "sub-session";
    if (!workspace) return "no-sync";
    if (workspace.isKeyUntrusted) return "key-untrusted";
    if (this.familyOf(project, sessionId).some((id) => this.host.isBusy(id)))
      return "running";
    return workspace.isSynced ? undefined : "not-synced";
  }

  /** The conversation and the sub-sessions that go along with it. */
  private familyOf(project: PineProject, sessionId: string): string[] {
    return [
      sessionId,
      ...Object.entries(project.sessionParents ?? {})
        .filter(
          ([child, parent]) =>
            parent === sessionId && !project.sessionParentProjects?.[child],
        )
        .map(([child]) => child),
    ];
  }

  move(request: MoveSessionRequest): Promise<SessionMoveResult> {
    return this.answer(() => this.moveNow(request));
  }

  /** Another device asks for a conversation of a shared workspace. */
  bring(request: {
    workspaceId: string;
    sessionId: string;
    to: string;
    endsTasks?: boolean;
  }): Promise<SessionMoveResult> {
    return this.answer(async () => {
      const project = await this.projectOf(request.workspaceId);
      if (!project) throw new MoveFailure("no-workspace");
      await this.moveNow(
        {
          projectId: project,
          sessionId: request.sessionId,
          deviceId: request.to,
          endsTasks: request.endsTasks,
        },
        true,
      );
    });
  }

  private async answer(work: () => Promise<void>): Promise<SessionMoveResult> {
    try {
      await work();
      return { ok: true };
    } catch (error) {
      if (error instanceof MoveFailure)
        return { ok: false, problem: error.problem };
      console.error("A conversation could not be moved.", error);
      return { ok: false, problem: "failed" };
    }
  }

  /** `isAsked`: the target itself asked, so it is there and has the project. */
  private async moveNow(
    { projectId, sessionId, deviceId, endsTasks }: MoveSessionRequest,
    isAsked = false,
  ): Promise<void> {
    const { ports, host } = this;
    if (!ports) throw new MoveFailure("failed");
    const project = await host.project(projectId);
    const state = await this.open(projectId);
    const [devices, workspace] = await Promise.all([
      ports.devices(),
      ports.workspace(projectId),
    ]);
    const target = this.selectable(
      devices ?? [],
      isAsked ? deviceId : undefined,
    ).find(({ id, isThisDevice }) => id === deviceId && !isThisDevice);
    if (!target || (!isAsked && !target.isOnline))
      throw new MoveFailure("offline");
    const blocker = await this.blockerOf(projectId, sessionId, workspace);
    // The round of file sync below brings the files up to date, or fails.
    if (blocker && blocker !== "not-synced") throw new MoveFailure(blocker);
    if (!workspace) throw new MoveFailure("no-sync");
    if (!isAsked) {
      const problem =
        cloudProblemOf(target, workspace) ??
        (await this.problemOf(target, workspace.id));
      if (problem) throw new MoveFailure(problem);
    }

    // From here to the record nothing waits, so nobody gets in between.
    const sessions = this.familyOf(project, sessionId);
    if (state.records.outgoing[sessionId] || this.active.has(sessionId))
      throw new MoveFailure("failed");
    if (sessions.some((id) => host.isBusy(id)))
      throw new MoveFailure("running");
    if (!endsTasks && sessions.some((id) => host.hasRunningTasks(id)))
      throw new MoveFailure("background-tasks");
    const device = { id: target.id, name: target.name };
    const active: ActiveMove = { abort: new AbortController() };
    const { signal } = active.abort;
    this.active.set(sessionId, active);
    const record: OutgoingMove = { phase: "uploading", device, sessions };
    const directory = this.directory(projectId, `out-${sessionId}`);
    const drop = async () => {
      delete state.records.outgoing[sessionId];
      await this.save(projectId, state);
    };
    try {
      state.records.outgoing[sessionId] = record;
      await this.save(projectId, state);
      for (const id of sessions) await host.release(projectId, id);
      // Its last answer may have changed files after the previous round.
      await ports.syncNow(projectId).catch((error: unknown) => {
        throw new MoveFailure(
          error instanceof FilesNotSyncedError &&
            error.problem === "key-untrusted"
            ? "key-untrusted"
            : "not-synced",
        );
      });
      signal.throwIfAborted();
      const mover = await this.moverOf(projectId, workspace.id);
      if (!mover) throw new MoveFailure("offline");
      await rm(directory, { recursive: true, force: true });
      await packSession(
        await this.placeOf(projectId, workspace),
        sessions,
        directory,
      );
      await mover.handOver(sessionId, directory, deviceId, {
        signal,
        onProgress: (done, total) => {
          const percent =
            total > 0 ? Math.min(99, Math.floor((done / total) * 100)) : 0;
          if (percent === active.percent) return;
          active.percent = percent;
          this.announce(projectId, state);
        },
        beforeHandover: async () => {
          record.phase = "committing";
          await this.save(projectId, state);
        },
      });
      record.phase = "moving";
      await this.save(projectId, state);
    } catch (error) {
      if (
        record.phase === "uploading" ||
        // The cloud answered, and the answer was no.
        (error instanceof SessionMoveError && error.reason === "full")
      )
        await drop();
      if (
        state.records.outgoing[sessionId] ||
        error instanceof SessionMoveError
      )
        this.checkSoon(projectId, state);
      throw this.failureOf(error, signal);
    } finally {
      this.active.delete(sessionId);
      this.announce(projectId, state);
      await rm(directory, { recursive: true, force: true }).catch(
        () => undefined,
      );
    }
    // It also hears from the cloud; asking only makes it quicker.
    void this.tellOfMove(deviceId, workspace.id);
  }

  /** Pine Cloud sleeps until it is told, so a failure is not left at that. */
  private async tellOfMove(
    deviceId: string,
    workspaceId: string,
  ): Promise<void> {
    const delays =
      deviceId === PINE_CLOUD_ID ? TELL_DELAYS_MS : TELL_DELAYS_MS.slice(0, 1);
    for (const delay of delays) {
      if (delay)
        await new Promise<void>((resolve) => {
          setTimeout(resolve, delay).unref?.();
        });
      if (this.isStopped) return;
      try {
        await this.ask(deviceId, CHECK_MOVES_CHANNEL, { workspaceId });
        return;
      } catch {
        // Once more, if there is another time.
      }
    }
  }

  private failureOf(error: unknown, signal?: AbortSignal): unknown {
    if (signal?.aborted) return new MoveFailure("cancelled");
    if (error instanceof SessionMoveError) {
      if (error.reason === "full") return new MoveFailure("full");
      if (error.reason === "unsettled") return new MoveFailure("offline");
    }
    if (error instanceof SyncError && error.reason !== "rejected")
      return new MoveFailure("offline");
    return error;
  }

  /** Takes a conversation back that the other device has not taken. */
  cancel({
    projectId,
    sessionId: asked,
  }: SessionMoveTarget): Promise<SessionMoveResult> {
    return this.answer(async () => {
      const state = await this.open(projectId);
      const sessionId = this.movedOf(state, asked);
      const record = state.records.outgoing[sessionId];
      const active = this.active.get(sessionId);
      if (active && record?.phase === "uploading") {
        active.abort.abort();
        return;
      }
      if (!record || record.phase === "away" || active)
        throw new MoveFailure("failed");
      const workspace = await this.ports?.workspace(projectId);
      if (workspace?.isKeyUntrusted) throw new MoveFailure("key-untrusted");
      const mover = workspace && (await this.moverOf(projectId, workspace.id));
      if (!mover) throw new MoveFailure("offline");
      try {
        const place = await mover.cancel(sessionId);
        await this.settle(projectId, state, sessionId, place);
        // The other device was faster.
        if (state.records.outgoing[sessionId])
          throw new MoveFailure("cancelled");
      } catch (error) {
        throw this.failureOf(error);
      }
    });
  }

  /** Asks the device that has a conversation to move it here. */
  moveBack({
    projectId,
    sessionId: asked,
    endsTasks,
  }: MoveSessionBackRequest): Promise<SessionMoveResult> {
    return this.answer(async () => {
      const { ports } = this;
      const state = await this.open(projectId);
      const sessionId = this.movedOf(state, asked);
      const record = state.records.outgoing[sessionId];
      const workspace = await ports?.workspace(projectId);
      if (!ports || record?.phase !== "away") throw new MoveFailure("failed");
      if (!workspace) throw new MoveFailure("no-sync");
      // It could not be received here.
      if (workspace.isKeyUntrusted) throw new MoveFailure("key-untrusted");
      const cloud = await ports.cloud(projectId);
      if (!cloud) throw new MoveFailure("offline");
      this.setReturning(projectId, state, sessionId, true);
      let result: SessionMoveResult;
      try {
        // It answers once everything is uploaded, however long that takes.
        result = (await ports.invoke(record.device.id, BRING_SESSION_CHANNEL, {
          workspaceId: workspace.id,
          sessionId,
          to: cloud.deviceId,
          ...(endsTasks ? { endsTasks } : {}),
        })) as SessionMoveResult;
      } catch (error) {
        this.setReturning(projectId, state, sessionId, false);
        // It may be on its way all the same.
        this.checkSoon(projectId, state);
        throw new MoveFailure(problemOfAnswer(error));
      }
      if (!result.ok) {
        this.setReturning(projectId, state, sessionId, false);
        throw new MoveFailure(result.problem);
      }
      void this.check(projectId);
    });
  }

  private setReturning(
    projectId: string,
    state: ProjectMoves,
    sessionId: string,
    isReturning: boolean,
  ): void {
    clearTimeout(this.returning.get(sessionId));
    this.returning.delete(sessionId);
    if (isReturning) {
      const timer = setTimeout(
        () => this.setReturning(projectId, state, sessionId, false),
        RETURN_TIMEOUT_MS,
      );
      timer.unref?.();
      this.returning.set(sessionId, timer);
    }
    this.announce(projectId, state);
  }

  /** Where a conversation that moved away can be shown. */
  async findMoved({
    projectId,
    sessionId,
  }: SessionMoveTarget): Promise<FindMovedResult> {
    let found: Omit<FindMovedResult & { ok: true }, "ok"> | undefined;
    const result = await this.answer(async () => {
      const { ports } = this;
      const state = await this.open(projectId);
      const record = state.records.outgoing[this.movedOf(state, sessionId)];
      const workspace = await ports?.workspace(projectId);
      if (!ports || !record) throw new MoveFailure("failed");
      if (!workspace) throw new MoveFailure("no-sync");
      const there = await this.ask(record.device.id, LOCATE_WORKSPACE_CHANNEL, {
        workspaceId: workspace.id,
      }).catch((error: unknown) => {
        throw new MoveFailure(problemOfAnswer(error));
      });
      if (typeof there !== "string") throw new MoveFailure("no-workspace");
      const { id, name } = record.device;
      const device = (await ports.devices())?.find((known) => known.id === id);
      found = {
        device: { id, name, kind: device?.kind ?? "desktop" },
        projectId: there,
      };
    });
    if (!result.ok) return result;
    return found ? { ok: true, ...found } : { ok: false, problem: "failed" };
  }

  /**
   * The same questions about a conversation that is on another device, which
   * answers them; "this device" stays the one the person sits at.
   */
  async environmentsOn(
    deviceId: string,
    request: EnvironmentsRequest,
  ): Promise<EnvironmentsResult> {
    const devices = await this.ports?.devices().catch(() => undefined);
    const own = devices?.find(({ isThisDevice }) => isThisDevice);
    if (!devices || !own) return { environments: [] };
    const answer = (await this.ask(deviceId, LIST_ENVIRONMENTS_CHANNEL, {
      ...request,
      askedBy: own.id,
    })) as EnvironmentsResult;
    const result =
      deviceId === PINE_CLOUD_ID
        ? this.completed(answer, request, devices)
        : answer;
    const isMissingHere =
      result.workspaceId !== undefined &&
      (await this.projectOf(result.workspaceId)) === undefined;
    return {
      ...result,
      environments: result.environments
        .map(({ problem, ...environment }) => {
          const isThisDevice = environment.id === own.id;
          const now = isThisDevice
            ? isMissingHere
              ? ("no-workspace" as const)
              : undefined
            : problem;
          return { ...environment, isThisDevice, ...(now && { problem: now }) };
        })
        .sort((a, b) => Number(b.isThisDevice) - Number(a.isThisDevice)),
    };
  }

  /**
   * Pine Cloud has no list of the account's devices of its own, so what it
   * says of the conversation is joined with the two that matter here.
   */
  private completed(
    answer: EnvironmentsResult,
    { sessionId }: EnvironmentsRequest,
    devices: AccountDeviceView[],
  ): EnvironmentsResult {
    const known = new Set(answer.environments.map(({ id }) => id));
    const isUnsynced =
      sessionId !== undefined && !answer.blocker && !answer.workspaceId;
    return {
      ...answer,
      ...(isUnsynced ? { blocker: "no-sync" as const } : {}),
      environments: [
        ...answer.environments.map((environment) => {
          const { cloud } =
            devices.find(({ id }) => id === environment.id) ?? {};
          return cloud ? { ...environment, cloud } : environment;
        }),
        ...devices
          .filter(
            ({ id, isThisDevice }) =>
              (isThisDevice || id === PINE_CLOUD_ID) && !known.has(id),
          )
          .map(({ id, name, kind, isThisDevice, cloud }) => ({
            id,
            name,
            kind,
            isThisDevice,
            ...(cloud ? { cloud } : {}),
          })),
      ],
    };
  }

  moveOn(
    deviceId: string,
    request: MoveSessionRequest,
  ): Promise<SessionMoveResult> {
    let result: SessionMoveResult = { ok: true };
    return this.answer(async () => {
      const { ports } = this;
      if (!ports) throw new MoveFailure("failed");
      const isHere = (await ports.devices())?.some(
        ({ id, isThisDevice }) => isThisDevice && id === request.deviceId,
      );
      // It answers once everything is uploaded, however long that takes.
      result = (await (
        isHere
          ? this.fetchFrom(deviceId, request)
          : ports.invoke(deviceId, MOVE_SESSION_CHANNEL, request)
      ).catch((error: unknown) => {
        throw error instanceof MoveFailure
          ? error
          : new MoveFailure(problemOfAnswer(error));
      })) as SessionMoveResult;
    }).then((answer) => (answer.ok ? result : answer));
  }

  /** The other device may have no way here, so it is asked to let go. */
  private async fetchFrom(
    deviceId: string,
    { projectId, sessionId, deviceId: to, endsTasks }: MoveSessionRequest,
  ): Promise<unknown> {
    const { blocker, workspaceId } = (await this.ask(
      deviceId,
      LIST_ENVIRONMENTS_CHANNEL,
      { projectId, sessionId, askedBy: to },
    )) as EnvironmentsResult;
    if (!workspaceId) throw new MoveFailure(blocker ?? "no-sync");
    const here = await this.projectOf(workspaceId);
    if (!here) throw new MoveFailure("no-workspace");
    if ((await this.ports!.workspace(here))?.isKeyUntrusted)
      throw new MoveFailure("key-untrusted");
    const result = await this.ports!.invoke(deviceId, BRING_SESSION_CHANNEL, {
      workspaceId,
      sessionId,
      to,
      ...(endsTasks ? { endsTasks } : {}),
    });
    void this.check(here);
    return result;
  }

  async syncOn(deviceId: string, projectId: string): Promise<{ ok: boolean }> {
    try {
      return (await this.ports?.invoke(deviceId, SYNC_FOR_MOVE_CHANNEL, {
        projectId,
      })) as { ok: boolean };
    } catch {
      return { ok: false };
    }
  }

  /** A sub-session is wherever the conversation it belongs to is. */
  private movedOf({ records }: ProjectMoves, sessionId: string): string {
    return (
      Object.entries(records.outgoing).find(([, { sessions }]) =>
        sessions.includes(sessionId),
      )?.[0] ?? sessionId
    );
  }

  async syncNow(projectId: string): Promise<{ ok: boolean }> {
    try {
      await this.ports?.syncNow(projectId);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  /** The project on this device that is this cloud workspace. */
  async projectOf(workspaceId: string): Promise<string | undefined> {
    for (const { id } of await this.host.projects())
      if ((await this.ports?.workspace(id))?.id === workspaceId) return id;
    return undefined;
  }

  /** Whether a conversation of this workspace could go on here. */
  async hasWorkspace(workspaceId: string): Promise<boolean> {
    return (
      (await this.projectOf(workspaceId)) !== undefined ||
      ((await this.ports?.hasWorkspace?.(workspaceId)) ?? false)
    );
  }

  /** Like `projectOf`, but makes the project where Pine does so by itself. */
  async useWorkspace(workspaceId: string): Promise<string | undefined> {
    return (
      (await this.projectOf(workspaceId)) ??
      (await this.ports?.openWorkspace?.(workspaceId))
    );
  }

  /** Whether a conversation is being sent or received right now. */
  get isBusy(): boolean {
    return this.active.size > 0 || this.receiving > 0;
  }

  /** A conversation cannot be deleted while it is on its way. */
  assertDeletable(sessionId: string): void {
    if (!this.isOn) return;
    for (const { records } of this.projects.values())
      for (const [id, { phase, sessions }] of Object.entries(records.outgoing))
        if (
          phase !== "away" &&
          (id === sessionId || sessions.includes(sessionId))
        )
          throw new Error("Cancel moving the conversation before deleting it.");
  }

  /** Deleted here. Where it is another device's, only the copy here is gone. */
  async deleted(projectId: string, sessionId: string): Promise<void> {
    const state = await this.open(projectId);
    if (state.records.outgoing[sessionId]) {
      delete state.records.outgoing[sessionId];
      await this.save(projectId, state);
      return;
    }
    if (!(await this.ports?.workspace(projectId))) return;
    state.records.removed.push(sessionId);
    await this.save(projectId, state);
    void this.check(projectId);
  }

  async checkWorkspace(workspaceId?: string): Promise<void> {
    try {
      for (const { id } of await this.host.projects()) {
        if (
          workspaceId !== undefined &&
          (await this.ports?.workspace(id))?.id !== workspaceId
        )
          continue;
        void this.check(id);
      }
      for (const id of (await this.ports?.openArrivals?.(workspaceId)) ?? [])
        void this.check(id);
    } catch (error) {
      // The next look, or the next change, finds what this one missed.
      if (error instanceof SyncError) return;
      console.error("Looking for moved conversations failed.", error);
    }
  }

  /** Compares what this device believes with where the cloud says things are. */
  async check(projectId: string): Promise<void> {
    const state = await this.open(projectId);
    state.isStale = true;
    state.checking ??= (async () => {
      while (state.isStale && !this.isStopped) {
        state.isStale = false;
        clearTimeout(state.retry);
        try {
          await this.checkNow(projectId, state);
          state.failures = 0;
        } catch (error) {
          if (
            !(error instanceof SyncError) &&
            !(error instanceof FilesNotSyncedError)
          )
            console.error("Moving a conversation failed.", error);
          this.checkSoon(projectId, state);
          return;
        }
      }
    })().finally(() => {
      state.checking = undefined;
    });
    return state.checking;
  }

  private checkSoon(projectId: string, state: ProjectMoves): void {
    if (this.isStopped) return;
    clearTimeout(state.retry);
    const delay =
      RETRY_DELAYS_MS[Math.min(state.failures, RETRY_DELAYS_MS.length - 1)];
    state.failures += 1;
    state.retry = setTimeout(() => void this.check(projectId), delay);
    state.retry.unref?.();
  }

  private async checkNow(
    projectId: string,
    state: ProjectMoves,
  ): Promise<void> {
    const { records } = state;
    // Nothing of these was handed over, so the cloud need not be asked.
    for (const [sessionId, { phase }] of Object.entries(records.outgoing))
      if (phase === "uploading" && !this.active.has(sessionId)) {
        delete records.outgoing[sessionId];
        await this.save(projectId, state);
        await rm(this.directory(projectId, `out-${sessionId}`), {
          recursive: true,
          force: true,
        });
      }
    let failure: unknown;
    // Taken already: it only has to be put in place, also without a network.
    for (const [sessionId, { phase }] of Object.entries(records.incoming))
      if (phase === "taken")
        await this.putInPlace(projectId, state, sessionId).catch(
          (error: unknown) => (failure = error),
        );

    const workspace = await this.ports?.workspace(projectId);
    const mover = workspace && (await this.moverOf(projectId, workspace.id));
    if (!workspace || !mover) {
      if (failure) throw failure as Error;
      return;
    }
    const deviceId = (await this.ports!.cloud(projectId))?.deviceId;
    // The key was replaced just now; the next check has the new one.
    if (deviceId === undefined) return;
    for (const sessionId of [...records.removed]) {
      await mover.remove(sessionId);
      records.removed = records.removed.filter((id) => id !== sessionId);
      await this.save(projectId, state);
    }

    const places = await mover.places();
    for (const [sessionId, { phase }] of Object.entries(records.outgoing)) {
      if (this.active.has(sessionId)) continue;
      const place = places.get(sessionId);
      // A place that cannot be read may be anyone's.
      if (!place && places.has(sessionId)) continue;
      const isMine =
        !place || (place.state === "here" && place.deviceId === deviceId);
      await this.settle(
        projectId,
        state,
        sessionId,
        // The commit may still be on its way; this one overtakes it.
        phase === "committing" && isMine
          ? await mover.cancel(sessionId)
          : place,
      );
    }
    for (const sessionId of Object.keys(records.incoming))
      if (records.incoming[sessionId]?.phase === "taking")
        await this.take(projectId, state, mover, sessionId).catch(
          (error: unknown) => (failure = error),
        );
    for (const [sessionId, place] of places) {
      if (!place || this.active.has(sessionId)) continue;
      if (place.state === "moving" && place.to === deviceId)
        await this.receive(projectId, state, mover, sessionId).catch(
          (error: unknown) => (failure = error),
        );
      else if (
        !records.outgoing[sessionId] &&
        !(place.state === "here" && place.deviceId === deviceId) &&
        !(place.state === "moving" && place.from === deviceId) &&
        (await this.hasSession(projectId, sessionId))
      )
        await this.settle(projectId, state, sessionId, place);
    }
    if (failure) throw failure as Error;
  }

  /** Makes the record say what the cloud says. */
  private async settle(
    projectId: string,
    state: ProjectMoves,
    sessionId: string,
    place: SessionPlace | undefined,
  ): Promise<void> {
    const { records } = state;
    const deviceId = (await this.ports?.cloud(projectId))?.deviceId;
    if (deviceId === undefined) return;
    const record = records.outgoing[sessionId];
    const owner =
      place && (place.state === "here" ? place.deviceId : place.from);
    if (!owner || (owner === deviceId && place?.state === "here")) {
      // What is being put in place replaces the copy here first.
      if (!record || records.incoming[sessionId]) return;
      delete records.outgoing[sessionId];
      await this.save(projectId, state);
      return;
    }
    const isLeaving = owner === deviceId;
    const id = isLeaving && place?.state === "moving" ? place.to : owner;
    if (
      record?.device.id === id &&
      record.phase === (isLeaving ? "moving" : "away")
    )
      return;
    const devices = await this.ports?.devices().catch(() => undefined);
    const project = await this.host.project(projectId);
    records.outgoing[sessionId] = {
      phase: isLeaving ? "moving" : "away",
      device: {
        id,
        name:
          devices?.find((device) => device.id === id)?.name ??
          (record?.device.id === id ? record.device.name : ""),
      },
      sessions: record?.sessions ?? this.familyOf(project, sessionId),
    };
    await this.save(projectId, state);
    if (!record)
      for (const session of records.outgoing[sessionId].sessions)
        await this.host.release(projectId, session);
  }

  /** Brings a conversation here that is on its way to this device. */
  private async receive(
    projectId: string,
    state: ProjectMoves,
    mover: SessionMover,
    sessionId: string,
  ): Promise<void> {
    this.receiving += 1;
    try {
      await this.receiveNow(projectId, state, mover, sessionId);
    } finally {
      this.receiving -= 1;
    }
  }

  private async receiveNow(
    projectId: string,
    state: ProjectMoves,
    mover: SessionMover,
    sessionId: string,
  ): Promise<void> {
    // The files it worked on have to be here before it goes on.
    await this.ports!.syncNow(projectId);
    const directory = this.directory(projectId, `in-${sessionId}`);
    try {
      const { from, since } = await mover.retrieve(sessionId, directory);
      await readPackage(directory);
      state.records.incoming[sessionId] = { phase: "taking", from, since };
      await this.save(projectId, state);
    } catch (error) {
      if (!(error instanceof SessionMoveError) || error.reason !== "withdrawn")
        throw error;
      await rm(directory, { recursive: true, force: true });
      return;
    }
    await this.take(projectId, state, mover, sessionId);
  }

  private async take(
    projectId: string,
    state: ProjectMoves,
    mover: SessionMover,
    sessionId: string,
  ): Promise<void> {
    const incoming = state.records.incoming[sessionId];
    try {
      await mover.take(sessionId, incoming);
    } catch (error) {
      if (!(error instanceof SessionMoveError) || error.reason !== "withdrawn")
        throw error;
      // Taken back in time. If it was sent anew, the next check finds it.
      delete state.records.incoming[sessionId];
      await this.save(projectId, state);
      await rm(this.directory(projectId, `in-${sessionId}`), {
        recursive: true,
        force: true,
      });
      state.isStale = true;
      return;
    }
    incoming.phase = "taken";
    await this.save(projectId, state);
    await this.putInPlace(projectId, state, sessionId);
  }

  private async putInPlace(
    projectId: string,
    state: ProjectMoves,
    sessionId: string,
  ): Promise<void> {
    const { records } = state;
    const directory = this.directory(projectId, `in-${sessionId}`);
    const ids = await unpackSession(
      await this.placeOf(projectId, await this.ports?.workspace(projectId)),
      directory,
      records.incoming[sessionId].since,
    );
    if (ids.length > 1)
      await this.host.link(projectId, sessionId, ids.slice(1));
    delete records.incoming[sessionId];
    delete records.outgoing[sessionId];
    clearTimeout(this.returning.get(sessionId));
    this.returning.delete(sessionId);
    await this.save(projectId, state, ids);
    this.host.sessionsChanged();
    await rm(directory, { recursive: true, force: true }).catch(
      () => undefined,
    );
  }

  private async placeOf(
    projectId: string,
    workspace: MoveWorkspace | undefined,
  ): Promise<PackagePlace> {
    const project = await this.host.project(projectId);
    const folder = project.folders.find(
      ({ id }) => id === project.defaultFolderId,
    );
    if (!folder)
      throw new Error("The project's default folder is unavailable.");
    return {
      device: this.host.device,
      dataPaths: this.host.dataPaths(projectId),
      cwd: folder.path,
      folders: workspace?.folders ?? project.folders,
    };
  }

  private async hasSession(
    projectId: string,
    sessionId: string,
  ): Promise<boolean> {
    const files = await findSessionFiles(
      this.host.dataPaths(projectId).sessionsRoot,
      new Set([sessionId]),
    );
    return files.has(sessionId);
  }

  private async moverOf(
    projectId: string,
    workspaceId: string,
  ): Promise<SessionMover | undefined> {
    const cloud = await this.ports?.cloud(projectId);
    if (!cloud) return undefined;
    const { service, cipher, deviceId } = cloud;
    const key = `${projectId}/${workspaceId}/${deviceId}`;
    const known = this.mover.find(
      (entry) =>
        entry.key === key &&
        entry.service === service &&
        entry.cipher === cipher,
    );
    if (known) return known.mover;
    const mover = new SessionMover({
      workspaceId,
      deviceId,
      service,
      cipher,
      statePath: this.directory(projectId, "places.json"),
    });
    this.mover = [
      ...this.mover.filter((entry) => !entry.key.startsWith(`${projectId}/`)),
      { key, service, cipher, mover },
    ];
    return mover;
  }

  private directory(projectId: string, name: string): string {
    return path.join(
      this.host.dataPaths(projectId).projectRoot,
      MOVES_DIRECTORY,
      name,
    );
  }

  private readonly opening = new Map<string, Promise<ProjectMoves>>();

  private open(projectId: string): Promise<ProjectMoves> {
    let opening = this.opening.get(projectId);
    if (!opening) {
      opening = (async () => {
        const file = new MoveRecordFile(
          this.directory(projectId, "records.json"),
        );
        const state: ProjectMoves = {
          file,
          // Where things are can be read from the cloud again.
          records: await file.read().catch((error: unknown) => {
            console.error("The records of moved conversations failed.", error);
            return emptyRecords();
          }),
          isStale: false,
          failures: 0,
        };
        this.projects.set(projectId, state);
        this.refreshElsewhere();
        return state;
      })();
      this.opening.set(projectId, opening);
    }
    return opening;
  }

  private refreshElsewhere(): void {
    this.elsewhere.clear();
    if (!this.isOn) return;
    for (const { records } of this.projects.values())
      for (const [id, { sessions, device }] of Object.entries(records.outgoing))
        for (const session of [id, ...sessions])
          this.elsewhere.set(session, device.name || "another device");
  }

  private async save(
    projectId: string,
    state: ProjectMoves,
    arrived?: string[],
  ): Promise<void> {
    this.refreshElsewhere();
    await state.file.write(state.records);
    this.announce(projectId, state, arrived);
  }

  private announce(
    projectId: string,
    state: ProjectMoves,
    arrived?: string[],
  ): void {
    if (this.isStopped) return;
    this.host.changed({
      projectId,
      moves: this.statesOf(state),
      ...(arrived ? { arrived } : {}),
    });
  }

  private statesOf({ records }: ProjectMoves): ProjectSessionMoves {
    const moves: ProjectSessionMoves = {};
    if (!this.isOn) return moves;
    for (const [id, record] of Object.entries(records.outgoing)) {
      const device: MoveDevice = record.device;
      const percent = this.active.get(id)?.percent;
      const state: SessionMoveState =
        record.phase === "away"
          ? {
              phase: "away",
              device,
              ...(this.returning.has(id) ? { isReturning: true as const } : {}),
            }
          : record.phase === "uploading"
            ? {
                phase: "uploading",
                device,
                ...(percent !== undefined ? { percent } : {}),
              }
            : { phase: "waiting", device };
      for (const session of [id, ...record.sessions]) moves[session] = state;
    }
    return moves;
  }
}
