import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { afterAll, expect, it } from "vitest";
import { Device, makeTemporary, removeTemporary } from "./device";
import { MemoryService } from "./doubles";

afterAll(removeTemporary);

/** Keeps the stored chunks out of the measured memory. */
class DiskChunks extends Map<string, Uint8Array> {
  constructor(private readonly directory: string) {
    super();
  }
  override has(id: string) {
    return existsSync(path.join(this.directory, id));
  }
  override get(id: string) {
    return this.has(id)
      ? readFileSync(path.join(this.directory, id))
      : undefined;
  }
  override set(id: string, data: Uint8Array) {
    writeFileSync(path.join(this.directory, id), data);
    return this;
  }
}

const COUNT = Number(process.env.SYNC_MEASURE ?? 0);

it.runIf(COUNT > 0)(
  "measures a workspace with many files",
  async () => {
    const service = new MemoryService();
    Object.assign(service, { chunks: new DiskChunks(await makeTemporary()) });
    const a = await Device.make("A", service);
    const b = await Device.make("B", service);
    let bytes = 0;
    for (let index = 0; index < COUNT; index++) {
      const directory = a.at(`d${index % 100}/e${index % 7}`);
      if (index < 700) mkdirSync(directory, { recursive: true });
      const content = randomBytes(500 + ((index * 7919) % 15_000));
      bytes += content.length;
      writeFileSync(path.join(directory, `file-${index}.txt`), content);
    }
    const lines = [`${COUNT} files, ${Math.round(bytes / 1e6)} MB`];
    const measure = async (name: string, device: Device) => {
      globalThis.gc?.();
      const before = process.memoryUsage().rss;
      let most = before;
      let mostHeap = 0;
      const timer = setInterval(() => {
        const { rss, heapUsed } = process.memoryUsage();
        most = Math.max(most, rss);
        mostHeap = Math.max(mostHeap, heapUsed);
      }, 20);
      const loop = monitorEventLoopDelay({ resolution: 5 });
      loop.enable();
      const start = performance.now();
      const status = await device.sync();
      const time = performance.now() - start;
      loop.disable();
      clearInterval(timer);
      expect(status.phase).toBe("idle");
      lines.push(
        `${name}: ${Math.round(time)} ms, +${Math.round((most - before) / 1e6)} MB rss, ${Math.round(mostHeap / 1e6)} MB heap, longest pause ${Math.round(loop.max / 1e6)} ms`,
      );
    };
    await measure("first upload", a);
    await measure("again, just written", a);
    await measure("again, unchanged", a);
    writeFileSync(a.at("d1/e1/file-1.txt"), "changed");
    await measure("one changed file", a);
    await measure("first download", b);
    await measure("again on the other device", b);
    console.log(lines.join("\n"));
  },
  600_000,
);
