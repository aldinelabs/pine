import { describe, expect, it } from "vitest";
import {
  accountKeyId,
  createAccountCipher,
  generateAccountKey,
  successorWorkspaceId,
  SEAL_OVERHEAD_BYTES,
  SealError,
} from "..";
import { fromBase64Url, utf8 } from "../encoding";

const KEY = Uint8Array.from({ length: 32 }, (_, index) => index);
const HELLO_ID = "tIORdXbpMVVFad3myIzWKdVBP4AGd-fzFfPxJ0KvOj8";
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("fixed vectors", () => {
  // Computed apart from this code, with Python's hmac and Node's AES-GCM.
  it("derives the same ids and keys forever", async () => {
    const cipher = await createAccountCipher(KEY);
    expect(cipher.keyId).toBe("NZ2i6tExcPy0Biuqoc9WeA");
    expect(await accountKeyId(KEY)).toBe(cipher.keyId);
    expect(await cipher.chunkId("w1", utf8("hello"))).toBe(HELLO_ID);
    expect(await cipher.fileKey("w1", "f1/caf\u00e9.txt")).toBe(
      "05GPZafsxccq7MJPOZka8R6yKEuEm3fYgAFp9XMqxns",
    );
  });

  it("opens what was sealed before", async () => {
    const cipher = await createAccountCipher(KEY);
    const setting = await cipher.unseal(
      "setting/theme",
      "AQABAgMEBQYHCAkKC_0c3GtSCQPSak7NunRM2H8ra82PKEU",
    );
    expect(text(setting)).toBe('"dark"');
    const chunk = await cipher.unsealChunk(
      "w1",
      HELLO_ID,
      fromBase64Url("AQABAgMEBQYHCAkKC7hiwpAzNG2GppWkpeyIOQdmgz3kWA"),
    );
    expect(text(chunk)).toBe("hello");
  });
});

it("gives every device the same successor of a workspace", async () => {
  const id = await successorWorkspaceId("key-2", "old");
  expect(id).toBe("c1475dde-9628-89ab-8644-88a218aafbe2");
  expect(await successorWorkspaceId("key-3", "old")).not.toBe(id);
  expect(await successorWorkspaceId("key-2", "older")).not.toBe(id);
});

describe("AccountCipher", () => {
  it("refuses content moved to another place", async () => {
    const cipher = await createAccountCipher(KEY);
    const sealed = await cipher.seal("workspace/a/file/k", utf8("x"));
    expect(text(await cipher.unseal("workspace/a/file/k", sealed))).toBe("x");
    for (const purpose of [
      "workspace/b/file/k",
      "workspace/a/file/other",
      "workspace/a/info",
      "setting/k",
    ] as const)
      await expect(cipher.unseal(purpose, sealed)).rejects.toThrow(SealError);
  });

  it("refuses content that was changed anywhere", async () => {
    const cipher = await createAccountCipher(KEY);
    const id = await cipher.chunkId("w", utf8("data"));
    const sealed = await cipher.sealChunk("w", id, utf8("data"));
    expect(sealed.length).toBe(4 + SEAL_OVERHEAD_BYTES);
    for (let index = 0; index < sealed.length; index++) {
      const changed = sealed.slice();
      changed[index]! ^= 1;
      await expect(cipher.unsealChunk("w", id, changed)).rejects.toThrow(
        SealError,
      );
    }
    await expect(
      cipher.unsealChunk("w", id, sealed.subarray(0, 10)),
    ).rejects.toThrow(SealError);
    await expect(cipher.unseal("setting/a", "not base64!")).rejects.toThrow(
      SealError,
    );
  });

  it("ties chunks to their workspace, id and content", async () => {
    const cipher = await createAccountCipher(KEY);
    const id = await cipher.chunkId("w", utf8("data"));
    const other = await cipher.chunkId("w", utf8("other"));
    const sealed = await cipher.sealChunk("w", id, utf8("data"));
    expect(await cipher.chunkId("w2", utf8("data"))).not.toBe(id);
    await expect(cipher.unsealChunk("w2", id, sealed)).rejects.toThrow(
      SealError,
    );
    await expect(cipher.unsealChunk("w", other, sealed)).rejects.toThrow(
      SealError,
    );
    const mislabelled = await cipher.sealChunk("w", other, utf8("data"));
    await expect(cipher.unsealChunk("w", other, mislabelled)).rejects.toThrow(
      SealError,
    );
  });

  it("does not open what another key sealed", async () => {
    const [one, two] = await Promise.all([
      createAccountCipher(generateAccountKey()),
      createAccountCipher(generateAccountKey()),
    ]);
    const sealed = await one.seal("setting/a", utf8("x"));
    await expect(two.unseal("setting/a", sealed)).rejects.toThrow(SealError);
    expect(await one.fileKey("w", "a")).not.toBe(await two.fileKey("w", "a"));
  });

  it("gives a path one key however it is composed", async () => {
    const cipher = await createAccountCipher(KEY);
    expect(await cipher.fileKey("w", "f/e\u0301")).toBe(
      await cipher.fileKey("w", "f/\u00e9"),
    );
  });

  it("refuses keys of the wrong length", async () => {
    await expect(createAccountCipher(new Uint8Array(16))).rejects.toThrow();
  });
});
