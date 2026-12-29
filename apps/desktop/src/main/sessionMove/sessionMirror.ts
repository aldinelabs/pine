import { rm } from "node:fs/promises";
import { SyncError, type SessionPlace } from "@pine/account-sync";
import type { PineProject } from "../../shared/projects";
import type { SessionMovesChange } from "../../shared/sessionMoves";
import {
  isRunning,
  SessionMoveError,
  type SessionMover,
} from "../../../../../packages/workspace-sync/src/sessionMove";
import type { MoveWorkspace } from "./ports";
import type { MoveRecords } from "./records";
import { forkSession } from "./sessionFork";
import type { SessionFiles } from "./sessionIndex";
import {
  messagesHere,
  messagesPackaged,
  packSession,
  seedPackage,
  unpackSession,
  type PackagePlace,
} from "./sessionPackage";

/** What a change says besides where the conversations are. */
export type MoveNews = Pick<SessionMovesChange, "arrived" | "updated" | "kept">;

/** Well within `RUNNING_LASTS_MS`. */
const RENEW_RUNNING_MS = 5 * 60_000;

/** One look at a project: what it has here, and what the cloud has of it. */
export interface MirrorRound {
  records: MoveRecords;
  workspace: MoveWorkspace;
  mover: SessionMover;
  deviceId: string;
  places: ReadonlyMap<string, SessionPlace | undefined>;
  signal: AbortSignal;
  /** Something more pressing came up; the next round goes on from here. */
  shouldStop(): boolean;
}

/** What keeping the conversations of one project in the cloud needs. */
export interface MirrorParts {
  device: string;
  project(): Promise<PineProject>;
  familyOf(project: PineProject, sessionId: string): string[];
  files(): Promise<SessionFiles>;
  /** Whether another project of this device has the conversation. */
  isInOtherProject(sessionId: string): Promise<boolean>;
  place(workspace: MoveWorkspace): Promise<PackagePlace>;
  directory(name: string): string;
  isBusy(sessionId: string): boolean;
  hasRunningTasks(sessionId: string): boolean;
  isAssistant(sessionId: string): Promise<boolean>;
  /** On its way to another device, or being taken from one. */
  isMoving(sessionId: string): boolean;
  release(sessionId: string): Promise<void>;
  link(parent: string, children: string[]): Promise<void>;
  /** Shows a conversation as the other device's from now on. */
  settle(sessionId: string, place: SessionPlace): Promise<void>;
  save(change?: MoveNews): Promise<void>;
  sessionsChanged(): void;
  syncFiles(): Promise<void>;
  /** Deletes the copy here, as if the person had. */
  deleteCopy(sessionId: string): Promise<void>;
}

/** What each device should do about one conversation. */
type Step = { id: string; at: number; run: () => Promise<void> };

/**
 * Keeps the conversations of a cloud project the same on all devices. The
 * device that has one uploads it whenever it stops; the others keep a copy
 * to read. A copy here gives way to a newer version only where that has all
 * of its messages; otherwise what is only here stays, as a conversation of
 * its own.
 */
export class SessionMirror {
  constructor(private readonly parts: MirrorParts) {}

  /** Keeps what is here and not in the package, as another conversation. */
  async keepExtra(
    target: PackagePlace,
    family: string[],
    directory: string,
  ): Promise<string[]> {
    const theirs = await messagesPackaged(directory);
    const here = await messagesHere(target.dataPaths, family);
    return [...here].some((message) => !theirs.has(message))
      ? this.keep(target, family)
      : [];
  }

  /** Throws only what would fail for every other conversation too. */
  async run(round: MirrorRound): Promise<void> {
    const { records, places } = round;
    const { parts } = this;
    const dismissed = records.dismissed.filter((id) => places.has(id));
    if (dismissed.length !== records.dismissed.length) {
      records.dismissed = dismissed;
      await parts.save();
    }
    const files = await parts.files();
    const project = await parts.project();
    let areFilesSent = false;
    const upload = async (id: string) => {
      // Whoever goes on elsewhere needs the files as the conversation left them.
      if (!areFilesSent) await parts.syncFiles().catch(() => undefined);
      areFilesSent = true;
      round.signal.throwIfAborted();
      await this.upload(round, id);
    };
    const steps: Step[] = [];
    for (const [id, place] of places) {
      if (place?.state !== "here" || this.isLeftAlone(round, id)) continue;
      const step = this.stepFor(round, files, project, id, place, upload);
      if (step) steps.push({ id, at: place.content ?? place.since, run: step });
    }
    for (const id of files.ids) {
      if (
        places.has(id) ||
        this.isLeftAlone(round, id) ||
        this.isChild(project, id) ||
        records.outgoing[id] !== undefined ||
        (await parts.isAssistant(id))
      )
        continue;
      const family = parts.familyOf(project, id);
      if (family.some((session) => parts.isBusy(session))) continue;
      steps.push({
        id,
        at: files.changedAt(family),
        run: () => upload(id),
      });
    }
    // What was used last is what somebody looks for first.
    steps.sort((a, b) => b.at - a.at);
    let failure: unknown;
    for (const { run } of steps) {
      if (round.shouldStop()) break;
      try {
        await run();
      } catch (error) {
        if (round.signal.aborted) break;
        if (error instanceof SyncError) throw error;
        // The next one would not fit either. File sync says so to the person.
        if (error instanceof SessionMoveError && error.reason === "full") break;
        failure = error;
      }
    }
    if (failure) throw failure as Error;
  }

  /** Another device deleted what is only shown here. */
  async removeCopy(records: MoveRecords, sessionId: string): Promise<void> {
    await this.parts.deleteCopy(sessionId);
    delete records.outgoing[sessionId];
    delete records.synced[sessionId];
    await this.parts.save();
  }

