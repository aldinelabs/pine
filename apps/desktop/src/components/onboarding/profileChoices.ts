import type { PineUserProfile } from "@/shared/userProfile";

const FIELDS = [
  "nickname",
  "pronouns",
  "customPronouns",
  "communicationStyle",
  "technicalBackground",
  "workStyle",
] as const satisfies readonly (keyof PineUserProfile)[];

/** The part of the user profile that the setup asks for. */
export type ProfileChoices = Pick<PineUserProfile, (typeof FIELDS)[number]>;

export function profileChoicesOf(profile: PineUserProfile): ProfileChoices {
  const {
    nickname,
    pronouns,
    customPronouns,
    communicationStyle,
    technicalBackground,
    workStyle,
  } = profile;
  return {
    nickname,
    pronouns,
    customPronouns,
    communicationStyle,
    technicalBackground,
    workStyle,
  };
}

export function hasSameChoices(a: ProfileChoices, b: ProfileChoices): boolean {
  return FIELDS.every((field) => a[field] === b[field]);
}
