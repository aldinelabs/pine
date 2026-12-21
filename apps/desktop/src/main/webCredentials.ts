import {
  chmod,
  mkdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  WEB_PROVIDER_IDS,
  WEB_SERVICE_IDS,
  type SetWebServiceRequest,
  type WebProviderId,
  type WebServiceCredential,
  type WebServiceId,
  type WebServiceStatus,
} from "../shared/webService";

/** Encrypts what Pine stores: with the system keychain on the desktop. */
export interface CredentialStorage {
  decryptString(encrypted: Buffer): string;
  encryptString(plainText: string): Buffer;
  isEncryptionAvailable(): boolean;
}

const MAX_API_KEY_LENGTH = 4_096;

export async function writePrivateFile(
  file: string,
  contents: string,
): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const temporaryPath = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, contents, { encoding: "utf8", mode: 0o600 });
    await rename(temporaryPath, file);
    await chmod(file, 0o600);
  } finally {
    await unlink(temporaryPath).catch(() => undefined);
  }
}

/**
 * Stores one API key encrypted with the given storage: the operating system's
 * credential store on the desktop. The plaintext key is kept only in this
 * main-process object and is passed to the agent worker.
 */
class ApiKeyStore {
  private apiKey: string | undefined;

  constructor(
    private readonly filePath: string,
    private readonly storage: CredentialStorage,
  ) {}

  async load(): Promise<void> {
    this.apiKey = undefined;
    try {
      if (!this.storage.isEncryptionAvailable()) return;
      const encoded = (await readFile(this.filePath, "utf8")).trim();
      if (!encoded) return;
      const decrypted = this.storage.decryptString(
        Buffer.from(encoded, "base64"),
      );
      const normalized = decrypted.trim();
      if (normalized.length > 0 && normalized.length <= MAX_API_KEY_LENGTH) {
        this.apiKey = normalized;
      }
    } catch {
      // A missing or unreadable credential must not prevent Pine from opening.
      // The user can replace it from Preferences.
    }
  }

  getApiKey(): string | undefined {
    return this.apiKey;
  }

  async setApiKey(apiKey: string): Promise<void> {
    const normalized = apiKey.trim();
    if (!normalized || normalized.length > MAX_API_KEY_LENGTH) {
      throw new Error("The API key must be between 1 and 4096 characters.");
    }
    if (!this.storage.isEncryptionAvailable()) {
      throw new Error(
        "The operating system secure credential store is unavailable. The API key cannot be stored safely on this system.",
      );
    }

    const encoded = this.storage.encryptString(normalized).toString("base64");
    await writePrivateFile(this.filePath, encoded);
    this.apiKey = normalized;
  }
}

const CHOICE_FILE = "web-service.json";
const ChoiceSchema = z.object({ provider: z.enum(WEB_SERVICE_IDS) });

/** The files in a user's data folder that hold the web service and its keys. */
export const WEB_CREDENTIAL_FILES = [
  ...WEB_PROVIDER_IDS.map(keyFile),
  CHOICE_FILE,
];

function keyFile(provider: WebProviderId): string {
  return `${provider}-api-key`;
}

/**
 * The service behind web search and the key for each service. A key is only
 * ever paired with the service it was entered for.
 */
export class WebCredentials {
  private readonly keys: Record<WebProviderId, ApiKeyStore>;
  private choice: WebServiceId | undefined;

  constructor(
    private readonly directory: string,
    storage: CredentialStorage,
  ) {
    const store = (provider: WebProviderId) =>
      new ApiKeyStore(path.join(directory, keyFile(provider)), storage);
    this.keys = { parallel: store("parallel"), tinyfish: store("tinyfish") };
  }

  async load(): Promise<void> {
    await Promise.all(Object.values(this.keys).map((store) => store.load()));
    try {
      this.choice = ChoiceSchema.parse(
        JSON.parse(await readFile(this.choicePath(), "utf8")),
      ).provider;
    } catch {
      // Not chosen yet, or unreadable: the default applies.
      this.choice = undefined;
    }
  }

  /**
   * The service in use, if it has a key. Without one, the agent searches
   * through Octavo while an Aldine Account is signed in.
   */
  getService(): WebServiceCredential | undefined {
    const provider = this.provider();
    if (provider === "octavo") return undefined;
    const apiKey = this.keys[provider].getApiKey();
    return apiKey ? { provider, apiKey } : undefined;
  }

  status(): WebServiceStatus {
    return {
      provider: this.provider(),
      configured: {
        parallel: this.keys.parallel.getApiKey() !== undefined,
        tinyfish: this.keys.tinyfish.getApiKey() !== undefined,
      },
    };
  }

  async setService({ provider, apiKey }: SetWebServiceRequest): Promise<void> {
    if (provider === "octavo") {
      if (apiKey !== undefined) throw new Error("Octavo takes no API key.");
    } else if (apiKey !== undefined)
      await this.keys[provider].setApiKey(apiKey);
    else if (!this.keys[provider].getApiKey())
      throw new Error("This web service has no API key yet.");
    await writePrivateFile(
      this.choicePath(),
      `${JSON.stringify({ provider })}\n`,
    );
    this.choice = provider;
  }

  /** Pine up to 0.30 had only TinyFish, so a key from then keeps working. */
  private provider(): WebServiceId {
    if (this.choice) return this.choice;
    return this.keys.tinyfish.getApiKey() && !this.keys.parallel.getApiKey()
      ? "tinyfish"
      : "parallel";
  }

  private choicePath(): string {
    return path.join(this.directory, CHOICE_FILE);
  }
}
