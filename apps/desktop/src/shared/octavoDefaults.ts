import { OCTAVO_ACCOUNT_PROVIDER_ID } from "./octavo";

/** Marks a saved pick of a model of Octavo's. */
export interface OctavoPick {
  /**
   * Whether the model was Octavo's default for the work when it was picked.
   * Such a pick moves along when Octavo changes the default.
   */
  followsOctavo?: boolean;
}

/** Whether a saved pick stands for Octavo's default instead of one model. */
export function followsOctavo(
  pick: (OctavoPick & { providerId?: string }) | undefined,
): boolean {
  return (
    pick?.providerId === OCTAVO_ACCOUNT_PROVIDER_ID &&
    pick.followsOctavo === true
  );
}
