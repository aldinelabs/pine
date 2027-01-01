import {
  createOctavoFetch,
  OctavoClient,
  type OctavoPlanLimits,
  type OctavoPlanUsage,
} from "@pine/tessera-client";
import type { PineRunQueue } from "../shared/agent";
import { OCTAVO_ACCOUNT_PROVIDER_ID, octavoPlanLink } from "../shared/octavo";
import {
  isFreeOctavoPlan,
  largerOctavoPlans,
  type OctavoPlanFacts,
} from "../shared/octavoContent";
import { pineIdentityHeaders } from "./clientIdentity";
import type { OctavoAccountAccess } from "./octavoAccount";
import type { UsableModels } from "./sessionTools";
import { WaitingLine } from "./waitingLine";

/** For an Octavo that does not state them. A plan unknown here has none. */
const LIMITS = new Map<string, OctavoPlanLimits>([
  ["free", { parallelRequests: 3, subSessions: 1 }],
  ["plus", { parallelRequests: 8, subSessions: 3 }],
  ["pro", { parallelRequests: 20, subSessions: 8 }],
  ["max", { parallelRequests: 40, subSessions: 16 }],
]);
const FRESH_FOR_MS = 10_000;
/**
 * How old the usage may be that a conversation is told. Pine's windows read it
 * every five minutes, so one missed answer does not matter.
 */
const TELLABLE_FOR_MS = 11 * 60_000;
/** How often a full line checks whether the plan has grown meanwhile. */
const RECHECK_MS = 60_000;

