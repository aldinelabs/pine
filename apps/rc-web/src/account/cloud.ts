import { ACCOUNT_ORIGIN } from "../accountDevices";
import { readRecord, writeRecord } from "../store";
import { accessToken, accountState } from "./session";

/**
 * Whether the account has Pine's cloud features. Aldine Account decides and
 * refuses the devices without them; this only keeps the page from showing
 * what it would refuse.
 */
export async function hadCloud(): Promise<boolean> {
  const { state } = await accountState();
  return (
    state !== "signed-out" && (await readRecord<boolean>("cloud")) === true
  );
}

function ask(token: string): Promise<Response> {
  return fetch(`${ACCOUNT_ORIGIN}/api/features`, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

/** Asks the account. Without an answer, what it said last counts. */
export async function hasCloud(): Promise<boolean> {
  if ((await accountState()).state !== "signed-in") return hadCloud();
  try {
    const token = await accessToken();
    let response = await ask(token);
    if (response.status === 401) response = await ask(await accessToken(token));
    if (!response.ok) return await hadCloud();
    const answer = (await response.json()) as {
      flags?: { cloud?: unknown };
    } | null;
    const isOn = answer?.flags?.cloud === true;
    // Signing out meanwhile has cleared everything, and it stays cleared.
    if ((await accountState()).state !== "signed-in") return await hadCloud();
    await writeRecord("cloud", isOn);
    return isOn;
  } catch {
    return hadCloud();
  }
}
