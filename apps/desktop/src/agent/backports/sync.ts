import type { AnyModel } from "@earendil-works/pi-ai";
import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
import {
  deriveBackportModel,
  MODEL_BACKPORTS,
  type ModelBackport,
} from "./catalog";

type BackportRuntime = Pick<
  ModelRuntime,
  | "getAllModels"
  | "getRegisteredProviderConfig"
  | "registerProvider"
  | "unregisterProvider"
>;

export interface BackportSyncResult {
  /** `provider/id` of each backport now listed by Pine. */
  added: string[];
  /** `provider/id` of each backport pi-ai or the pi.dev catalog already lists. */
  upstream: string[];
  /** `provider/id` of each backport whose predecessor is missing, so it is not listed. */
  skipped: string[];
}

/**
 * Adds Pine's model backports to the runtime's catalog through pi's public
 * provider-extension API, without touching pi-ai's files.
 *
 * An extension's `models` list replaces the provider's catalog, so each sync
 * first drops Pine's extension, reads the provider's own catalog (built-ins,
 * the pi.dev catalog and models.json), and registers that catalog plus the
 * missing backports. Run it after every catalog refresh so models the refresh
 * adds are not hidden by an older list. A provider that is missing nothing has
 * no extension at all, so a pi-ai upgrade that ships a model retires its
 * backport without a code change.
 */
export class ModelBackportSync {
  private readonly owned = new Set<string>();

  constructor(
    private readonly runtime: BackportRuntime,
    private readonly backports: readonly ModelBackport[] = MODEL_BACKPORTS,
  ) {}

  sync(): BackportSyncResult {
    const result: BackportSyncResult = { added: [], upstream: [], skipped: [] };
    const providers = new Set(this.backports.map((entry) => entry.provider));
    for (const providerId of providers) {
      // Another extension (Pi's providers, a custom provider) owns this id.
      if (
        !this.owned.has(providerId) &&
        this.runtime.getRegisteredProviderConfig(providerId)
      ) {
        continue;
      }
      if (this.owned.delete(providerId)) {
        this.runtime.unregisterProvider(providerId);
      }
      const catalog = this.runtime.getAllModels(providerId);
      if (catalog.length === 0) continue;
      const missing: AnyModel[] = [];
      for (const backport of this.backports) {
        if (backport.provider !== providerId) continue;
        const key = `${providerId}/${backport.id}`;
        if (hasChatModel(catalog, backport.id)) {
          result.upstream.push(key);
          continue;
        }
        const predecessor = catalog.find(
          (model) => isChat(model) && model.id === backport.basedOn,
        );
        if (!predecessor) {
          result.skipped.push(key);
          continue;
        }
        missing.push(deriveBackportModel(backport, predecessor));
        result.added.push(key);
      }
      if (missing.length === 0) continue;
      this.runtime.registerProvider(providerId, {
        models: [...catalog, ...missing],
      });
      this.owned.add(providerId);
    }
    return result;
  }
}

function isChat(model: AnyModel): boolean {
  return (model.type ?? "chat") === "chat";
}

function hasChatModel(models: readonly AnyModel[], id: string): boolean {
  return models.some((model) => isChat(model) && model.id === id);
}
