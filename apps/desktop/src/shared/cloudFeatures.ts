/**
 * Whether Pine's cloud features are there for the signed-in account: settings
 * sync, cloud projects, its other devices and Pine Cloud. Aldine Account says
 * so; until it does, and for everyone else, Pine shows nothing of them.
 */
export const GET_CLOUD_FEATURES_CHANNEL = "cloud-features:get";
export const CLOUD_FEATURES_CHANGED_CHANNEL = "cloud-features:changed";

export interface CloudFeaturesApi {
  isOn(): Promise<boolean>;
  onChanged(listener: (isOn: boolean) => void): () => void;
}
