import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import type { ShrinkRequest, ShrunkImage } from "./image-codec-worker.mts";

/** An old conversation is shrunk all at once, so several pictures run together. */
const MAX_WORKERS = Math.max(1, Math.min(4, availableParallelism() - 1));
/** Idle threads hold on to the memory of the largest picture they saw. */
const IDLE_MS = 30_000;

interface Job {
  request: ShrinkRequest;
  resolve: (result: ShrunkImage | undefined) => void;
}

function workerUrl(): URL {
  // Beside this code once built; tests run the source.
  const extension = import.meta.url.endsWith(".ts") ? "mts" : "mjs";
  return new URL(`./image-codec-worker.${extension}`, String(import.meta.url));
}

/** Shrinks pictures on worker threads that stop when there is nothing to do. */
export class ImageCodec {
  private readonly queue: Job[] = [];
  private readonly idle: Worker[] = [];
  private running = 0;
  /** Threads on their way out. */
  private readonly ending = new Set<Worker>();
  private idleTimer: NodeJS.Timeout | undefined;

  constructor(
    private readonly createWorker: () => Worker = () => new Worker(workerUrl()),
    private readonly maxWorkers = MAX_WORKERS,
  ) {}

  /** The smaller copy; undefined when there is none or shrinking failed. */
  shrink(request: ShrinkRequest): Promise<ShrunkImage | undefined> {
    return new Promise((resolve) => {
      this.queue.push({ request, resolve });
      this.next();
    });
  }

  private next(): void {
    clearTimeout(this.idleTimer);
    while (this.queue.length > 0) {
      let worker = this.idle.pop();
      if (!worker) {
        // A thread that starts while another shuts down has crashed Node on
        // macOS, so the next one waits for the exit.
        if (this.running >= this.maxWorkers || this.ending.size > 0) return;
        try {
          worker = this.start();
        } catch (error) {
          console.warn("[pine] images are sent as they are", error);
          for (const job of this.queue.splice(0)) job.resolve(undefined);
          return;
        }
      }
      this.run(worker, this.queue.shift()!);
    }
    if (this.idle.length > 0) {
      this.idleTimer = setTimeout(() => {
        for (const worker of this.idle.splice(0)) {
          this.ending.add(worker);
          void worker.terminate();
        }
      }, IDLE_MS);
      this.idleTimer.unref();
    }
  }

  private start(): Worker {
    const worker = this.createWorker();
    this.running += 1;
    worker.once("exit", () => {
      this.running -= 1;
      this.ending.delete(worker);
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      this.next();
    });
    // Reported by the job it happens in; without a listener it would be thrown.
    worker.on("error", () => this.ending.add(worker));
    return worker;
  }

  private run(worker: Worker, job: Job): void {
    const settle = (result: ShrunkImage | undefined) => {
      worker.off("message", onMessage);
      worker.off("error", onFailure);
      worker.off("exit", onFailure);
      job.resolve(result);
    };
    const onMessage = (message: { result?: ShrunkImage }) => {
      // Node can post messages of its own on this channel.
      if (!("result" in message)) return;
      settle(message.result);
      worker.unref();
      this.idle.push(worker);
      this.next();
    };
    const onFailure = () => settle(undefined);
    worker.on("message", onMessage);
    worker.once("error", onFailure);
    worker.once("exit", onFailure);
    worker.ref();
    worker.postMessage(job.request);
  }
}
