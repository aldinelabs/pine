import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, describe, expect, it } from "vitest";
import { Device, removeTemporary } from "./device";
import { MemoryService } from "./doubles";

afterEach(removeTemporary);

class Crash extends Error {}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const NAMES = ["a.txt", "b.txt", "数据.txt", "é.md", "x"];
const FOLDERS = ["", "docs/", "docs/deep/", "x/", "空 格/"];

/**
 * Every line and every binary file carries a token of its own. A token may
 * only disappear when a person removed or replaced it while seeing it.
 */
class World {
  readonly alive = new Set<string>();
  private count = 0;

  constructor(readonly random: () => number) {}

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.random() * items.length)]!;
  }

  token(): string {
    const token = `<t${this.count++}>`;
    this.alive.add(token);
    return token;
  }

  forget(content: string): void {
    for (const token of content.match(/<t\d+>/g) ?? [])
      this.alive.delete(token);
  }

  /**
   * Something a person does in the folder of one device. Reading and writing
   * happen in one go, or the person would overwrite what they never saw.
   */
  async act(device: Device): Promise<void> {
    const files = Object.keys(await device.tree());
    const roll = this.random();
    const existing = files.length > 0 ? this.pick(files) : undefined;
    try {
      if (!existing || roll < 0.3) {
        const file = this.pick(FOLDERS) + this.pick(NAMES);
        const absolute = device.at(file);
        mkdirSync(path.dirname(absolute), { recursive: true });
        const lines = Array.from(
          { length: 1 + Math.floor(this.random() * 8) },
          () => `line ${this.token()}`,
        );
        const content =
          (this.random() < 0.2 ? "\0binary" : "") + lines.join("\n") + "\n";
        try {
          writeFileSync(absolute, content, { flag: "wx" });
        } catch (error) {
          this.forget(content);
          throw error;
        }
      } else if (roll < 0.7) {
        const before = readFileSync(device.at(existing), "utf8");
        const lines = before.split("\n");
        const at = Math.floor(this.random() * lines.length);
        const removed = this.random() < 0.4 ? lines.splice(at, 1) : [];
        lines.splice(at, 0, `line ${this.token()}`);
        // Editors either write in place or replace the file.
        if (this.random() < 0.5)
          writeFileSync(device.at(existing), lines.join("\n"));
        else {
          const beside = path.join(device.root, "editor");
          writeFileSync(beside, lines.join("\n"));
          renameSync(beside, device.at(existing));
        }
        this.forget(removed.join("\n"));
      } else if (roll < 0.85) {
        const content = readFileSync(device.at(existing), "utf8");
        rmSync(device.at(existing));
        this.forget(content);
      } else {
        const target = this.pick(FOLDERS) + `moved-${this.count++}.txt`;
        mkdirSync(path.dirname(device.at(target)), { recursive: true });
        renameSync(device.at(existing), device.at(target));
      }
    } catch (error) {
      // A name is taken by a file or a folder; the person does something else.
      if (!(error as NodeJS.ErrnoException).code) throw error;
    }
  }
}

async function runWorld(seed: number, steps: number, isMeddling: boolean) {
  const random = createRandom(seed);
  const world = new World(random);
  const service = new MemoryService();
  const devices: Device[] = [];
  let isCalm = false;
  let isActing = false;

  for (const name of ["Mac", "Büro PC", "Cloud"]) {
    const state = { crashed: false };
    const device: Device = await Device.make(
      name,
      service,
      {},
      {
        checkpoint: async (point) => {
          if (state.crashed) throw new Crash();
          if (isCalm) return;
          if (random() < 0.01) {
            state.crashed = true;
            throw new Crash();
          }
          // The person keeps working while files are exchanged. After the
          // last look at a file nothing can be promised, so not there.
          if (
            isMeddling &&
            !isActing &&
            point !== "installed" &&
            random() < 0.05
          ) {
            isActing = true;
            await world.act(device).finally(() => (isActing = false));
          }
        },
      },
      async () => {
        if (state.crashed) throw new Crash();
        if (!isCalm && random() < 0.04) throw new SyncError("offline");
      },
    );
    Object.assign(device, { state_: state });
    devices.push(device);
  }

  const sync = async (device: Device) => {
    const { state_: state } = device as unknown as {
      state_: { crashed: boolean };
    };
    try {
      await device.engine.sync();
    } catch (error) {
      if (!(error instanceof Crash)) throw error;
    }
    if (state.crashed) {
      await device.engine.close();
      state.crashed = false;
      device.engine = device.open();
    }
    if (device.engine.status().message === "confirm-deletions")
      await device.engine.confirmDeletions(random() < 0.5);
  };

  for (let step = 0; step < steps; step++) {
    const device = world.pick(devices);
    const roll = random();
    if (roll < 0.65) await world.act(device);
    else if (roll < 0.9) await sync(device);
    else await Promise.all(devices.map(sync));
    if (random() < 0.03) service.prunedUntil = service.head;
  }

  isCalm = true;
  let trees: Array<Record<string, string>> = [];
  let rounds = 0;
  for (; rounds < 12; rounds++) {
    const head = service.head;
    for (const device of devices) await sync(device);
    trees = await Promise.all(devices.map((device) => device.tree()));
    if (
      service.head === head &&
      trees.every((tree) => JSON.stringify(tree) === JSON.stringify(trees[0]))
    )
      break;
  }
  const statuses = devices.map((device) => device.engine.status().phase);
  for (const device of devices) await device.engine.close();
  const everything = Object.values(trees[0]!).join("\n");
  const lost = [...world.alive].filter((token) => !everything.includes(token));
  return { trees, lost, statuses, rounds, service };
}

const SEEDS = Number(process.env.SYNC_SEEDS ?? 12);
const FIRST = Number(process.env.SYNC_FIRST_SEED ?? 1);

describe("several devices that change files at random", () => {
  it.each(Array.from({ length: SEEDS }, (_, index) => FIRST + index))(
    "ends the same everywhere without losing anything (seed %i)",
    async (seed) => {
      const { trees, lost, statuses } = await runWorld(
        seed,
        120,
        seed % 2 === 0,
      );
      expect(lost).toEqual([]);
      expect(trees[1]).toEqual(trees[0]);
      expect(trees[2]).toEqual(trees[0]);
      expect(statuses).toEqual(["idle", "idle", "idle"]);
      expect(
        Object.keys(trees[0]!).filter((name) => name.includes(".pine-sync")),
      ).toEqual([]);
    },
    60_000,
  );
});