/** The signed-in account's plan: what is left of it and how much runs at once. */
export class OctavoPlan {
  usage: OctavoPlanUsage | undefined;
  private usageAt = 0;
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
    return this.usage && (this.usage.limits ?? LIMITS.get(this.usage.plan));
  }

  /**
   * The usage as last read, for a run that is about to begin and does not wait
   * for the network. Undefined when it says too little about this moment.
   */
  get recentUsage(): OctavoPlanUsage | undefined {
    const { usage } = this;
    const now = Date.now();
    if (!usage || now - this.usageAt >= TELLABLE_FOR_MS) return undefined;
    const hasReset = usage.windows.some(
      ({ resetsAt }) => resetsAt && Date.parse(resetsAt) <= now,
    );
    return hasReset ? undefined : usage;
  }

  /** Takes over what Pine's windows just read, which spares a request. */
  learn(usage: OctavoPlanUsage): void {
    this.keep(usage);
    this.check = { at: Date.now(), done: Promise.resolve(usage) };
  }

  private keep(usage: OctavoPlanUsage): void {
    this.usage = usage;
    this.usageAt = Date.now();
    for (const line of Object.values(this.lines)) line.advance();
  }

  /** Reads the plan again, unless that happened moments ago. */
  refresh(): Promise<OctavoPlanUsage | undefined> {
    if (!this.check || Date.now() - this.check.at >= FRESH_FOR_MS)
      this.check = {
        at: Date.now(),
        done: this.client.usage().then(
          (usage) => {
            this.keep(usage);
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

/**
 * Whether a sub-session for which nobody chose a model runs on Octavo's default
 * one, to spare the allowance. Octavo says so. For one that does not, the plans
 * below Pro do, and a plan that is not listed is taken for a large one.
 */
const usesDefaultModel = (
  facts: OctavoPlanFacts,
  { plan, limits }: Pick<OctavoPlanUsage, "plan" | "limits">,
) =>
  limits?.subSessionModel
    ? limits.subSessionModel === "default"
    : isFreeOctavoPlan(facts, plan) ||
      largerOctavoPlans(facts, plan).some(({ id }) => id === "pro");

type ModelReference = Pick<
  UsableModels["models"][number],
  "providerId" | "modelId"
>;

/**
 * The model of a sub-session for which nobody chose one: Octavo's default
 * model or the one of the conversation starting it. A conversation on a test
 * model does not draw on the plan, so it keeps its own.
 */
export function subSessionModel(
  facts: OctavoPlanFacts,
  usage: Pick<OctavoPlanUsage, "plan" | "limits">,
  { current, models }: UsableModels,
): ModelReference | undefined {
  const fromAccount = models.filter(
    ({ providerId }) => providerId === OCTAVO_ACCOUNT_PROVIDER_ID,
  );
  const isOnTestModel =
    current?.providerId === OCTAVO_ACCOUNT_PROVIDER_ID &&
    fromAccount.some(
      ({ modelId, isTest }) => isTest && modelId === current.modelId,
    );
  return usesDefaultModel(facts, usage) && !isOnTestModel
    ? // In Octavo's order, which puts the default model first.
      fromAccount.find(({ isTest }) => !isTest)
    : current;
}

export const SUBSCRIPTION_STRATEGY_MESSAGE = "pine.subscription-strategy";
export const SUBSCRIPTION_STRATEGY_ENDED_MESSAGE =
  "pine.subscription-strategy-ended";
/** Told once when a conversation leaves the account's models. */
export const SUBSCRIPTION_STRATEGY_ENDED =
  "The Pine subscription strategy above has ended. The user switched this conversation to a model outside their Octavo plan, so what it says no longer applies: the plan and its allowance, the limits on requests and sub-sessions, the model of sub-sessions and the advice about larger plans. Go on with the task as it stands, and plan the work without them. If the user returns to a model of their Octavo account, Pine writes a new strategy with the figures of that moment.";

const SIZE = {
  smallest:
    "This is the smallest plan, meant for trying Octavo and for occasional tasks.",
  between: "This plan is meant for regular work every week.",
  largest:
    "This is the largest plan, meant for daily work, long tasks and several things at once, and its allowance is rarely what holds a task back.",
};

/**
 * What the agent is told once, as a conversation begins to use the account's
 * models: the plan and what is left of it. How to plan the work with that is
 * left to the agent. The text is never changed afterwards, which keeps the
 * cached prefix.
 */
export function subscriptionStrategy(
  usage: OctavoPlanUsage,
  facts: OctavoPlanFacts,
  options: {
    limits?: OctavoPlanLimits;
    /** The name of the default model for sub-sessions. */
    subSessionModel?: string;
    /** Whether a link into Pine's settings can be opened where replies are read. */
    linksWork: boolean;
  },
): string {
  const plan = facts.plans.find(({ id }) => id === usage.plan);
  const larger = largerOctavoPlans(facts, usage.plan);
  const size =
    larger.length === 0
      ? SIZE.largest
      : plan && !plan.paid
        ? SIZE.smallest
        : SIZE.between;
  const { limits } = options;
  const [window] = usage.windows;
  const left = 100 - window.usedPercent;
  const period = window.id === "week" ? "weekly " : "";
  const resets = window.resetsAt
    ? `, and it resets at ${window.resetsAt.slice(0, 16).replace("T", " ")} UTC`
    : "";
  const hasCredits = (usage.credits ?? 0) > 0;
  const situation = [
    `${plan ? `The user is on Octavo ${plan.name}.` : "The user has a paid Octavo plan."} When Pine wrote this, ${left}% of the ${period}allowance was left${resets}. Settings › Octavo shows the current figure.${plan ? ` ${size}` : ""}`,
    `Replies, sub-sessions, web searches, images and videos on Octavo all draw on this allowance. ${
      hasCredits
        ? "The user also has Usage Credits, bought separately, which pay for work once the allowance is used up."
        : `Once it is used up, work on Octavo stops until the reset, or until the user gets Usage Credits${larger.length > 0 ? " or a larger plan" : ""}.`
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
      usesDefaultModel(facts, usage) && options.subSessionModel
        ? `They run on ${options.subSessionModel} unless the user names another model.`
        : "They run on this conversation's model unless the user names another one."
    }`,
    ...(left === 0 && hasCredits
      ? [
          "The allowance is used up, so the user's Usage Credits pay for this work.",
        ]
      : left <= facts.littleLeftPercent
        ? [
            "Little of the allowance is left, so a large task may stop before it is finished. Consider what would still be useful to the user then, and whether they should know beforehand.",
          ]
        : []),
  ];
  return [
    "Pine subscription strategy. It holds while this conversation runs on a model of the user's Octavo account. Pine writes it once, and says so when it ends.",
    section("Plan", situation),
    section("Your judgment", work),
    ...(larger.length > 0
      ? [section("Larger plans", offer(larger, options))]
      : []),
  ].join("\n\n");
}

function offer(
  larger: OctavoPlanFacts["plans"],
  { linksWork }: { linksWork: boolean },
): string[] {
  const names = either(larger.map(({ name }) => `Octavo ${name}`));
  const links = either(
    larger.map(({ id, name }) => `[Octavo ${name}](${octavoPlanLink(id)})`),
  );
  return [
    `Mention ${names} only when the plan clearly holds this task back: the allowance ran out or will not cover it, or it would gain much from more work in parallel. The user chose their plan, so say it in one sentence after the useful part of the reply, at most once in the conversation, and otherwise leave plans out.`,
    "Describe a larger plan as more usage each week and more work at the same time. Leave prices, amounts and numbers of messages to Pine's settings, which show the current terms.",
    linksWork
      ? `Write the plan's name in that sentence as this exact Markdown link, which opens Pine's settings at the plan: ${links}.`
      : "The user finds the plans in Pine on their computer, under Settings › Octavo.",
  ];
}

/** "A", "A or B", "A, B, or C". */
const either = (choices: string[]) =>
  new Intl.ListFormat("en", { type: "disjunction" }).format(choices);

const section = (title: string, points: string[]) =>
  `## ${title}\n\n${points.map((point) => `- ${point}`).join("\n")}`;

const count = (number: number, thing: string) =>
  `${number} ${thing}${number === 1 ? "" : "s"}`;
