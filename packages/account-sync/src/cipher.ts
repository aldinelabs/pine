import { fromBase64Url, randomBytes, toBase64Url, utf8 } from "./encoding";
import {
  deriveBytes,
  deriveMacKey,
  deriveSealKey,
  KEY_BYTES,
  mac,
  SealError,
  sealBytes,
  sealContext,
  unsealBytes,
} from "./primitives";
import type { AccountCipher } from "./types";

const KEY_ID_BYTES = 16;

export function generateAccountKey(): Uint8Array {
  return randomBytes(KEY_BYTES);
}

/**
 * The id follows from the key, so nobody can pass off another key under an id
 * a device already knows. It says nothing about the key.
 */
export async function accountKeyId(key: Uint8Array): Promise<string> {
  assertKey(key);
  return toBase64Url(await deriveBytes(key, "key-id", [], KEY_ID_BYTES));
}

/**
 * The workspace that takes the place of `workspaceId` under the key `keyId`.
 * Every device gets the same id, so all of them fill the same one. It is a
 * UUID, version 8.
 */
export async function successorWorkspaceId(
  keyId: string,
  workspaceId: string,
): Promise<string> {
  const context = sealContext("successor", [keyId, workspaceId]);
  const digest = await crypto.subtle.digest("SHA-256", context);
  const id = new Uint8Array(digest).slice(0, 16);
  const view = new DataView(id.buffer);
  view.setUint8(6, (view.getUint8(6) & 0x0f) | 0x80);
  view.setUint8(8, (view.getUint8(8) & 0x3f) | 0x80);
  const hex = [...id]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export async function createAccountCipher(
  accountKey: Uint8Array,
): Promise<AccountCipher> {
  assertKey(accountKey);
  const key = accountKey.slice();
  const [keyId, contentKey] = await Promise.all([
    accountKeyId(key),
    deriveSealKey(key, "content"),
  ]);
  const chunkKeys = remembered((id) => deriveSealKey(key, "chunk", [id]));
  const chunkIdKeys = remembered((id) => deriveMacKey(key, "chunk-id", [id]));
  const fileKeys = remembered((id) => deriveMacKey(key, "file-key", [id]));

  async function chunkId(
    workspaceId: string,
    content: Uint8Array,
  ): Promise<string> {
    return toBase64Url(await mac(await chunkIdKeys(workspaceId), content));
  }

  return {
    keyId,
    async seal(purpose, content) {
      const context = sealContext("content", [keyId, purpose]);
      return toBase64Url(await sealBytes(contentKey, context, content));
    },
    async unseal(purpose, sealed) {
      let bytes: Uint8Array;
      try {
        bytes = fromBase64Url(sealed);
      } catch {
        throw new SealError();
      }
      const context = sealContext("content", [keyId, purpose]);
      return unsealBytes(contentKey, context, bytes);
    },
    chunkId,
    async sealChunk(workspaceId, id, content) {
      const context = sealContext("chunk", [keyId, workspaceId, id]);
      return sealBytes(await chunkKeys(workspaceId), context, content);
    },
    async unsealChunk(workspaceId, id, sealed) {
      const context = sealContext("chunk", [keyId, workspaceId, id]);
      const content = await unsealBytes(
        await chunkKeys(workspaceId),
        context,
        sealed,
      );
      if ((await chunkId(workspaceId, content)) !== id) throw new SealError();
      return content;
    },
    async fileKey(workspaceId, path) {
      const name = utf8(path.normalize("NFC"));
      return toBase64Url(await mac(await fileKeys(workspaceId), name));
    },
  };
}

function assertKey(key: Uint8Array): void {
  if (key.length !== KEY_BYTES) throw new Error("Invalid account key.");
}

function remembered(
  derive: (workspaceId: string) => Promise<CryptoKey>,
): (workspaceId: string) => Promise<CryptoKey> {
  const keys = new Map<string, Promise<CryptoKey>>();
  return (workspaceId) => {
    let key = keys.get(workspaceId);
    if (!key) {
      key = derive(workspaceId);
      keys.set(workspaceId, key);
    }
    return key;
  };
}
