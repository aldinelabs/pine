export const GET_WEB_SERVICE_STATUS_CHANNEL = "web-service:status" as const;
export const SET_WEB_SERVICE_CHANNEL = "web-service:set" as const;

/** Services web search can run through with the user's own key for them. */
export const WEB_PROVIDER_IDS = ["parallel", "tinyfish"] as const;
export type WebProviderId = (typeof WEB_PROVIDER_IDS)[number];

/** Also Octavo, which needs a signed-in Aldine Account instead of a key. */
export const WEB_SERVICE_IDS = [...WEB_PROVIDER_IDS, "octavo"] as const;
export type WebServiceId = (typeof WEB_SERVICE_IDS)[number];

export const WEB_PROVIDERS: Readonly<
  Record<WebProviderId, { name: string; site: string }>
> = {
  parallel: { name: "Parallel", site: "parallel.ai" },
  tinyfish: { name: "TinyFish", site: "tinyfish.ai" },
};

/** The service in use and its key; it stays out of the renderer. */
export interface WebServiceCredential {
  provider: WebProviderId;
  apiKey: string;
}

export interface WebServiceStatus {
  /** The user's choice, else the default; Octavo only when it was chosen. */
  provider: WebServiceId;
  /** Which services have a key. */
  configured: Record<WebProviderId, boolean>;
}

export interface SetWebServiceRequest {
  provider: WebServiceId;
  /** Left out, the service keeps the key it has. Octavo takes none. */
  apiKey?: string;
}