  private isChild(project: PineProject, id: string): boolean {
    return (
      project.sessionParents?.[id] !== undefined &&
      !project.sessionParentProjects?.[id]
    );
  }

  private isLeftAlone({ records }: MirrorRound, id: string): boolean {
    return (
      this.parts.isMoving(id) ||
      records.incoming[id] !== undefined ||
      records.removed.includes(id)
    );
  }

  private stepFor(
    round: MirrorRound,
    files: SessionFiles,
    project: PineProject,
    id: string,
    place: SessionPlace & { state: "here" },
    upload: (id: string) => Promise<void>,
  ): (() => Promise<void>) | undefined {
    const { parts } = this;
    const { records, deviceId, mover } = round;
    const isMine = place.deviceId === deviceId;
    const family = parts.familyOf(project, id);
    const isBusy = family.some((session) => parts.isBusy(session));
    const synced = records.synced[id];
    const isCurrent =
      synced !== undefined &&
      synced.content === place.content &&
      synced.signature === files.signature(family);
    if (!files.has(id)) {
      if (place.content === undefined) return undefined;
      if (!isMine && records.dismissed.includes(id)) return undefined;
      return async () => {
        if (!(await parts.isInOtherProject(id))) await this.download(round, id);
        // It was put into another project, which is where it is now.
        else if (isMine) await mover.remove(id);
      };
    }
    if (!isMine)
      return place.content === undefined || isCurrent || isBusy
        ? undefined
        : async () => void (await this.download(round, id));
    if (isBusy)
      return isRunning(place, Date.now() + RENEW_RUNNING_MS * 2)
        ? undefined
        : async () => void (await mover.setRunning(id, true));
    if (place.content !== undefined && synced?.content !== place.content)
      return async () => {
        if ((await this.download(round, id)) === "is-newer-here")
          await upload(id);
      };
    const hasTasks = family.some((session) => parts.hasRunningTasks(session));
    return isCurrent &&
      place.running === undefined &&
      hasTasks === (place.tasks ?? false)
      ? undefined
      : () => upload(id);
  }

  private async upload(round: MirrorRound, id: string): Promise<void> {
    const { parts } = this;
    const { records, workspace, mover, signal } = round;
    const family = parts.familyOf(await parts.project(), id);
    if (family.some((session) => parts.isBusy(session))) return;
    const directory = parts.directory(`sync-${id}`);
    try {
      // Taken before reading, so a write in between counts as a change.
      const signature = (await parts.files()).signature(family);
      await rm(directory, { recursive: true, force: true });
      await packSession(await parts.place(workspace), family, directory);
      const { content } = await mover.publish(id, directory, {
        signal,
        hasTasks: family.some((session) => parts.hasRunningTasks(session)),
      });
      records.synced[id] = { content, signature, workspaceId: workspace.id };
      await parts.save();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  /**
   * Brings the version of the cloud here. What only this device has is kept
   * as another conversation first. For a conversation of this device it may
   * also turn out that the cloud is the one that lacks something.
   */
  async download(
    round: Omit<MirrorRound, "places" | "shouldStop">,
    id: string,
  ): Promise<"done" | "is-newer-here" | "is-gone"> {
    const { parts } = this;
    const { records, workspace, mover, deviceId, signal } = round;
    const directory = parts.directory(`view-${id}`);
    const target = await parts.place(workspace);
    const files = await parts.files();
    const family = parts.familyOf(await parts.project(), id);
    const synced = records.synced[id];
    const isHere = files.has(id);
    try {
      if (isHere) await seedPackage(target, family, directory);
      let version;
      let theirs: Set<string>;
      try {
        version = await mover.read(id, directory, { signal });
        if (!version) return "is-gone";
        theirs = await messagesPackaged(directory);
      } catch (error) {
        // What is here is all there is then, if it is this device's.
        if (
          isHere &&
          round.records.outgoing[id] === undefined &&
          error instanceof SessionMoveError &&
          error.reason === "damaged"
        )
          return "is-newer-here";
        throw error;
      }
      const isOwn =
        version.place.state === "here" && version.place.deviceId === deviceId;
      let kept: string[] = [];
      if (isHere && synced?.signature !== files.signature(family)) {
        const here = await messagesHere(target.dataPaths, family);
        const isMissingHere = [...theirs].some((message) => !here.has(message));
        if (isOwn && !isMissingHere) return "is-newer-here";
        if ([...here].some((message) => !theirs.has(message)))
          kept = await this.keep(target, family);
      }
      if (family.some((session) => parts.isBusy(session))) return "is-gone";
      signal.throwIfAborted();
      // Locked before it is there, so nobody goes on with it meanwhile.
      if (!isOwn) await parts.settle(id, version.place);
      for (const session of family)
        if (files.has(session)) await parts.release(session);
      const ids = await unpackSession(target, directory, version.content, {
        replaces: true,
      });
      if (ids.length > 1) await parts.link(id, ids.slice(1));
      const outgoing = records.outgoing[id];
      if (outgoing)
        outgoing.sessions = [...new Set([...outgoing.sessions, ...ids])];
      records.synced[id] = {
        content: version.content,
        signature: (await parts.files()).signature(
          parts.familyOf(await parts.project(), id),
        ),
        workspaceId: workspace.id,
      };
      await parts.save({
        updated: ids,
        ...(kept.length > 0
          ? {
              kept: { sessionId: kept[0], device: parts.device },
            }
          : {}),
      });
      parts.sessionsChanged();
      return "done";
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  private async keep(
    { dataPaths }: PackagePlace,
    family: string[],
  ): Promise<string[]> {
    const kept = await forkSession(dataPaths, family, this.parts.device);
    if (kept.length > 1) await this.parts.link(kept[0], kept.slice(1));
    return kept;
  }
}
