/** `read_media` facts the agent and the transcript share. */

export const READ_MEDIA_TOOL_NAME = "read_media";

/**
 * Starts the line of a `read_media` result that tells the agent which file to
 * send with the next request. It is not meant for the user.
 */
export const NATIVE_MEDIA_MARKER_PREFIX = "pine-native-media ";

export type NativeMediaKind = "audio" | "video";

const AUDIO_MIME_TYPES: Record<string, string> = {
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

const VIDEO_MIME_TYPES: Record<string, string> = {
  m4v: "video/mp4",
  mov: "video/quicktime",
  mp4: "video/mp4",
  webm: "video/webm",
};

export function nativeMediaKind(
  filePath: string,
): { kind: NativeMediaKind; mimeType: string } | undefined {
  const extension = /\.([^./\\]+)$/u.exec(filePath)?.[1].toLowerCase() ?? "";
  const audio = AUDIO_MIME_TYPES[extension];
  if (audio) return { kind: "audio", mimeType: audio };
  const video = VIDEO_MIME_TYPES[extension];
  if (video) return { kind: "video", mimeType: video };
  return undefined;
}
