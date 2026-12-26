import type { ImageApi, ImageModel } from "@earendil-works/pi-ai";
import {
  AccountError,
  createOctavoFetch,
  readOctavoError,
  type Fetch,
} from "@pine/tessera-client";
import {
  isPineModelTier,
  type PineDecisionsModelDescriptor,
  type PineImageModelDescriptor,
  type PineVideoModelDescriptor,
} from "../shared/models";
import {
  OCTAVO_ACCOUNT_PROVIDER_ID,
  OCTAVO_ACCOUNT_PROVIDER_NAME,
} from "../shared/octavo";
import {
  octavoFailureMessage,
  type OctavoFailure,
} from "../shared/octavoErrors";
import { pineIdentityHeaders } from "./clientIdentity";
import { describeVideoModel, record } from "./media/video-models";
import { gzipFetch } from "./octavoGzip";
import { dataOf } from "./octavoModels";
import {
  accountFailureOf,
  failureOf,
  noticesOf,
  type OctavoAccountAccess,
} from "./octavoAccount";

const MODELS_TIMEOUT_MS = 10_000;
/** Octavo takes no larger request. */
const MAX_BODY_BYTES = 20_000_000;
/** Too close to the last look for the list to have changed. */
const FRESH_FOR_MS = 30_000;
const PROVIDER = {
  providerId: OCTAVO_ACCOUNT_PROVIDER_ID,
  providerName: OCTAVO_ACCOUNT_PROVIDER_NAME,
} as const;

interface ServiceModels {
  image: PineImageModelDescriptor[];
  video: PineVideoModelDescriptor[];
  decisions: PineDecisionsModelDescriptor[];
}

/** Octavo refused a request or could not be asked; the message is readable. */
export class OctavoServiceError extends Error {
  constructor(
    message: string,
    /** Octavo answered that it did not take the request, so nothing runs. */
    readonly refused: boolean,
  ) {
    super(message);
    this.name = "OctavoServiceError";
  }
}

/**
 * What Octavo offers a signed-in account beside chat models: images, videos
 * and Decisions, in the shapes of OpenRouter's API.
 */
export class OctavoServices {
  readonly baseUrl: string;
  /** Adds the account's token and turns failures into `OctavoServiceError`s. */
  readonly fetch: typeof fetch;
  /** The same for an image or a video, whose whole price has to be left. */
  readonly mediaFetch: typeof fetch;
  private known: ServiceModels = { image: [], video: [], decisions: [] };
  private check: { at: number; done: Promise<void> } | undefined;

  constructor(access: OctavoAccountAccess) {
    this.baseUrl = `${access.octavoUrl}/v1`;
    const request = createOctavoFetch({
      ...access,
      fetch: gzipFetch(
        access.connection?.fetch ?? ((url, init) => fetch(url, init)),
      ),
    });
    const send = async (
      describe: (failure: OctavoFailure) => string,
      ...[url, init]: Parameters<Fetch>
    ): Promise<Response> => {
      if (
        typeof init?.body === "string" &&
        Buffer.byteLength(init.body) > MAX_BODY_BYTES
      )
        throw new OctavoServiceError(
          "The request is larger than the 20 MB that Octavo takes, so nothing was sent. Use fewer or smaller reference files.",
          true,
        );
      let response: Response;
      try {
        response = await request(url, init);
      } catch (error) {
        if (error instanceof AccountError)
          throw new OctavoServiceError(describe(accountFailureOf(error)), true);
        throw error;
      }
      if (response.ok) return response;
      const error = await readOctavoError(response);
      throw new OctavoServiceError(
        describe(failureOf(error)),
        error.status >= 400 && error.status < 500,
      );
    };
    const sendWith = (describe: (failure: OctavoFailure) => string) =>
      ((url: string, init?: RequestInit) =>
        send(describe, url, init)) as typeof fetch;
    this.fetch = sendWith(octavoFailureMessage);
    this.mediaFetch = sendWith(mediaFailureMessage);
  }

  /** As last read; empty for a kind that Octavo does not offer. */
  get models(): Readonly<ServiceModels> {
    return this.known;
  }

  /** Reads the lists again, unless that happened moments ago. */
  refresh(): Promise<void> {
    if (!this.check || Date.now() - this.check.at >= FRESH_FOR_MS)
      this.check = { at: Date.now(), done: this.read() };
    return this.check.done;
  }

  /**
   * Reads the lists again after Octavo said it no longer has the model, and
   * returns the default of its kind now, if that is another one.
   */
  async replacementFor(
    kind: keyof ServiceModels,
    goneId: string,
  ): Promise<string | undefined> {
    // A list without the model is newer than the change.
    if (this.known[kind].some(({ id }) => id === goneId))
      this.check = { at: Date.now(), done: this.read() };
    await this.check?.done;
    const id = this.knownDefault(kind);
    return id === goneId ? undefined : id;
  }

