import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { chmodSync, createReadStream, writeFileSync } from "node:fs";
import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  statfs,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { AutoUpdater } from "electron";
import {
  UPDATE_CHANGELOG_LOCALES,
  releaseNotesBetween,
  type DownloadUpdateResult,
  type InstallUpdateResult,
  type PineReleaseNotes,
  type PineUpdateInfo,
  type UpdateCheckResult,
  type UpdateProgress,
} from "../shared/updates";
import {
  compareVersions,
  isValidVersion,
  parseVersion,
} from "../shared/semver";
import type { ApplyDeltaRequest } from "./updateDelta";
import {
  DownloadConnectionError,
  downloadResumable,
  type ExpectedFile,
} from "./updateDownload";
import { INSTALL_HELPER } from "./updateInstallHelper";

interface UpdateAsset {
  sha256: string;
  size: number;
  url: string;
}

/** A patch that builds this release from an installed older one. */
interface UpdateDelta extends UpdateAsset {
  /** The version it starts from. */
  from: string;
  /** Bytes of the version it builds. */
  installedSize: number;
  /** Windows: the file name Squirrel knows the release's package by. */
  packageName?: string;
}

interface UpdateManifest extends Omit<PineUpdateInfo, "releases"> {
  assets: Record<string, UpdateAsset>;
  /** Per platform and architecture; versions before deltas ignore them. */
  deltas?: Record<string, UpdateDelta[]>;
  /** Notes of earlier versions too, so a skipped range can be shown. */
  history?: PineReleaseNotes[];
  schemaVersion: 1;
}

export interface AppUpdaterOptions {
  /** Builds an update from its patch, in a process of its own. */
  applyDelta: (request: ApplyDeltaRequest) => Promise<void>;
  arch: NodeJS.Architecture;
  currentVersion: string;
  currentExecutable: string;
  onProgress: (progress: UpdateProgress) => void;
  fetch?: typeof fetch;
  /** Where macOS updates install; only tests install anywhere else. */
  installPath?: string;
  manifestUrl: string | null;
  platform: NodeJS.Platform;
  quit: () => void;
  /** Whether Pine opens again after a macOS update; it does by default. */
  reopen?: boolean;
  /** Throws unless the macOS app at this path is complete and signed. */
  verifyApp?: (appPath: string) => Promise<void>;
  windowsUpdater?: Pick<
    AutoUpdater,
    | "checkForUpdates"
    | "on"
    | "once"
    | "quitAndInstall"
    | "removeListener"
    | "setFeedURL"
  >;
  /**
   * Pine's own folder for downloads. It outlives a restart, so an unfinished
   * download continues; what the current update does not need is removed.
   */
  workDirectory: string;
}

const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const MAX_INSTALLER_BYTES = 2 * 1024 * 1024 * 1024;
const PACKAGE_NAME_PATTERN = /^[\w.+-]+-full\.nupkg$/i;
const MACOS_INSTALL_PATH = "/Applications/Pine.app";

export { compareVersions };

export function resolveCurrentAppPath(executablePath: string): string | null {
  const marker = ".app/Contents/MacOS/";
  const markerIndex = executablePath.indexOf(marker);
  if (markerIndex === -1) return null;
  return executablePath.slice(0, markerIndex + ".app".length);
}

export function resolveWindowsFeedUrl(
  manifestUrl: string,
  arch: NodeJS.Architecture,
): string {
  return new URL(`win32-${arch}/`, new URL(".", manifestUrl)).href;
}

/** The full package a Squirrel RELEASES file offers last, its newest. */
export function parseWindowsRelease(
  releases: string,
): { line: string; name: string; sha1: string; size: number } | undefined {
  return releases
    .split(/\r?\n/)
    .map((line) =>
      /^\uFEFF?([0-9a-f]{40})\s+([\w.+-]+-full\.nupkg)\s+(\d+)\s*$/i.exec(line),
    )
    .filter((match) => match !== null)
    .map(([, sha1, name, size]) => ({
      line: `${sha1} ${name} ${size}`,
      name,
      sha1: sha1.toLowerCase(),
      size: Number(size),
    }))
    .filter(({ size }) => size > 0 && size <= MAX_INSTALLER_BYTES)
    .at(-1);
}

function requireString(
  value: unknown,
  field: string,
  options: { nonEmpty?: boolean } = {},
): string {
  if (
    typeof value !== "string" ||
    (options.nonEmpty === true && value.trim().length === 0)
  ) {
    throw new Error(`Update manifest field ${field} is invalid`);
  }
  return value;
}

