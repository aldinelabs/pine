export const GET_WEB_SERVICE_STATUS_CHANNEL = "web-service:status" as const;
export const SET_WEB_SERVICE_CHANNEL = "web-service:set" as const;

/** Services web search can run through, each with the user's own key. */
export const WEB_PROVIDER_IDS = ["parallel", "tinyfish"] as const;
export type WebProviderId = (typeof WEB_PROVIDER_IDS)[number];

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
  provider: WebProviderId;
  /** Which services have a key. */
  configured: Record<WebProviderId, boolean>;
}

export interface SetWebServiceRequest {
  provider: WebProviderId;
  /** Left out, the service keeps the key it has. */
  apiKey?: string;
}