  /** The model, looked up again when the known list lacks it. */
  async find<Kind extends keyof ServiceModels>(
    kind: Kind,
    modelId: string,
  ): Promise<ServiceModels[Kind][number] | undefined> {
    const known = () => this.known[kind].find(({ id }) => id === modelId);
    if (!known()) await this.refresh();
    return known();
  }

  /** Octavo's default of a kind as last read: the first that is no test. */
  knownDefault(kind: keyof ServiceModels): string | undefined {
    return this.known[kind].find(({ isTest }) => !isTest)?.id;
  }

  /** Octavo's default of a kind, looked up while nothing is known of it. */
  async defaultModelId(kind: keyof ServiceModels): Promise<string | undefined> {
    if (this.known[kind].length === 0) await this.refresh();
    return this.knownDefault(kind);
  }

  /** The image model in Pi's terms. Octavo states the cost of each image. */
  async imageModel(modelId: string): Promise<ImageModel<ImageApi> | undefined> {
    const model = await this.find("image", modelId);
    return (
      model && {
        type: "image",
        id: model.id,
        name: model.name,
        api: "openrouter-images",
        provider: OCTAVO_ACCOUNT_PROVIDER_ID,
        baseUrl: this.baseUrl,
        input: model.acceptsImageInput ? ["text", "image"] : ["text"],
        output: ["image"],
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      }
    );
  }

  /** A list that cannot be read keeps what is known of it. */
  private async read(): Promise<void> {
    const load = async <Kind extends keyof ServiceModels>(
      kind: Kind,
      describe: (entry: Entry) => ServiceModels[Kind][number],
    ): Promise<void> => {
      try {
        const entries = await this.entries(kind);
        this.known = {
          ...this.known,
          // In Octavo's order, which puts the default model first.
          [kind]: entries.map(describe),
        };
      } catch (error) {
        console.warn(`[pine] Octavo's ${kind} models were not read`, error);
      }
    };
    await Promise.all([
      load("image", (entry) => ({
        ...nameOf(entry),
        acceptsImageInput: modalities(entry, "input").includes("image"),
        returnsText: false,
      })),
      load("video", (entry) => ({
        ...describeVideoModel(entry),
        ...nameOf(entry),
      })),
      load("decisions", nameOf),
    ]);
  }

  private async entries(kind: keyof ServiceModels): Promise<Entry[]> {
    const response = await this.fetch(
      `${this.baseUrl}/models?output_modalities=${kind}&test=true`,
      {
        headers: { ...pineIdentityHeaders(), Accept: "application/json" },
        signal: AbortSignal.timeout(MODELS_TIMEOUT_MS),
      },
    );
    const entries = dataOf(await response.json());
    if (!entries) throw new Error("Octavo returned an invalid model list.");
    // An Octavo that does not know the parameter lists its chat models.
    return entries.filter(
      (entry): entry is Entry =>
        typeof entry.id === "string" &&
        entry.id !== "" &&
        modalities(entry, "output").includes(kind),
    );
  }
}

type Entry = Record<string, unknown> & { id: string };

function nameOf(entry: Entry) {
  return {
    id: entry.id,
    name: typeof entry.name === "string" && entry.name ? entry.name : entry.id,
    ...PROVIDER,
    ...noticesOf(entry),
    ...(entry.test === true ? { isTest: true } : {}),
    ...(isPineModelTier(entry.badge) ? { tier: entry.badge } : {}),
  };
}

function modalities(
  entry: Record<string, unknown>,
  direction: "input" | "output",
): unknown[] {
  const listed = record(entry.architecture)
    ? entry.architecture[`${direction}_modalities`]
    : undefined;
  return Array.isArray(listed) ? listed : [];
}

/** For the agent: usage can be left and still not cover an image or a video. */
function mediaFailureMessage(failure: OctavoFailure): string {
  const resetOf = (limit: string) =>
    failure.resetsAt ? ` The ${limit} resets on ${failure.resetsAt}.` : "";
  if (failure.problem === "model_limit_reached")
    return `What is left of this test model's own limit does not cover the whole price of this request, so nothing was generated or charged.${resetOf("limit")} Neither a larger plan nor Usage Credits add to it. Tell the user, who can ask for something smaller or choose another model in Settings › Models.`;
  if (failure.problem !== "usage_limit_reached")
    return octavoFailureMessage(failure);
  return `The Octavo allowance and Usage Credits that are left do not cover the whole price of this request, so nothing was generated or charged.${resetOf("allowance")} Tell the user, who can ask for something smaller or get Usage Credits or a larger plan in Settings › Octavo.`;
}
