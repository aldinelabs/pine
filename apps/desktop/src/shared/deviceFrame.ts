import { z } from "zod";
import { PROJECT_COLOR_THEMES } from "./projects";

/**
 * How a window of Pine shows one conversation of another device. That
 * device's own Pine runs in a frame, without sidebar, title bar and tabs, and
 * these messages are all that passes between the two. None of them runs
 * anything on either side or hands over the content of a file; what the page
 * needs from its device, it asks that device.
 *
 * The two may be of different versions: add fields as optional, and ignore
 * messages of an unknown type.
 */
const FRAME_ROUTE = "/conversation";

/** The page of a device's Pine that shows only a conversation. */
export function deviceFrameAddress(origin: string): string {
  return `${origin}/#${FRAME_ROUTE}`;
}

export const DEVICE_FRAME_ROUTE = FRAME_ROUTE;

const Id = z.string().min(1).max(200);

/** How the window around the frame looks, so that the frame looks the same. */
const settingsSchema = z.object({
  colorScheme: z.enum(["light", "dark"]),
  /** A palette this Pine does not have leaves its own. */
  colorTheme: z.enum(PROJECT_COLOR_THEMES).optional().catch(undefined),
  locale: z.string().max(20),
  /** In percent of the default. */
  fontSize: z.number(),
  /** The tab of the frame is the one in front. */
  isShown: z.boolean(),
  /** The window has the focus, outside the frame. */
  isFocused: z.boolean(),
  /** What the person calls the device the frame belongs to. */
  device: z.object({
    name: z.string().max(200),
    kind: z.enum(["desktop", "server", "cloud", "web"]),
  }),
});
export type DeviceFrameSettings = z.infer<typeof settingsSchema>;

const targetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("session"), projectId: Id, sessionId: Id }),
  z.object({
    kind: z.literal("draft"),
    /** A draft sent ahead, which the page takes from its device. */
    opening: Id.optional(),
    projectId: Id.optional(),
  }),
]);
export type DeviceFrameTarget = z.infer<typeof targetSchema>;

const hostMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("settings"), settings: settingsSchema }),
  z.object({ type: z.literal("show"), target: targetSchema }),
]);
export type DeviceHostMessage = z.infer<typeof hostMessageSchema>;

const rectSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().min(0),
  height: z.number().min(0),
});
export type DeviceFrameRect = z.infer<typeof rectSchema>;

const stateSchema = z.object({
  title: z.string().max(500).optional(),
  status: z.enum(["approval", "answer", "running", "idle"]),
  isDraftEmpty: z.boolean(),
  /** Set once the conversation has begun. */
  sessionId: Id.optional(),
  projectId: Id,
});
export type DeviceFrameState = z.infer<typeof stateSchema>;

const shortcutSchema = z.object({
  key: z.string().max(20),
  code: z.string().max(30),
  metaKey: z.boolean(),
  ctrlKey: z.boolean(),
  altKey: z.boolean(),
  shiftKey: z.boolean(),
});
export type DeviceFrameShortcut = z.infer<typeof shortcutSchema>;

const frameMessageSchema = z.discriminatedUnion("type", [
  /** Sent on every load; the answer is the settings and what to show. */
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("state"), state: stateSchema }),
  /** The person does something here, which keeps Pine Cloud awake. */
  z.object({ type: z.literal("active") }),
  z.object({
    type: z.literal("open-environments"),
    /** Where the button is, in the frame's own pixels. */
    anchor: rectSchema,
    /** The conversation is in YOLO, which is never asked anything. */
    neverAsks: z.boolean(),
  }),
  z.object({ type: z.literal("shortcut"), shortcut: shortcutSchema }),
  z.object({
    type: z.literal("open-link"),
    url: z.url({ protocol: /^https?$/ }).max(8_000),
  }),
]);
export type DeviceFrameMessage = z.infer<typeof frameMessageSchema>;

const ENVELOPE = "pine-device-frame";

export function toFrameEnvelope(
  message: DeviceHostMessage | DeviceFrameMessage,
): unknown {
  return { source: ENVELOPE, message };
}

function parseEnvelope<T>(schema: z.ZodType<T>, data: unknown): T | undefined {
  const envelope = data as { source?: unknown; message?: unknown } | null;
  if (typeof envelope !== "object" || envelope?.source !== ENVELOPE)
    return undefined;
  return schema.safeParse(envelope.message).data;
}

export const parseHostMessage = (data: unknown) =>
  parseEnvelope(hostMessageSchema, data);
export const parseFrameMessage = (data: unknown) =>
  parseEnvelope(frameMessageSchema, data);

const WINDOW_KEYS = new Set([",", "k", "p", "s", "/", "u", "b"]);

/**
 * Whether a key belongs to the window rather than to the conversation in it:
 * the tabs, the sidebar and the dialogs opened from there.
 */
export function isWindowShortcut(event: DeviceFrameShortcut): boolean {
  if (!event.metaKey && !event.ctrlKey) return false;
  const key = event.key.toLowerCase();
  if (event.altKey)
    return !event.shiftKey && (key === "arrowleft" || key === "arrowright");
  if (event.shiftKey) return key === "t";
  return (
    WINDOW_KEYS.has(key) ||
    /^[1-9]$/.test(key) ||
    event.code === "BracketLeft" ||
    event.code === "BracketRight"
  );
}
