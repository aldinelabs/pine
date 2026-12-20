import { isIP } from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "metadata.google",
  "instance-data.ec2.internal",
  "host.docker.internal",
  "kubernetes.default.svc",
]);

export function invalidWebRequest(message: string): never {
  throw new Error(`Invalid web request: ${message}`);
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }
  const [first, second] = parts;
  return (
    first === 0 ||
    first === 10 ||
    (first === 100 && second >= 64 && second <= 127) ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 198 && second >= 18 && second <= 19)
  );
}

function isPrivateIpv6(hostname: string): boolean {
  const normalized = hostname
    .toLowerCase()
    .replace(/^\[/u, "")
    .replace(/\]$/u, "");
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (/^fe[89ab]/u.test(normalized)) return true;
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice("::ffff:".length);
    if (isPrivateIpv4(mapped) || isPrivateIpv4(mapped.replace(/:/gu, "."))) {
      return true;
    }
    const mappedParts = mapped.split(":");
    if (
      mappedParts.length !== 2 ||
      mappedParts.some((part) => !/^[\da-f]{1,4}$/u.test(part))
    ) {
      return false;
    }
    const high = Number.parseInt(mappedParts[0], 16);
    const low = Number.parseInt(mappedParts[1], 16);
    return isPrivateIpv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname
    .toLowerCase()
    .replace(/^\[/u, "")
    .replace(/\]$/u, "")
    .replace(/\.$/u, "");
  return (
    BLOCKED_HOSTNAMES.has(normalized) ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    (isIP(normalized) === 4 && isPrivateIpv4(normalized)) ||
    (isIP(normalized) === 6 && isPrivateIpv6(normalized))
  );
}

/** Validate URLs before forwarding them to a remote service. */
export function validatePublicUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 16_384)
    invalidWebRequest("URL is empty or too long");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    invalidWebRequest("URL is not valid");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    invalidWebRequest("URL must use http or https");
  }
  if (parsed.username || parsed.password) {
    invalidWebRequest("URL credentials are not allowed");
  }
  if (isBlockedHostname(parsed.hostname)) {
    invalidWebRequest("private, local, or metadata hosts are not allowed");
  }
  return parsed.toString();
}

/** Normalize a domain restriction to a single public hostname. */
export function validatePublicDomain(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 253 || trimmed.includes("*")) {
    invalidWebRequest("domain restrictions must contain a hostname");
  }
  let parsed: URL;
  try {
    parsed = new URL(`https://${trimmed}`);
  } catch {
    invalidWebRequest("domain restriction is not valid");
  }
  if (
    parsed.hostname !== trimmed ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash ||
    parsed.username ||
    parsed.password ||
    parsed.port
  ) {
    invalidWebRequest(
      "domain restrictions cannot contain a path, port, or credentials",
    );
  }
  if (isBlockedHostname(parsed.hostname)) {
    invalidWebRequest("private or local domain restrictions are not allowed");
  }
  return parsed.hostname;
}