/** Per-language notes are optional: the combined changelog covers their absence. */
function parseChangelogs(
  value: unknown,
): PineUpdateInfo["changelogs"] | undefined {
  if (!value || typeof value !== "object") return undefined;
  const changelogs: NonNullable<PineUpdateInfo["changelogs"]> = {};
  for (const locale of UPDATE_CHANGELOG_LOCALES) {
    const changelog = (value as Record<string, unknown>)[locale];
    if (typeof changelog === "string" && changelog.trim().length > 0)
      changelogs[locale] = changelog;
  }
  return Object.keys(changelogs).length > 0 ? changelogs : undefined;
}

const RELEASE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** History is optional, and unusable entries are dropped rather than fatal. */
function parseHistory(value: unknown): PineReleaseNotes[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const history: PineReleaseNotes[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (typeof raw.version !== "string" || !isValidVersion(raw.version))
      continue;
    const changelogs = parseChangelogs(raw.changelogs);
    if (!changelogs) continue;
    history.push({
      changelogs,
      ...(typeof raw.date === "string" && RELEASE_DATE_PATTERN.test(raw.date)
        ? { date: raw.date }
        : {}),
      version: raw.version,
    });
  }
  return history.length > 0 ? history : undefined;
}

/**
 * Notes for every version after `installed` up to the manifest's, or nothing
 * when the manifest carries no history. The manifest's own notes stand in when
 * its version is missing from the history.
 */
export function releasesForUpdate(
  manifest: Pick<UpdateManifest, "changelogs" | "history" | "version">,
  installed: string,
): PineReleaseNotes[] | undefined {
  if (!manifest.history) return undefined;
  const history = [...manifest.history];
  if (
    manifest.changelogs &&
    !history.some(
      (release) => compareVersions(release.version, manifest.version) === 0,
    )
  ) {
    history.push({
      changelogs: manifest.changelogs,
      version: manifest.version,
    });
  }
  const releases = releaseNotesBetween(history, installed, manifest.version);
  return releases.length > 0 ? releases : undefined;
}

/**
 * The manifest names files at the address that versions up to 0.44.0 insist
 * on. This version keeps the path and downloads from the origin its own
 * manifest came from, so no other host is ever contacted.
 */
function parseAsset(
  asset: Record<string, unknown>,
  key: string,
  manifestBase: URL,
): UpdateAsset {
  const url = new URL(
    requireString(asset.url, `${key}.url`, { nonEmpty: true }),
  );
  if (
    url.protocol !== "https:" ||
    !url.pathname.startsWith(manifestBase.pathname.replace(/latest\/$/, ""))
  ) {
    throw new Error(`Update asset ${key} must use the configured R2 prefix`);
  }
  const sha256 = requireString(asset.sha256, `${key}.sha256`);
  const size = asset.size;
  if (!SHA256_PATTERN.test(sha256) || !Number.isSafeInteger(size)) {
    throw new Error(`Update asset ${key} metadata is invalid`);
  }
  if ((size as number) <= 0 || (size as number) > MAX_INSTALLER_BYTES) {
    throw new Error(`Update asset ${key} size is outside the allowed range`);
  }
  return {
    sha256,
    size: size as number,
    url: new URL(url.pathname, manifestBase).href,
  };
}

/** Deltas only save time, so an unusable one is dropped rather than fatal. */
function parseDeltas(
  value: unknown,
  manifestBase: URL,
): UpdateManifest["deltas"] {
  if (!value || typeof value !== "object") return undefined;
  const deltas: Record<string, UpdateDelta[]> = {};
  for (const [key, entries] of Object.entries(value)) {
    if (!Array.isArray(entries)) continue;
    deltas[key] = entries.flatMap((entry: unknown) => {
      if (!entry || typeof entry !== "object") return [];
      const raw = entry as Record<string, unknown>;
      const { from, installedSize, packageName } = raw;
      if (
        typeof from !== "string" ||
        !isValidVersion(from) ||
        !Number.isSafeInteger(installedSize) ||
        (packageName !== undefined &&
          (typeof packageName !== "string" ||
            !PACKAGE_NAME_PATTERN.test(packageName)))
      )
        return [];
      try {
        return [
          {
            ...parseAsset(raw, `${key} delta`, manifestBase),
            from,
            installedSize: installedSize as number,
            ...(packageName ? { packageName } : {}),
          },
        ];
      } catch {
        return [];
      }
    });
  }
  return deltas;
}

