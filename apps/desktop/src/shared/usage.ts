export const GET_USAGE_REPORT_CHANNEL = "usage:report" as const;

/** What a model call was for. */
export const USAGE_KINDS = [
  "chat",
  "sideChat",
  "compaction",
  "cache",
  "title",
  "approval",
  "prompt",
  "translation",
  "image",
  "video",
  "other",
] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];

export interface UsageAmounts {
  /** Requests that used anything. */
  calls: number;
  /** Tokens read at the full price, without the two cache figures. */
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  /** In US dollars, as the service stated it or at the model's list price. */
  cost: number;
}

/** What one model used for one kind of work in one project on one day. */
export interface UsageRow extends UsageAmounts {
  /** The day in the asked time zone, as YYYY-MM-DD. */
  day: string;
  kind: UsageKind;
  providerId: string;
  modelId: string;
  /** Null for work beside the chat, which is recorded without its project. */
  projectId: string | null;
}

export interface UsageReportRequest {
  /** IANA name of the time zone the days are in. */
  timeZone: string;
}

export interface UsageReport {
  rows: UsageRow[];
}
