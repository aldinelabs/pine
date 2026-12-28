import { framedFields } from "./encoding";

/**
 * The six digits both screens show before two devices of an account connect
 * for the first time. Each side works them out from the key it really talks
 * to, so they differ when someone put a key of their own in between.
 */
export async function matchCode(
  hostKey: Uint8Array,
  clientKey: Uint8Array,
): Promise<string> {
  const hex = (key: Uint8Array) =>
    Array.from(key, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    framedFields("pine-rc/1/match", [hex(hostKey), hex(clientKey)]),
  );
  const number = new DataView(digest).getBigUint64(0) % 1_000_000n;
  return number.toString().padStart(6, "0");
}