export function parseUpdateManifest(
  input: unknown,
  manifestUrl: string,
): UpdateManifest {
  if (!input || typeof input !== "object") {
    throw new Error("Update manifest is not an object");
  }
  const value = input as Record<string, unknown>;
  if (value.schemaVersion !== 1) {
    throw new Error("Unsupported update manifest schema");
  }
  const version = requireString(value.version, "version", { nonEmpty: true });
  parseVersion(version);
  const internalVersion = requireString(
    value.internalVersion,
    "internalVersion",
    { nonEmpty: true },
  );
  const changelog = requireString(value.changelog, "changelog", {
    nonEmpty: true,
  });
  const changelogs = parseChangelogs(value.changelogs);
  const history = parseHistory(value.history);
  const publishedAt = requireString(value.publishedAt, "publishedAt", {
    nonEmpty: true,
  });
  if (Number.isNaN(Date.parse(publishedAt))) {
    throw new Error("Update manifest field publishedAt is invalid");
  }
  if (!value.assets || typeof value.assets !== "object") {
    throw new Error("Update manifest assets are invalid");
  }

  const manifestBase = new URL(".", manifestUrl);
  const assets: Record<string, UpdateAsset> = {};
  for (const [key, rawAsset] of Object.entries(
    value.assets as Record<string, unknown>,
  )) {
    if (!rawAsset || typeof rawAsset !== "object") {
      throw new Error(`Update asset ${key} is invalid`);
    }
    assets[key] = parseAsset(
      rawAsset as Record<string, unknown>,
      key,
      manifestBase,
    );
  }
  const deltas = parseDeltas(value.deltas, manifestBase);

  return {
    assets,
    ...(deltas ? { deltas } : {}),
    changelog,
    ...(changelogs ? { changelogs } : {}),
    ...(history ? { history } : {}),
    internalVersion,
    publishedAt,
    schemaVersion: 1,
    version,
  };
}

