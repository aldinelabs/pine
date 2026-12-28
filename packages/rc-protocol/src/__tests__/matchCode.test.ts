import { expect, it } from "vitest";
import { randomBytes, toBase64Url } from "../encoding";
import { generateIdentity } from "../identity";
import {
  commitTo,
  isCommittedTo,
  matchCode,
  readNonce,
  type MatchParts,
} from "../matchCode";

it("is six digits that depend on every part", async () => {
  const [host, client, other] = await Promise.all(
    [1, 2, 3].map(async () => (await generateIdentity()).publicKey),
  );
  const parts: MatchParts = {
    session: "one",
    hostKey: host!,
    clientKey: client!,
    hostNonce: randomBytes(32),
    clientNonce: randomBytes(32),
  };
  const code = await matchCode(parts);
  expect(code).toMatch(/^\d{6}$/);
  expect(await matchCode({ ...parts })).toBe(code);
  const changes: Array<Partial<MatchParts>> = [
    { session: "two" },
    { hostKey: other },
    { clientKey: other },
    { hostNonce: randomBytes(32) },
    { clientNonce: randomBytes(32) },
  ];
  for (const change of changes) {
    // A chance match is one in a million; twice in a row, none.
    const again = await Promise.all([
      matchCode({ ...parts, ...change }),
      matchCode({ ...parts, ...change, session: "three" }),
    ]);
    expect(again.every((value) => value === code)).toBe(false);
  }
});

it("binds a nonce to its session", async () => {
  const nonce = randomBytes(32);
  const commitment = await commitTo("one", nonce);
  expect(await isCommittedTo(commitment, "one", nonce)).toBe(true);
  expect(await isCommittedTo(commitment, "two", nonce)).toBe(false);
  expect(await isCommittedTo(commitment, "one", randomBytes(32))).toBe(false);
});

it("reads only nonces of the right length", () => {
  const nonce = randomBytes(32);
  expect(readNonce(toBase64Url(nonce))).toEqual(nonce);
  for (const value of [undefined, 1, "", "AA", "*"])
    expect(readNonce(value)).toBeUndefined();
});
