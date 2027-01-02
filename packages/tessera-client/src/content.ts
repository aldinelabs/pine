import type { Fetch } from "./config";
import { isRecord, readJson, text } from "./json";
import {
  OCTAVO_FEATURES,
  parsePrices,
  type OctavoFeature,
  type OctavoPrices,
} from "./octavo";
import { parseReferralRules, type OctavoReferralRules } from "./referrals";

/** One plan as Octavo describes it to people. Its `id` is opaque. */
export interface OctavoContentPlan {
  id: string;
  /** Without "Octavo", and the same in every language. */
  name: string;
  paid: boolean;
  /** Its usage as a multiple of Free's. */
  timesFree: number | null;
  /** The usage as a whole phrase. */
  usage: string | null;
  /** For a month; null when Octavo does not know now, and for Free. */
  prices: OctavoPrices | null;
}

/** Plain text; null for a note that is not to be shown. */
export interface OctavoNotes {
  planValue: string | null;
  planPrice: string | null;
  credits: string | null;
}

/** When to say that an allowance runs out, in percent of it. */
export interface OctavoUsageHints {
  lowPercent: number;
  fastFromPercent: number;
  /** Used up this many times faster than time passes. */
  fastFactor: number;
  littleLeftPercent: number;
}

/** Why a model or a default setting changed. It goes with what it names. */
export interface OctavoChangeNote {
  /** The kind of work, such as "title", or the setting. */
  subject?: string;
  /** A model's id, or the setting's value as text. */
  from?: string;
  to?: string;
  text: string;
}

/** Which plans have a feature. */
export interface OctavoContentFeature {
  /** The `id` of the smallest plan that has it. */
  minPlan: string;
  /** That in words; null where every plan has it. */
  notice: string | null;
  /** For projects in Aldine Sync: the room of each plan that has any. */
  storageBytes?: Record<string, number>;
}

/** A model that not every plan has. */
export interface OctavoPlanModel {
  id: string;
  name: string;
  /** Such as "text" or "image". */
  kind: string;
  /** The `id` of the smallest plan that has it. */
  minPlan: string;
  /** Names of `modelNotices`. */
  notices: string[];
}

/** What Octavo wants shown about itself, in one language. */
export interface OctavoContent {
  /** From the smallest to the largest. */
  plans: OctavoContentPlan[];
  notes: OctavoNotes;
  /** The sentence for each name in a model's `notices`. */
  modelNotices: Record<string, string>;
  /** The first that fits a change counts. */
  changeNotes: OctavoChangeNote[];
  usageHints: OctavoUsageHints;
  /** A feature without an entry needs no plan. */
  features: Partial<Record<OctavoFeature, OctavoContentFeature>>;
  /** Those that not every plan has, in Octavo's order. */
  models: OctavoPlanModel[];
  /** Missing while friends cannot be invited, and then nothing shows of it. */
  referrals?: OctavoReferralRules;
}

/** The readable part of an answer. What is missing comes from an older one. */
export interface OctavoServedContent {
  plans?: (Pick<OctavoContentPlan, "id"> & Partial<OctavoContentPlan>)[];
  notes?: OctavoNotes;
  modelNotices?: Record<string, string>;
  changeNotes?: OctavoChangeNote[];
  usageHints?: Partial<OctavoUsageHints>;
  features?: OctavoContent["features"];
  models?: OctavoPlanModel[];
  referrals?: OctavoReferralRules;
}

const REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_AGE_S = 300;

