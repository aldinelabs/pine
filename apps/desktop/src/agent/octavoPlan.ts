import {
  createOctavoFetch,
  OctavoClient,
  type OctavoPlan as OctavoPlanName,
  type OctavoPlanLimits,
  type OctavoPlanUsage,
} from "@pine/tessera-client";
import type { PineRunQueue } from "../shared/agent";
import { OCTAVO_ACCOUNT_PROVIDER_ID, octavoPlanLink } from "../shared/octavo";
import { pineIdentityHeaders } from "./clientIdentity";
import type { OctavoAccountAccess } from "./octavoAccount";
import type { UsableModels } from "./sessionTools";
import { WaitingLine } from "./waitingLine";

/** For an Octavo that does not state them. A plan unknown here has none. */
const LIMITS: Partial<Record<OctavoPlanName, OctavoPlanLimits>> = {
  free: { parallelRequests: 3, subSessions: 1 },
  plus: { parallelRequests: 8, subSessions: 3 },
  pro: { parallelRequests: 20, subSessions: 8 },
};
const FRESH_FOR_MS = 10_000;
/** How often a full line checks whether the plan has grown meanwhile. */
const RECHECK_MS = 60_000;

/** The signed-in account's plan: what is left of it and how much runs at once. */
export class OctavoPlan {
  usage: OctavoPlanUsage | undefined;
  private readonly lines: Record<PineRunQueue, WaitingLine> = {
    requests: new WaitingLine(() => this.limits?.parallelRequests),
    "sub-sessions": new WaitingLine(() => this.limits?.subSessions),
  };
  private readonly client: OctavoClient;
  private check:
    { at: number; done: Promise<OctavoPlanUsage | undefined> } | undefined;

  constructor(
    access: OctavoAccountAccess,
    /** Told when a conversation begins and ends to wait in a line. */
    private readonly onWaiting: (
      sessionId: string,
      waitingFor: PineRunQueue | null,
    ) => void = () => undefined,
  ) {
    const request = createOctavoFetch({
      ...access,
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          headers: {
            ...pineIdentityHeaders(),
            ...Object.fromEntries(new Headers(init?.headers)),
          },
        }),
    });
    this.client = new OctavoClient(access.octavoUrl, request);
  }

  get limits(): OctavoPlanLimits | undefined {
    return this.usage && (this.usage.limits ?? LIMITS[this.usage.plan]);
  }

  /** Reads the plan again, unless that happened moments ago. */
  refresh(): Promise<OctavoPlanUsage | undefined> {
    if (!this.check || Date.now() - this.check.at >= FRESH_FOR_MS)
      this.check = {
        at: Date.now(),
        done: this.client.usage().then(
          (usage) => {
            this.usage = usage;
            for (const line of Object.values(this.lines)) line.advance();
            return usage;
          },
          // Without it nothing is limited here; Octavo's own limits stand.
          () => undefined,
        ),
      };
    return this.check.done;
  }

  /** Waits for a place; resolves with the way to give it back. */
  async enter(
    waitingFor: PineRunQueue,
    sessionId: string | undefined,
    signal?: AbortSignal,
  ): Promise<() => void> {
    const line = this.lines[waitingFor];
    if (!line.isFull) return line.enter(signal);
    void this.refresh();
    const recheck = setInterval(() => void this.refresh(), RECHECK_MS);
    try {
      return await this.whileWaiting(waitingFor, sessionId, () =>
        line.enter(signal),
      );
    } finally {
      clearInterval(recheck);
    }
  }

  /** Shows the conversation as waiting until `wait` is over. */
  async whileWaiting<T>(
    waitingFor: PineRunQueue,
    sessionId: string | undefined,
    wait: () => Promise<T>,
  ): Promise<T> {
    if (sessionId) this.onWaiting(sessionId, waitingFor);
    try {
      return await wait();
    } finally {
      if (sessionId) this.onWaiting(sessionId, null);
    }
  }
}

/** Free and Plus spare the allowance; a plan newer than Pine is a large one. */
const sparesUsage = (plan: OctavoPlanName) =>
  plan === "free" || plan === "plus";

type ModelReference = Pick<
  UsableModels["models"][number],
  "providerId" | "modelId"
>;

/**
 * The model of a sub-session for which nobody chose one: Octavo's default
 * model on the smaller plans, else the one of the conversation starting it.
 */
export function subSessionModel(
  plan: OctavoPlanName,
  { current, models }: UsableModels,
): ModelReference | undefined {
  return sparesUsage(plan)
    ? // In Octavo's order, which puts the default model first.
      models.find(({ providerId }) => providerId === OCTAVO_ACCOUNT_PROVIDER_ID)
    : current;
}

export const SUBSCRIPTION_STRATEGY_MESSAGE = "pine.subscription-strategy";
export const SUBSCRIPTION_STRATEGY_ENDED_MESSAGE =
  "pine.subscription-strategy-ended";
/** Told once when a conversation leaves the account's models. */
export const SUBSCRIPTION_STRATEGY_ENDED =
  "The Pine subscription strategy above has ended. The user switched this conversation to a model outside their Octavo plan, so what it says no longer applies: the plan and its allowance, the limits on requests and sub-sessions, the model of sub-sessions and the advice about larger plans. Go on with the task as it stands, and plan the work without them. If the user returns to a model of their Octavo account, Pine writes a new strategy with the figures of that moment.";
