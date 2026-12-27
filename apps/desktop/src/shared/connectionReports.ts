export const GET_CONNECTION_REPORTS_CHANNEL =
  "preferences:get-connection-reports" as const;
export const SET_CONNECTION_REPORTS_CHANNEL =
  "preferences:set-connection-reports" as const;

export const DEFAULT_CONNECTION_REPORTS_ENABLED = true;

/** Results not sent yet, in the agent directory; gone while reports are off. */
export const CONNECTION_REPORTS_FILE = "connection-reports.json";

export interface SetConnectionReportsRequest {
  enabled: boolean;
}

export interface SetConnectionReportsResult {
  enabled: boolean;
}
