// @vitest-environment node
import { createPublicKey, verify } from "node:crypto";
import { generateIdentity } from "@pine/rc-protocol";
import { expect, it } from "vitest";
import { proveDevice } from "../octavoDeviceProof";

/** As Octavo checks it: nothing here is Pine's own code. */
it("proves the device as Octavo's contract has it", async () => {
  const identity = await generateIdentity();
  const proof = await proveDevice(identity, "user-1", 1_767_000_000_000);
  expect(Object.keys(proof).sort()).toEqual(["id", "signature", "time"]);
  expect(proof.time).toBe(1_767_000_000_000);

  const point = Buffer.from(proof.id, "base64url");
  expect(point).toHaveLength(65);
  expect(point[0]).toBe(4);
  expect(proof.id + proof.signature).toMatch(/^[\w-]+$/);
  const signature = Buffer.from(proof.signature, "base64url");
  expect(signature).toHaveLength(64);

  const key = createPublicKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    },
  });
  const isSigned = (sub: string) =>
    verify(
      "sha256",
      Buffer.from(`octavo-device/1\n${sub}\n${proof.id}\n${proof.time}`),
      { key, dsaEncoding: "ieee-p1363" },
      signature,
    );
  expect(isSigned("user-1")).toBe(true);
  expect(isSigned("user-2")).toBe(false);
});