export async function readUpdateManifestUrl(
  configPath: string,
): Promise<string | null> {
  try {
    const config = JSON.parse(await readFile(configPath, "utf8"));
    if (config.r2?.enabled !== true) return null;
    const publicBaseUrl = new URL(config.r2.publicBaseUrl);
    if (
      publicBaseUrl.protocol !== "https:" ||
      publicBaseUrl.pathname !== "/" ||
      publicBaseUrl.search ||
      publicBaseUrl.hash
    )
      return null;
    const prefix = String(config.r2.prefix ?? "")
      .replace(/^\/+/, "")
      .replace(/\/*$/, "/");
    if (prefix.includes("..")) return null;
    return new URL(`${prefix}latest/update.json`, publicBaseUrl).href;
  } catch {
    return null;
  }
}

async function verifySignature(appPath: string): Promise<void> {
  await promisify(execFile)("/usr/bin/codesign", [
    "--verify",
    "--deep",
    "--strict",
    appPath,
  ]);
}

async function sha1Of(file: string): Promise<string> {
  const hash = createHash("sha1");
  for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>)
    hash.update(chunk);
  return hash.digest("hex");
}

export class AppUpdater {
  private readonly fetchImpl: typeof fetch;
  /** The feed as last read, which the server need not send again unchanged. */
  private lastManifest: { etag: string; manifest: UpdateManifest } | null =
    null;
  /** The verified .dmg, or the Pine.app a delta built. */
  private downloadedPath: string | null = null;
  private pendingDownload: Promise<DownloadUpdateResult> | null = null;
  /** Deltas whose download lost its connection once already. */
  private readonly interruptedDeltas = new Set<string>();
  private update: UpdateManifest | null = null;
  /** An installation already waits for Pine to quit. */
  private helperStarted = false;
  private windowsUpdateReady = false;

  constructor(private readonly options: AppUpdaterOptions) {
    this.fetchImpl = options.fetch ?? fetch;
  }

  async check(): Promise<UpdateCheckResult> {
    if (!["darwin", "win32"].includes(this.options.platform)) {
      return { status: "unsupported" };
    }
    if (!this.options.manifestUrl) return { status: "unconfigured" };

    const manifest = await this.readManifest(this.options.manifestUrl);
    if (compareVersions(manifest.version, this.options.currentVersion) <= 0) {
      this.update = null;
      if (!this.pendingDownload)
        await this.removeDownloadsExcept([]).catch(() => undefined);
      return { status: "current" };
    }
    const assetKey = `${this.options.platform}-${this.options.arch}`;
    if (!manifest.assets[assetKey]) {
      throw new Error(`No installer is available for ${assetKey}`);
    }
    if (this.update?.version !== manifest.version) {
      this.downloadedPath = null;
      this.windowsUpdateReady = false;
    }
    this.update = manifest;
    const releases = releasesForUpdate(manifest, this.options.currentVersion);
    return {
      status: "available",
      update: {
        changelog: manifest.changelog,
        ...(manifest.changelogs ? { changelogs: manifest.changelogs } : {}),
        internalVersion: manifest.internalVersion,
        publishedAt: manifest.publishedAt,
        ...(releases ? { releases } : {}),
        version: manifest.version,
      },
    };
  }

  /**
   * The newest version this computer can install, or undefined when Pine
   * cannot update itself here. Unlike `check`, it leaves the update being
   * offered or downloaded alone.
   */
  async releasedVersion(): Promise<string | undefined> {
    const { arch, manifestUrl, platform } = this.options;
    if (!["darwin", "win32"].includes(platform) || !manifestUrl)
      return undefined;
    const manifest = await this.readManifest(manifestUrl);
    return manifest.assets[`${platform}-${arch}`]
      ? manifest.version
      : undefined;
  }

  /** The notes of every version after `since`, up to the one running. */
  async notesSince(since: string): Promise<PineReleaseNotes[]> {
    const { currentVersion, manifestUrl } = this.options;
    if (!manifestUrl) return [];
    const { history = [] } = await this.readManifest(manifestUrl);
    return releaseNotesBetween(history, since, currentVersion);
  }

  private async readManifest(manifestUrl: string): Promise<UpdateManifest> {
    const checkUrl = new URL(manifestUrl);
    checkUrl.searchParams.set("check", String(Date.now()));
    const last = this.lastManifest;
    const response = await this.fetchImpl(checkUrl, {
      cache: "no-store",
      ...(last ? { headers: { "if-none-match": last.etag } } : {}),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (last && response.status === 304) return last.manifest;
    if (!response.ok) {
      throw new Error(`Update check failed with HTTP ${response.status}`);
    }
    const manifest = parseUpdateManifest(await response.json(), manifestUrl);
    const etag = response.headers.get("etag");
    this.lastManifest = etag ? { etag, manifest } : null;
    return manifest;
  }

  download(): Promise<DownloadUpdateResult> {
    this.pendingDownload ??= this.downloadUpdate().finally(() => {
      this.pendingDownload = null;
    });
    return this.pendingDownload;
  }

  private async downloadUpdate(): Promise<DownloadUpdateResult> {
    const { update } = this;
    if (!update) throw new Error("No update is available");
    const asset =
      update.assets[`${this.options.platform}-${this.options.arch}`];
    if (!asset) throw new Error("No compatible installer is available");

    if (this.options.platform === "win32") {
      await this.downloadWindowsUpdate(update);
    } else {
      this.downloadedPath = await this.downloadMacUpdate(update, asset);
    }
    return { ready: true };
  }

  private async downloadMacUpdate(
    update: UpdateManifest,
    asset: UpdateAsset,
  ): Promise<string> {
    const { workDirectory } = this.options;
    const image = path.join(
      workDirectory,
      `pine-${update.version}-${asset.sha256.slice(0, 12)}.dmg`,
    );
    const delta = this.findDelta(update, asset.size);
    await this.removeDownloadsExcept([image, delta?.file]);

    const installed = resolveCurrentAppPath(this.options.currentExecutable);
    if (delta && installed) {
      const unpacked = path.join(workDirectory, `pine-${update.version}.app`);
      const built = await this.buildFromDelta(delta, installed, unpacked, () =>
        (this.options.verifyApp ?? verifySignature)(unpacked),
      );
      if (built) return unpacked;
    }
    await this.downloadFile(asset.url, image, {
      algorithm: "sha256",
      digest: asset.sha256,
      size: asset.size,
    });
    return image;
  }

  install(): InstallUpdateResult {
    if (this.options.platform === "win32") {
      if (!this.windowsUpdateReady || !this.options.windowsUpdater) {
        throw new Error("No downloaded Windows update is ready");
      }
      this.options.windowsUpdater.quitAndInstall();
      return { started: true };
    }
    // A check can meanwhile find a newer version and drop this one.
    const { downloadedPath } = this;
    if (this.options.platform !== "darwin" || !downloadedPath) {
      throw new Error("No downloaded macOS update is ready");
    }
    if (!this.isInstalledCopy()) {
      throw new Error(
        "Move Pine.app to /Applications before installing updates",
      );
    }
    this.startHelper(
      downloadedPath,
      this.options.reopen === false ? "" : "open",
    );
    setTimeout(this.options.quit, 250);
    return { started: true };
  }

  /**
   * Pine is quitting with an update ready: the next start is the new version.
   * On Windows Squirrel has put it in place already. Answers whether an
   * installation follows; the download stays when it does not work out.
   */
  installAfterQuit(): boolean {
    const { downloadedPath } = this;
    if (
      this.options.platform !== "darwin" ||
      !downloadedPath ||
      this.helperStarted ||
      !this.isInstalledCopy()
    )
      return false;
    this.startHelper(downloadedPath, "quiet");
    return true;
  }

  private get installPath(): string {
    return this.options.installPath ?? MACOS_INSTALL_PATH;
  }

  /** Whether the running Pine is the one an update replaces. */
  private isInstalledCopy(): boolean {
    const running = resolveCurrentAppPath(this.options.currentExecutable);
    return (
      running !== null &&
      path.resolve(running) === path.resolve(this.installPath)
    );
  }

  /** Synchronous, because Pine may be about to exit. */
  private startHelper(source: string, mode: "" | "open" | "quiet"): void {
    const helperPath = path.join(
      this.options.workDirectory,
      `pine-update-helper-${process.pid}.sh`,
    );
    writeFileSync(helperPath, INSTALL_HELPER, { mode: 0o700 });
    chmodSync(helperPath, 0o700);
    const child = spawn(
      "/bin/sh",
      [helperPath, source, String(process.pid), this.installPath, mode],
      { detached: true, stdio: "ignore" },
    );
    child.unref();
    this.helperStarted = true;
  }

  /** The patch from the installed version, if it beats the full download. */
  private findDelta(
    update: UpdateManifest,
    fullSize: number,
  ): (UpdateDelta & { file: string }) | undefined {
    const { arch, currentVersion, platform, workDirectory } = this.options;
    const delta = update.deltas?.[`${platform}-${arch}`]?.find(
      (candidate) =>
        candidate.from === currentVersion && candidate.size < fullSize,
    );
    return (
      delta && {
        ...delta,
        file: path.join(
          workDirectory,
          `pine-${update.version}-${delta.sha256.slice(0, 12)}.pdelta`,
        ),
      }
    );
  }

  /**
   * Downloads a patch and builds `output` from it and the installed files.
   * Answers false when that does not work out, whatever the reason: the full
   * download follows then.
   */
  private async buildFromDelta(
    delta: UpdateDelta & { file: string },
    baseDirectory: string,
    output: string,
    verify: () => Promise<void>,
  ): Promise<boolean> {
    try {
      const { bavail, bsize } = await statfs(this.options.workDirectory);
      if (bavail * bsize < delta.size + delta.installedSize)
        throw new Error("Not enough free disk space to apply the patch");
      await this.downloadFile(delta.url, delta.file, {
        algorithm: "sha256",
        digest: delta.sha256,
        size: delta.size,
      });
      await this.options.applyDelta({
        baseDirectory,
        deltaPath: delta.file,
        output,
      });
      await verify();
      return true;
    } catch (error) {
      await rm(output, { force: true, recursive: true }).catch(() => undefined);
      // Offline, the full download would fail as well, or start needlessly
      // once the connection is back. Only a patch that keeps failing is given
      // up.
      if (
        error instanceof DownloadConnectionError &&
        !this.interruptedDeltas.has(delta.sha256)
      ) {
        this.interruptedDeltas.add(delta.sha256);
        throw error;
      }
      console.error("Updating with a patch failed; downloading all.", error);
      return false;
    }
  }

  /** Removes what earlier updates left in the download folder. */
  private async removeDownloadsExcept(
    kept: readonly (string | undefined)[],
  ): Promise<void> {
    const { workDirectory } = this.options;
    await mkdir(workDirectory, { recursive: true });
    for (const name of await readdir(workDirectory)) {
      const file = path.join(workDirectory, name);
      if (kept.includes(file) || kept.includes(file.replace(/\.part$/, "")))
        continue;
      // An installer that is just finishing may still hold a file.
      await rm(file, { force: true, recursive: true }).catch(() => undefined);
    }
  }

  /** Downloads and verifies one file, reporting progress as it arrives. */
  private async downloadFile(
    url: string,
    destination: string,
    expected: ExpectedFile,
  ): Promise<void> {
    await downloadResumable({
      destination,
      expected,
      fetch: this.fetchImpl,
      onProgress: (transferredBytes) =>
        this.options.onProgress({
          percent: Math.min(100, (transferredBytes / expected.size) * 100),
          totalBytes: expected.size,
          transferredBytes,
        }),
      url,
    });
  }

  /**
   * Electron's Windows updater reports no progress, so Pine puts the package
   * in a folder itself, built from a patch or downloaded, and has Squirrel
   * install it from there.
   */
  private async downloadWindowsUpdate(update: UpdateManifest): Promise<void> {
    const updater = this.options.windowsUpdater;
    if (!updater || !this.options.manifestUrl) {
      throw new Error("Windows updates are not configured");
    }
    const { workDirectory } = this.options;
    const folder = path.join(workDirectory, `pine-update-${update.version}`);
    const deltaFolder = path.join(workDirectory, "pine-update-patched");
    const delta = this.findDelta(update, MAX_INSTALLER_BYTES);
    await this.removeDownloadsExcept([folder, delta?.file]);

    if (delta?.packageName) {
      const { packageName } = delta;
      const file = path.join(deltaFolder, packageName);
      // Squirrel installs it as part of the attempt, so that a package it
      // refuses still leads to the full download.
      const installed = await this.buildFromDelta(
        delta,
        path.dirname(this.options.currentExecutable),
        file,
        async () => {
          const { size } = await stat(file);
          await writeFile(
            path.join(deltaFolder, "RELEASES"),
            `${await sha1Of(file)} ${packageName} ${size}`,
          );
          await this.runWindowsUpdater(updater, deltaFolder);
        },
      );
      if (installed) {
        this.windowsUpdateReady = true;
        await this.removeDownloadsExcept([]);
        return;
      }
    }

    const feedUrl = resolveWindowsFeedUrl(
      this.options.manifestUrl,
      this.options.arch,
    );
    const response = await this.fetchImpl(new URL("RELEASES", feedUrl), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`Update download failed with HTTP ${response.status}`);
    }
    const release = parseWindowsRelease(await response.text());
    if (!release) {
      throw new Error("The Windows update feed has no compatible release");
    }

    await this.downloadFile(
      new URL(release.name, feedUrl).href,
      path.join(folder, release.name),
      { algorithm: "sha1", digest: release.sha1, size: release.size },
    );
    await writeFile(path.join(folder, "RELEASES"), release.line);
    await this.runWindowsUpdater(updater, folder).catch((error: unknown) => {
      // Squirrel downloading for itself shows no progress but still updates.
      console.error("Installing the downloaded update failed.", error);
      return this.runWindowsUpdater(updater, feedUrl);
    });
    this.windowsUpdateReady = true;
    await this.removeDownloadsExcept([]);
  }

  /**
   * Has Squirrel install what `feed`, a folder or a URL, offers. Installing
   * from a folder that takes half an hour hangs; a download may be that slow.
   */
  private async runWindowsUpdater(
    updater: NonNullable<AppUpdaterOptions["windowsUpdater"]>,
    feed: string,
  ): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const timeout = /^https:/.test(feed)
        ? undefined
        : setTimeout(() => {
            cleanup();
            reject(new Error("Installing the Windows update timed out"));
          }, 30 * 60_000);
      const onError = (error: Error): void => {
        cleanup();
        reject(error);
      };
      const onUnavailable = (): void => {
        cleanup();
        reject(new Error("The Windows update feed has no compatible release"));
      };
      const onDownloaded = (): void => {
        cleanup();
        resolve();
      };
      const cleanup = (): void => {
        clearTimeout(timeout);
        updater.removeListener("error", onError);
        updater.removeListener("update-not-available", onUnavailable);
        updater.removeListener("update-downloaded", onDownloaded);
      };

      updater.on("error", onError);
      updater.once("update-not-available", onUnavailable);
      updater.once("update-downloaded", onDownloaded);
      updater.setFeedURL({ url: feed });
      updater.checkForUpdates();
    });
  }
}
