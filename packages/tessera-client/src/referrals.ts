import { isoTime, isRecord, text } from "./json";

/**
 * Inviting friends. It has nothing to do with the invitation code that a
 * sign-up can ask for: nobody needs a friend to sign up.
 */

/** Proves that a device holds its private key; see Octavo's contract. */
export interface OctavoDeviceProof {
  /** The public key: 65 raw bytes, base64url. */
  id: string;
  /** Milliseconds. */
  time: number;
  signature: string;
}

/** The plan for some days that somebody who was invited can use once. */
export type OctavoTrial =
  /** It begins with the first message, until `startBy`. */
  | { state: "available"; plan: string; days: number; startBy: string }
  /** Octavo has to confirm it first, and says no more than that. */
  | { state: "review" }
  | {
      /** A subscription ends it too, and then `endsAt` can lie ahead. */
      state: "active" | "ended";
      plan: string;
      startedAt: string;
      endsAt: string;
    };

/** The rules in words, in one language; null for one that is not shown. */
export type OctavoReferralNotes = Record<(typeof NOTES)[number], string | null>;

/** The rules for inviting friends, as Octavo's content has them. */
export interface OctavoReferralRules {
  /** False once new invitations were stopped; what was begun goes on. */
  open: boolean;
  /** The page with all of them, where Octavo names one. */
  rulesUrl?: string;
  notes: OctavoReferralNotes;
}

export interface OctavoReferralReward {
  /** `used`, `paid`, or a step newer than this client. */
  for: string;
  credits: number;
  /** `granted`, `pending`, `review`, `none`, or a newer one. */
  state: string;
  /** When it was given, or is due. */
  at?: string;
  expiresAt?: string;
  /** Why there is none. */
  reason?: string;
}

/** Somebody who was invited: a number, and nothing of who they are. */
export interface OctavoReferralFriend {
  number: number;
  /** One that this client may not know. */
  state: string;
  joinedAt?: string;
  rewards: OctavoReferralReward[];
}

/** Whom the account invited, and what it got for it. */
export interface OctavoReferrals {
  open: boolean;
  /** The account may make a link, or has one that works. */
  canInvite: boolean;
  /** Null until it was made. */
  link: { url: string; works: boolean } | null;
  /** How many more friends bring the first reward. Missing when unreadable. */
  places?: {
    total: number;
    left: number;
    /** When all of them come back; null when they never do. */
    resetsAt: string | null;
  };
  /** The first reward is not given for now. */
  isPaused: boolean;
  credits: { given: number; pending: number };
  friends: OctavoReferralFriend[];
}

const NOTES = [
  "friend",
  "used",
  "paid",
  "credits",
  "review",
  "limit",
  "pause",
] as const;

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

/** Undefined for none, and for a state newer than this client. */
export function parseTrial(value: unknown): OctavoTrial | undefined {
  if (!isRecord(value)) return undefined;
  const { state, days } = value;
  if (state === "review") return { state };
  const plan = text(value.plan);
  if (!plan) return undefined;
  if (state === "available") {
    const startBy = isoTime(value.startBy);
    return startBy && isCount(days) && days > 0
      ? { state, plan, days, startBy }
      : undefined;
  }
  const startedAt = isoTime(value.startedAt);
  const endsAt = isoTime(value.endsAt);
  return (state === "active" || state === "ended") && startedAt && endsAt
    ? { state, plan, startedAt, endsAt }
    : undefined;
}

export function parseReferralRules(
  value: unknown,
): OctavoReferralRules | undefined {
  if (!isRecord(value)) return undefined;
  const notes = isRecord(value.notes) ? value.notes : {};
  const rulesUrl = text(value.rulesUrl);
  return {
    open: value.open !== false,
    ...(rulesUrl && URL.parse(rulesUrl)?.protocol === "https:"
      ? { rulesUrl }
      : {}),
    notes: Object.fromEntries(
      NOTES.map((name) => [name, text(notes[name]) ?? null]),
    ) as OctavoReferralNotes,
  };
}

/** Undefined when it cannot be told who was invited or whether one may invite. */
export function parseReferrals(
  body: unknown,
  isLink: (url: unknown) => url is string,
): OctavoReferrals | undefined {
  if (
    !isRecord(body) ||
    typeof body.canInvite !== "boolean" ||
    !Array.isArray(body.friends)
  )
    return undefined;
  const { link, places } = body;
  const credits = isRecord(body.credits) ? body.credits : {};
  return {
    open: body.open !== false,
    canInvite: body.canInvite,
    link:
      isRecord(link) && isLink(link.url)
        ? { url: link.url, works: link.works !== false }
        : null,
    ...(isRecord(places) && isCount(places.total) && isCount(places.left)
      ? {
          places: {
            total: places.total,
            left: places.left,
            resetsAt: isoTime(places.resetsAt) ?? null,
          },
        }
      : {}),
    isPaused: isRecord(body.paused),
    credits: {
      given: isCount(credits.given) ? credits.given : 0,
      pending: isCount(credits.pending) ? credits.pending : 0,
    },
    friends: body.friends.flatMap(parseFriend),
  };
}

function parseFriend(value: unknown): OctavoReferralFriend[] {
  if (!isRecord(value) || !isCount(value.number)) return [];
  const joinedAt = isoTime(value.joinedAt);
  return [
    {
      number: value.number,
      state: text(value.state) ?? "",
      ...(joinedAt ? { joinedAt } : {}),
      rewards: Array.isArray(value.rewards)
        ? value.rewards.flatMap(parseReward)
        : [],
    },
  ];
}

function parseReward(value: unknown): OctavoReferralReward[] {
  if (!isRecord(value) || !isCount(value.credits)) return [];
  const at = isoTime(value.at);
  const expiresAt = isoTime(value.expiresAt);
  const reason = text(value.reason);
  return [
    {
      for: text(value.for) ?? "",
      credits: value.credits,
      state: text(value.state) ?? "",
      ...(at ? { at } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      ...(reason ? { reason } : {}),
    },
  ];
}
