import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { nameWithVariant, splitModelVariant } from "../shared/modelVariant";
import type {
  LookupModelMetadataRequest,
  PineModelMetadata,
} from "../shared/models";

const MODELS_DEV_URL = "https://models.dev/models.json";
const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1_000;
const RETRY_DELAY_MS = 10 * 60 * 1_000;
const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 10_000;

type FetchModelMetadata = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

interface Catalog {
  fetchedAt: number;
  models: Record<string, unknown>;
}

/**
 * Looks models up in a copy of models.dev kept in the agent directory, which
 * Pine's processes share. The copy is downloaded again only for a model it
 * lacks, and not for a while after the last time: some names are in no catalog.
 */
export class ModelMetadataService {
  private catalog: Catalog | undefined;
  private refreshing: Promise<Catalog> | undefined;
  private retryAfter = 0;
  private readonly cachePath: string;

  constructor(
    directory: string,
    private readonly fetchMetadata: FetchModelMetadata = fetch,
  ) {
    this.cachePath = path.join(directory, "models-dev.json");
  }

  async lookup(
    request: LookupModelMetadataRequest,
  ): Promise<PineModelMetadata> {
    const { modelId, variant } = splitModelVariant(request.modelId);
    const metadata = await this.lookupModel({ ...request, modelId });
    return {
      ...metadata,
      modelName: nameWithVariant(metadata.modelName, variant),
    };
  }

  private async lookupModel(
    request: LookupModelMetadataRequest,
  ): Promise<PineModelMetadata> {
    this.catalog ??= await this.readCache();
    if (!this.catalog) {
      return describe(request, (await this.refresh()).models);
    }
    const isMissing = ({ models }: Catalog) =>
      matchesFor(request, models).length === 0;
    if (isMissing(this.catalog)) {
      // Another process may have refreshed the copy since it was read here.
      const saved = await this.readCache();
      if (saved && saved.fetchedAt > this.catalog.fetchedAt)
        this.catalog = saved;
    }
    const now = Date.now();
    if (
      isMissing(this.catalog) &&
      now - this.catalog.fetchedAt >= REFRESH_INTERVAL_MS &&
      now >= this.retryAfter
    ) {
      await this.refresh().catch(() => {
        this.retryAfter = Date.now() + RETRY_DELAY_MS;
      });
    }
    return describe(request, this.catalog.models);
  }

  private async readCache(): Promise<Catalog | undefined> {
    try {
      const value: unknown = JSON.parse(await readFile(this.cachePath, "utf8"));
      return isRecord(value) &&
        typeof value.fetchedAt === "number" &&
        value.fetchedAt <= Date.now() &&
        isRecord(value.models)
        ? { fetchedAt: value.fetchedAt, models: value.models }
        : undefined;
    } catch {
      return undefined;
    }
  }

  private refresh(): Promise<Catalog> {
    this.refreshing ??= this.download().finally(() => {
      this.refreshing = undefined;
    });
    return this.refreshing;
  }

  private async download(): Promise<Catalog> {
    const response = await this.fetchMetadata(MODELS_DEV_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`models.dev returned HTTP ${response.status}.`);
    }
    const text = await response.text();
    if (text.length > MAX_RESPONSE_BYTES) {
      throw new Error("models.dev metadata response is too large.");
    }
    const parsed: unknown = JSON.parse(text);
    if (!isRecord(parsed)) {
      throw new Error("models.dev returned an invalid metadata catalog.");
    }
    const catalog = { fetchedAt: Date.now(), models: usedFields(parsed) };
    this.catalog = catalog;
    // Without a saved copy this process still has the one it downloaded.
    await this.save(catalog).catch(() => undefined);
    return catalog;
  }

  /** Replaces the file whole, as another process may be reading it. */
  private async save(catalog: Catalog): Promise<void> {
    await mkdir(path.dirname(this.cachePath), { recursive: true });
    const temporary = `${this.cachePath}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(catalog), "utf8");
    await rename(temporary, this.cachePath);
  }
}

/** The part `describe` reads of what models.dev sends. */
function usedFields(models: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(models).flatMap(([id, value]) =>
      isRecord(value)
        ? [
            [
              id,
              {
                name: value.name,
                limit: value.limit,
                reasoning: value.reasoning,
                modalities: isRecord(value.modalities)
                  ? { input: value.modalities.input }
                  : undefined,
              },
            ],
          ]
        : [],
    ),
  );
}

function matchesFor(
  request: LookupModelMetadataRequest,
  catalog: Record<string, unknown>,
): (readonly [string, unknown])[] {
  const modelId = request.modelId.trim();
  const providerId = request.providerId?.trim();
  const directCandidates = [
    modelId,
    providerId ? `${providerId}/${modelId}` : "",
  ]
    .filter(Boolean)
    .flatMap((id) => (catalog[id] ? [[id, catalog[id]] as const] : []));
  const uniqueDirect = new Map(directCandidates);
  const suffixMatches = Object.entries(catalog).filter(
    ([id]) => id === modelId || id.endsWith(`/${modelId}`),
  );
  return uniqueDirect.size > 0 ? [...uniqueDirect] : suffixMatches;
}

function describe(
  request: LookupModelMetadataRequest,
  catalog: Record<string, unknown>,
): PineModelMetadata {
  const modelId = request.modelId.trim();
  const matches = matchesFor(request, catalog);
  if (matches.length === 0) {
    throw new Error(`No models.dev metadata found for "${modelId}".`);
  }
  if (matches.length > 1) {
    throw new Error(
      `Multiple models.dev entries match "${modelId}". Enter its full provider/model ID.`,
    );
  }

  const [sourceId, value] = matches[0];
  if (!isRecord(value) || typeof value.name !== "string") {
    throw new Error(`Invalid models.dev metadata for "${sourceId}".`);
  }
  const modalities = isRecord(value.modalities) ? value.modalities : {};
  const inputs = Array.isArray(modalities.input) ? modalities.input : [];
  const limits = isRecord(value.limit) ? value.limit : {};
  const reasoning = value.reasoning === true;

  return {
    sourceId,
    modelName: value.name,
    ...(positiveInteger(limits.context)
      ? { contextWindow: positiveInteger(limits.context) }
      : {}),
    ...(positiveInteger(limits.output)
      ? { maxTokens: positiveInteger(limits.output) }
      : {}),
    thinkingLevels: reasoning ? ["off", "low", "high", "max"] : ["off"],
    vision: inputs.includes("image"),
  };
}
