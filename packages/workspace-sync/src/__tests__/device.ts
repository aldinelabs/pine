import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createWorkspaceSync, type EngineHooks } from "../engine";
import type { WorkspaceSyncOptions, WorkspaceSyncStatus } from "../types";
import { createCipher, type MemoryService } from "./doubles";

const made: string[] = [];

export async function makeTemporary(): Promise<string> {
  const directory = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "pine-workspace-sync-")),
  );
  made.push(directory);
  return directory;
}

export async function removeTemporary(): Promise<void> {
  for (const directory of made.splice(0))
    await rm(directory, { recursive: true, force: true });
}

export const DAY = 86_400_000;

/** One computer with a folder `f` that takes part in the workspace. */
export class Device {
  readonly folder: string;
  readonly state: string;
  engine: ReturnType<typeof createWorkspaceSync>;
  statuses: WorkspaceSyncStatus[] = [];
  hooks: EngineHooks = {};

  constructor(
    readonly root: string,
    readonly name: string,
    readonly service: MemoryService,
    private readonly extra: Partial<WorkspaceSyncOptions> = {},
    hooks: EngineHooks = {},
    readonly interfere?: (
      call: string,
      moment: "before" | "after",
    ) => Promise<void>,
  ) {
    this.folder = path.join(root, name, "folder");
    this.state = path.join(root, name, "state");
    this.hooks = hooks;
    this.engine = this.open();
  }

  static async make(
    name: string,
    service: MemoryService,
    extra: Partial<WorkspaceSyncOptions> = {},
    hooks: EngineHooks = {},
    interfere?: (call: string, moment: "before" | "after") => Promise<void>,
  ): Promise<Device> {
    const root = await makeTemporary();
    await mkdir(path.join(root, name, "folder"), { recursive: true });
    return new Device(root, name, service, extra, hooks, interfere);
  }

  open(extra: Partial<WorkspaceSyncOptions> = {}) {
    return createWorkspaceSync(
      {
        workspaceId: "w",
        folders: [{ id: "f", path: this.folder }],
        statePath: this.state,
        deviceId: `id-${this.name}`,
        deviceName: this.name,
        service: this.service.forDevice(this.interfere),
        cipher: createCipher(),
        onStatus: (status) => this.statuses.push(status),
        ...this.extra,
        ...extra,
      },
      this.hooks,
    );
  }

  async reopen(extra: Partial<WorkspaceSyncOptions> = {}): Promise<void> {
    await this.engine.close();
    this.engine = this.open(extra);
  }

  async sync(): Promise<WorkspaceSyncStatus> {
    await this.engine.sync();
    return this.engine.status();
  }

  at(file: string): string {
    return path.join(this.folder, file);
  }

  async write(file: string, content: string | Uint8Array): Promise<void> {
    await mkdir(path.dirname(this.at(file)), { recursive: true });
    await writeFile(this.at(file), content);
  }

  async read(file: string): Promise<string> {
    return readFile(this.at(file), "utf8");
  }

  async remove(file: string): Promise<void> {
    await rm(this.at(file), { recursive: true });
  }

  async makeExecutable(file: string): Promise<void> {
    await chmod(this.at(file), 0o755);
  }

  /** Every file in the folder with its content. */
  async tree(): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    const visit = async (directory: string, prefix: string) => {
      for (const name of (await readdir(directory)).sort()) {
        const absolute = path.join(directory, name);
        const stats = await lstat(absolute);
        if (stats.isDirectory()) await visit(absolute, `${prefix}${name}/`);
        else if (stats.isFile())
          result[`${prefix}${name}`.normalize("NFC")] = await readFile(
            absolute,
            "utf8",
          );
      }
    };
    await visit(this.folder, "");
    return result;
  }
}
