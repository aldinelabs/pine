import {
  sign,
  toBase64Url,
  toDeviceId,
  type Identity,
} from "@pine/rc-protocol";
import type { OctavoDeviceProof } from "@pine/tessera-client";

/**
 * Proves to Octavo that this device holds the key that Aldine Account knows it
 * by, for one account and moment. Octavo's contract fixes the signed text.
 */
export async function proveDevice(
  identity: Identity,
  sub: string,
  time = Date.now(),
): Promise<OctavoDeviceProof> {
  const id = toDeviceId(identity.publicKey);
  const text = new TextEncoder().encode(
    ["octavo-device/1", sub, id, time].join("\n"),
  );
  return { id, time, signature: toBase64Url(await sign(identity, text)) };
}
