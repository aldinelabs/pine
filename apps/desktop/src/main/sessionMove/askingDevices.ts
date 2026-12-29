import { readFile } from "node:fs/promises";
import { z } from "zod";
import { writePrivateFile } from "../webCredentials";

const MOST_DEVICES = 50;
/** `lastSeenAt` is not written on each of a page's many requests. */
const SEEN_STEP_MS = 60 * 60_000;

const Devices = z.array(
  z.object({
    id: z.string().min(1).max(200),
    name: z.string().max(100),
    firstSeenAt: z.number(),
    lastSeenAt: z.number(),
  }),
);
export type AskingDevice = z.infer<typeof Devices>[number];

/** The device a request says it comes from; undefined without a usable one. */
export function askingDevice(headers: {
  id: string | string[] | undefined;
  name: string | string[] | undefined;
}): { id: string; name: string } | undefined {
  const { id } = headers;
  if (typeof id !== "string" || !/^[\w-]{1,200}$/.test(id)) return undefined;
  let name = "";
  try {
    if (typeof headers.name === "string")
      name = decodeURIComponent(headers.name)
        .replace(/\p{Cc}/gu, " ")
        .trim()
        .slice(0, 100);
  } catch {
    // Without a name it is still that device.
  }
  return { id, name };
}

/**
 * The account's devices that used this machine. It has no list of them of
 * its own, so it only knows those that asked for something.
 */
export class AskingDevices {
  private devices: AskingDevice[] = [];
  private writing: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<void> {
    try {
      this.devices = Devices.parse(
        JSON.parse(await readFile(this.filePath, "utf8")),
      );
    } catch {
      // Each device says who it is with its next request.
      this.devices = [];
    }
  }

  list(): readonly AskingDevice[] {
    return this.devices;
  }

  saw({ id, name }: { id: string; name: string }, now = Date.now()): void {
    const known = this.devices.find((device) => device.id === id);
    if (
      known &&
      (!name || known.name === name) &&
      now - known.lastSeenAt < SEEN_STEP_MS
    )
      return;
    this.devices = [
      {
        id,
        name: name || (known?.name ?? ""),
        firstSeenAt: known?.firstSeenAt ?? now,
        lastSeenAt: now,
      },
      ...this.devices.filter((device) => device.id !== id),
    ].slice(0, MOST_DEVICES);
    const write = () =>
      writePrivateFile(this.filePath, JSON.stringify(this.devices));
    this.writing = this.writing.then(write).catch(() => undefined);
  }

  settled(): Promise<void> {
    return this.writing;
  }
}