/** The share of the allowance from which on little is left. */
const LITTLE_LEFT_PERCENT = 20;

const SIZE: Record<"free" | "plus" | "pro", string> = {
  free: "This is the smallest plan, meant for trying Octavo and for occasional tasks.",
  plus: "This plan is meant for regular work every week.",
  pro: "This is the largest plan, meant for daily work, long tasks and several things at once, and its allowance is rarely what holds a task back.",
};

/**
 * What the agent is told once, as a conversation begins to use the account's
 * models: the plan and what is left of it. How to plan the work with that is
 * left to the agent. The text is never changed afterwards, which keeps the
 * cached prefix.
 */
export function subscriptionStrategy(
  usage: OctavoPlanUsage,
  options: {
    limits?: OctavoPlanLimits;
    /** The name of the default model for sub-sessions. */
    subSessionModel?: string;
    /** Whether a link into Pine's settings can be opened where replies are read. */
    linksWork: boolean;
  },
): string {
  const plan = usage.plan === "other" ? "pro" : usage.plan;
  const { limits } = options;
  const [window] = usage.windows;
  const left = 100 - window.usedPercent;
  const period = window.id === "week" ? "weekly " : "";
  const resets = window.resetsAt
    ? `, and it resets at ${window.resetsAt.slice(0, 16).replace("T", " ")} UTC`
    : "";
  const hasCredits = (usage.credits ?? 0) > 0;
  const facts = [
    `${usage.plan === "other" ? "The user has a paid Octavo plan." : `The user is on Octavo ${PLAN_NAMES[plan]}.`} When Pine wrote this, ${left}% of the ${period}allowance was left${resets}. Settings › Octavo shows the current figure.${usage.plan === "other" ? "" : ` ${SIZE[plan]}`}`,
    `Replies, sub-sessions, web searches, images and videos on Octavo all draw on this allowance. ${
      hasCredits
        ? "The user also has Usage Credits, bought separately, which pay for work once the allowance is used up."
        : `Once it is used up, work on Octavo stops until the reset, or until the user gets Usage Credits${plan === "pro" ? "" : " or a larger plan"}.`
    }`,
    ...(limits
      ? [
          `Pine runs up to ${limits.parallelRequests} requests to Octavo and ${count(limits.subSessions, "sub-session")} at the same time. Any more wait in line and continue on their own, so a wait is not a failure and needs no retry.`,
        ]
      : []),
  ];
  const work = [
    "You decide how to go about each task: how deep to go, what to check, and whether and when to split it into sub-sessions. The plan is one thing to weigh in that, beside what the task deserves and what the user asked for. A good result is worth its usage, and the allowance also has to last the user's other conversations until the reset.",
    `Sub-sessions can save time and keep details out of this conversation, and each one uses the allowance as well. ${
      sparesUsage(usage.plan) && options.subSessionModel
        ? `They run on ${options.subSessionModel} unless the user names another model.`
        : "They run on this conversation's model unless the user names another one."
    }`,
    ...(left === 0 && hasCredits
      ? [
          "The allowance is used up, so the user's Usage Credits pay for this work.",
        ]
      : left <= LITTLE_LEFT_PERCENT
        ? [
            "Little of the allowance is left, so a large task may stop before it is finished. Consider what would still be useful to the user then, and whether they should know beforehand.",
          ]
        : []),
  ];
  return [
    "Pine subscription strategy. It holds while this conversation runs on a model of the user's Octavo account. Pine writes it once, and says so when it ends.",
    section("Plan", facts),
    section("Your judgment", work),
    ...(plan === "pro" ? [] : [section("Larger plans", offer(plan, options))]),
  ].join("\n\n");
}

const PLAN_NAMES = { free: "Free", plus: "Plus", pro: "Pro" } as const;

function offer(
  plan: "free" | "plus",
  { linksWork }: { linksWork: boolean },
): string[] {
  const larger =
    plan === "free" ? (["plus", "pro"] as const) : (["pro"] as const);
  const names = larger.map((id) => `Octavo ${PLAN_NAMES[id]}`).join(" or ");
  return [
    `Mention ${names} only when the plan clearly holds this task back: the allowance ran out or will not cover it, or it would gain much from more work in parallel. The user chose their plan, so say it in one sentence after the useful part of the reply, at most once in the conversation, and otherwise leave plans out.`,
    "Describe a larger plan as more usage each week and more work at the same time. Leave prices, amounts and numbers of messages to Pine's settings, which show the current terms.",
    linksWork
      ? `Write the plan's name in that sentence as this exact Markdown link, which opens Pine's settings at the plan: ${larger.map((id) => `[Octavo ${PLAN_NAMES[id]}](${octavoPlanLink(id)})`).join(" or ")}.`
      : "The user finds the plans in Pine on their computer, under Settings › Octavo.",
  ];
}

const section = (title: string, points: string[]) =>
  `## ${title}\n\n${points.map((point) => `- ${point}`).join("\n")}`;

const count = (number: number, thing: string) =>
  `${number} ${thing}${number === 1 ? "" : "s"}`;
