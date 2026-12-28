import { expect, it } from "vitest";
import { generateIdentity } from "../identity";
import { matchCode } from "../matchCode";

it("is six digits that depend on both keys", async () => {
  const keys = await Promise.all([1, 2, 3].map(() => generateIdentity()));
  const [host, device, other] = keys.map((key) => key.publicKey);
  const code = await matchCode(host!, device!);
  expect(code).toMatch(/^\d{6}$/);
  expect(await matchCode(host!, device!)).toBe(code);
  const others = await Promise.all([
    matchCode(other!, device!),
    matchCode(host!, other!),
    matchCode(device!, host!),
  ]);
  // A chance match of one pair is one in a million; of all three, none.
  expect(others.every((value) => value === code)).toBe(false);
});
