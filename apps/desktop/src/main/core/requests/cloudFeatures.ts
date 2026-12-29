import { GET_CLOUD_FEATURES_CHANNEL } from "../../../shared/cloudFeatures";
import type { PineCore } from "../pineCore";

export function registerCloudFeatureRequests(
  core: Pick<PineCore, "handle" | "hasCloudFeatures">,
): void {
  core.handle(GET_CLOUD_FEATURES_CHANNEL, (): boolean => core.hasCloudFeatures);
}
