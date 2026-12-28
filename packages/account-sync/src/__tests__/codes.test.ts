import { describe, expect, it } from "vitest";
import {
  createRecoveryCode,
  passkeyRequestOptions,
  readPasskeyPrf,
  readRecoveryCode,
} from "..";
import { createUnlockCode, unlockCodeSecret } from "../codes";
import { toBase64Url } from "../encoding";
import { createLock, openLock } from "../locks";

const FIXED = "0123-4567-89AB-CDEF-GHJK-MNPQ-R";

describe("recovery code", () => {
  it("has seven groups of four and is new each time", async () => {
    const code = await createRecoveryCode();
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(await createRecoveryCode()).not.toBe(code);
  });

  it("does not mind how it is written", async () => {
    const code = await createRecoveryCode();
    const symbols = await readRecoveryCode(code);
    const sloppy = code
      .toLowerCase()
      .replace(/-/g, " \u2013 ")
      .replace(/0/g, "o")
      .replace(/1/g, "l");
    expect(await readRecoveryCode(` ${sloppy}\n`)).toBe(symbols);
  });

  it("tells a slip from a code that is too short", async () => {
    const code = (await createRecoveryCode()).replace(/-/g, "");
    await expect(readRecoveryCode(code.slice(1))).rejects.toMatchObject({
      problem: "incomplete",
    });
    await expect(readRecoveryCode(`U${code.slice(1)}`)).rejects.toMatchObject({
      problem: "mistyped",
    });
  });

  it("notices nearly every single wrong symbol and swap", async () => {
    const code = (await createRecoveryCode()).replace(/-/g, "");
    let missed = 0;
    for (let index = 0; index < code.length; index++) {
      const wrong = code[index] === "7" ? "8" : "7";
      const typed = code.slice(0, index) + wrong + code.slice(index + 1);
      if (await readRecoveryCode(typed).catch(() => undefined)) missed++;
    }
    // One slip in 32,768 goes unnoticed here, and then opens no lock.
    expect(missed).toBeLessThanOrEqual(1);
  });
});

describe("unlock code", () => {
  it("depends on the code and the public key", async () => {
    const code = createUnlockCode();
    const secret = toBase64Url((await unlockCodeSecret(code, "p"))!);
    expect(toBase64Url((await unlockCodeSecret(code, "q"))!)).not.toBe(secret);
    expect(await unlockCodeSecret(code.slice(1), "p")).toBeUndefined();
  });
});

describe("fixed vectors", () => {
  // Computed apart from this code, with Python's hashlib and Node's AES-GCM.
  it("accepts the check of a known code", async () => {
    expect(await readRecoveryCode(`${FIXED}BZ3`)).toBe(FIXED.replace(/-/g, ""));
  });

  it("derives the same unlock secret", async () => {
    expect(toBase64Url((await unlockCodeSecret("01234-56789", "pub"))!)).toBe(
      "8Sy0RgAfmDaTS3B0LHk05B4hPDbHaQZXv5DAr2ab89w",
    );
  });

  it("opens locks made before", async () => {
    const keyId = "NZ2i6tExcPy0Biuqoc9WeA";
    const lock = (kind: "recovery" | "passkey", sealed: string) => ({
      id: "l1",
      kind,
      name: "",
      createdAt: 0,
      data: toBase64Url(
        new TextEncoder().encode(
          JSON.stringify({
            body: JSON.stringify({ v: 1, sealed, credentialId: "Yw" }),
            tag: "",
          }),
        ),
      ),
    });
    const recovery = await openLock(
      keyId,
      lock(
        "recovery",
        "AQABAgMEBQYHCAkKC64UgKbJGnEHFcFiywIj3pSa4cEvtfN2SGc8Sbvztw2kN0qdTbCneA6no2xnbWjfzg",
      ),
      {
        kind: "recovery",
        code: FIXED.replace(/-/g, ""),
      },
    );
    expect([...recovery.key]).toEqual([...Array(32).keys()]);
    const passkey = await openLock(
      keyId,
      lock(
        "passkey",
        "AQABAgMEBQYHCAkKC1_cjpYeqIiSEWP_WjiDl3BF7Fugb3vBTja6ncStvQk_FUFoxHcnRkwEFJ9EeLtRxA",
      ),
      {
        kind: "passkey",
        credentialId: "Yw",
        secret: new Uint8Array(32).fill(5),
      },
    );
    expect([...passkey.key]).toEqual([...Array(32).keys()]);
  });
});

describe("passkey", () => {
  it("asks for the account's passkeys with verification", async () => {
    const key = Uint8Array.from({ length: 32 }, (_, index) => index);
    const lock = await createLock(
      { keyId: "k", key },
      {
        name: "Phone",
        createdAt: 1,
        secret: { kind: "passkey", credentialId: "Y3JlZA", secret: key },
      },
    );
    const options = passkeyRequestOptions({
      rpId: "account.example",
      locks: [lock, { ...lock, kind: "device" }],
    });
    expect(options.userVerification).toBe("required");
    expect(options.allowCredentials).toHaveLength(1);
    expect(options.extensions?.prf?.eval?.first).toEqual(
      new TextEncoder().encode("pine-sync/1/passkey"),
    );
  });

  it("tells whether there is a secret", () => {
    const first = new Uint8Array(32).fill(4).buffer;
    expect(readPasskeyPrf({ prf: { results: { first } } })).toEqual({
      kind: "ready",
      secret: new Uint8Array(32).fill(4),
    });
    expect(readPasskeyPrf({ prf: { enabled: true } }).kind).toBe("ask-again");
    expect(readPasskeyPrf({ prf: { enabled: false } }).kind).toBe(
      "unavailable",
    );
    expect(readPasskeyPrf({}).kind).toBe("unavailable");
    expect(
      readPasskeyPrf({ prf: { results: { first: new ArrayBuffer(8) } } }).kind,
    ).toBe("unavailable");
  });
});