/** Reads the content. Anyone may, so no token is sent. */
export async function fetchOctavoContent(
  octavoUrl: string,
  locale: string,
  fetch: Fetch,
): Promise<{ content: OctavoServedContent; maxAgeMs: number }> {
  const response = await fetch(
    `${octavoUrl}/v1/content?locale=${encodeURIComponent(locale)}`,
    {
      cache: "no-store",
      credentials: "omit",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );
  if (!response.ok)
    throw new Error(`Octavo's content returned HTTP ${response.status}.`);
  const content = parseOctavoContent(await readJson(response));
  if (!content) throw new Error("Octavo's content is not valid.");
  const maxAge = /\bmax-age=(\d{1,6})\b/.exec(
    response.headers.get("cache-control") ?? "",
  )?.[1];
  return { content, maxAgeMs: Number(maxAge ?? DEFAULT_MAX_AGE_S) * 1_000 };
}

/** Undefined when nothing of it can be read. */
export function parseOctavoContent(
  body: unknown,
): OctavoServedContent | undefined {
  if (!isRecord(body)) return undefined;
  const plans = parsePlans(body.plans);
  const usageHints = parseUsageHints(body.usageHints);
  const referrals = parseReferralRules(body.referrals);
  const { notes, modelNotices, changeNotes, features, models } = body;
  const content: OctavoServedContent = {
    ...(plans.length > 0 ? { plans } : {}),
    ...(isRecord(notes)
      ? {
          notes: {
            planValue: text(notes.planValue) ?? null,
            planPrice: text(notes.planPrice) ?? null,
            credits: text(notes.credits) ?? null,
          },
        }
      : {}),
    ...(isRecord(modelNotices)
      ? {
          modelNotices: Object.fromEntries(
            Object.entries(modelNotices).filter(
              (entry): entry is [string, string] =>
                text(entry[1]) !== undefined,
            ),
          ),
        }
      : {}),
    ...(Array.isArray(changeNotes)
      ? { changeNotes: parseChangeNotes(changeNotes) }
      : {}),
    ...(Object.keys(usageHints).length > 0 ? { usageHints } : {}),
    ...(isRecord(features) ? { features: parseFeatures(features) } : {}),
    ...(Array.isArray(models) ? { models: parsePlanModels(models) } : {}),
    ...(referrals ? { referrals } : {}),
  };
  return Object.keys(content).length > 0 ? content : undefined;
}

/** Puts `older` in each place that `content` leaves open. */
export function fillOctavoContent(
  content: OctavoServedContent,
  older: OctavoServedContent,
): OctavoServedContent {
  // Which plan has what, and whether friends can be invited, is only what
  // Octavo says now: an older rule is gone.
  const {
    features: _features,
    models: _models,
    referrals: _referrals,
    ...kept
  } = older;
  return {
    ...kept,
    ...content,
    ...(content.plans
      ? {
          plans: content.plans.map((plan) => ({
            ...older.plans?.find(({ id }) => id === plan.id),
            ...plan,
          })),
        }
      : {}),
    modelNotices: { ...older.modelNotices, ...content.modelNotices },
    usageHints: { ...older.usageHints, ...content.usageHints },
  };
}

/** The content with the client's own copy where Octavo's has a gap. */
export function completeOctavoContent(
  content: OctavoServedContent | undefined,
  builtIn: OctavoContent,
): OctavoContent {
  if (!content) return builtIn;
  const filled = fillOctavoContent(content, builtIn);
  const plans = (filled.plans ?? []).flatMap(
    ({ id, name, paid, timesFree = null, usage = null, prices = null }) =>
      // Without these a plan can be neither named nor sold.
      name !== undefined && paid !== undefined
        ? [{ id, name, paid, timesFree, usage, prices }]
        : [],
  );
  return {
    plans: plans.length > 0 ? plans : builtIn.plans,
    notes: filled.notes ?? builtIn.notes,
    modelNotices: filled.modelNotices ?? {},
    changeNotes: filled.changeNotes ?? [],
    usageHints: { ...builtIn.usageHints, ...filled.usageHints },
    features: filled.features ?? {},
    models: filled.models ?? [],
    ...(filled.referrals ? { referrals: filled.referrals } : {}),
  };
}

function parsePlans(value: unknown): NonNullable<OctavoServedContent["plans"]> {
  if (!Array.isArray(value)) return [];
  const plans = new Map<
    string,
    NonNullable<OctavoServedContent["plans"]>[number]
  >();
  for (const entry of value as unknown[]) {
    const id = isRecord(entry) ? text(entry.id) : undefined;
    if (!isRecord(entry) || !id || plans.has(id)) continue;
    const { paid, timesFree, prices } = entry;
    const name = text(entry.name);
    const usage = entry.usage === null ? null : text(entry.usage);
    const parsedPrices = parsePrices(prices);
    plans.set(id, {
      id,
      ...(name ? { name } : {}),
      ...(typeof paid === "boolean" ? { paid } : {}),
      ...(timesFree === null || isPositive(timesFree) ? { timesFree } : {}),
      ...(usage !== undefined ? { usage } : {}),
      ...(prices === null || parsedPrices ? { prices: parsedPrices } : {}),
    });
  }
  return [...plans.values()];
}

function parseFeatures(
  value: Record<string, unknown>,
): OctavoContent["features"] {
  return Object.fromEntries(
    OCTAVO_FEATURES.flatMap((name) => {
      const feature = value[name];
      const minPlan = isRecord(feature) ? text(feature.minPlan) : undefined;
      if (!isRecord(feature) || !minPlan) return [];
      const { storageBytes } = feature;
      return [
        [
          name,
          {
            minPlan,
            notice: text(feature.notice) ?? null,
            ...(isRecord(storageBytes)
              ? {
                  storageBytes: Object.fromEntries(
                    Object.entries(storageBytes).filter(
                      (entry): entry is [string, number] =>
                        isPositive(entry[1]),
                    ),
                  ),
                }
              : {}),
          },
        ] as const,
      ];
    }),
  );
}

/** Only those that a plan holds back: the account's own list has the others. */
function parsePlanModels(value: unknown[]): OctavoPlanModel[] {
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const id = text(entry.id);
    const minPlan = text(entry.minPlan);
    if (!id || !minPlan) return [];
    const { notices } = entry;
    return [
      {
        id,
        name: text(entry.name) ?? id,
        kind: text(entry.kind) ?? "text",
        minPlan,
        notices: Array.isArray(notices)
          ? notices.filter((name): name is string => text(name) !== undefined)
          : [],
      },
    ];
  });
}

/** One that cannot be read is left out: without its limits it would fit too much. */
function parseChangeNotes(value: unknown[]): OctavoChangeNote[] {
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const words = text(entry.text);
    const named = (["subject", "from", "to"] as const).filter(
      (name) => entry[name] !== undefined && entry[name] !== null,
    );
    const limits = named.flatMap((name) => {
      const limit = text(entry[name]);
      return limit ? [[name, limit] as const] : [];
    });
    return words && limits.length > 0 && limits.length === named.length
      ? [{ ...Object.fromEntries(limits), text: words }]
      : [];
  });
}

function parseUsageHints(value: unknown): Partial<OctavoUsageHints> {
  if (!isRecord(value)) return {};
  const percents = (
    ["lowPercent", "fastFromPercent", "littleLeftPercent"] as const
  ).flatMap((name) => {
    const percent = value[name];
    return typeof percent === "number" && percent >= 0 && percent <= 100
      ? [[name, percent] as const]
      : [];
  });
  return {
    ...Object.fromEntries(percents),
    ...(isPositive(value.fastFactor) ? { fastFactor: value.fastFactor } : {}),
  };
}

const isPositive = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;
