export interface IpfsLocator {
  cid: string;
  path: string[];
}

export interface IpfsGatewayAdapterConfig {
  gateways: string[];
  allowedCids?: string[];
  allowedMimeTypes?: string[];
  maxBytes?: number;
  timeoutMs?: number;
  allowHttpLocalhost?: boolean;
  fetchImpl?: typeof fetch;
}

export interface IpfsFetchResult {
  locator: IpfsLocator;
  gatewayUrl: string;
  contentType: string;
  bytes: Uint8Array;
}

export interface IpfsGatewayAdapter {
  resolve(input: string | IpfsLocator): Promise<IpfsFetchResult>;
  resolveText(input: string | IpfsLocator): Promise<string>;
  resolveJson<T = unknown>(input: string | IpfsLocator): Promise<T>;
}

const CID_V0_PATTERN = /^Qm[1-9A-HJ-NP-Za-km-z]{44}$/;
const CID_V1_BASE32_PATTERN = /^b[a-z2-7]{20,}$/;
const DEFAULT_ALLOWED_MIME_TYPES = [
  "application/json",
  "text/plain",
  "text/markdown",
  "application/octet-stream"
];
const DEFAULT_MAX_BYTES = 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 8000;

export function isValidIpfsCid(value: string): boolean {
  return CID_V0_PATTERN.test(value) || CID_V1_BASE32_PATTERN.test(value);
}

export function parseIpfsLocator(input: string): IpfsLocator {
  if (!input.startsWith("ipfs://")) {
    throw new Error("IPFS locator must start with ipfs://.");
  }

  const withoutScheme = input.slice("ipfs://".length);
  if (!withoutScheme || withoutScheme.includes("?") || withoutScheme.includes("#")) {
    throw new Error("IPFS locator must not include query strings or fragments.");
  }

  const segments = withoutScheme.split("/");
  const cid = segments.shift() ?? "";
  if (!isValidIpfsCid(cid)) {
    throw new Error("Invalid IPFS CID.");
  }

  return {
    cid,
    path: normalizeIpfsPath(segments)
  };
}

export function formatIpfsUri(locator: IpfsLocator): string {
  const normalized = normalizeIpfsLocator(locator);
  const path = normalized.path.length ? `/${normalized.path.map((segment) => encodeURIComponent(segment)).join("/")}` : "";
  return `ipfs://${normalized.cid}${path}`;
}

export function buildIpfsGatewayUrl(gateway: string, input: string | IpfsLocator, options: { allowHttpLocalhost?: boolean } = {}): string {
  const base = validateGatewayUrl(gateway, options.allowHttpLocalhost ?? false);
  const locator = normalizeIpfsLocator(input);
  const path = locator.path.map((segment) => encodeURIComponent(segment)).join("/");
  const suffix = path ? `/ipfs/${locator.cid}/${path}` : `/ipfs/${locator.cid}`;

  return new URL(suffix, base).toString();
}

export function createIpfsGatewayAdapter(config: IpfsGatewayAdapterConfig): IpfsGatewayAdapter {
  if (!config.gateways.length) {
    throw new Error("At least one IPFS gateway is required.");
  }

  const gateways = config.gateways.map((gateway) => validateGatewayUrl(gateway, config.allowHttpLocalhost ?? false));
  const allowedCids = config.allowedCids ? new Set(config.allowedCids) : undefined;
  const allowedMimeTypes = new Set((config.allowedMimeTypes ?? DEFAULT_ALLOWED_MIME_TYPES).map(normalizeConfiguredMimeType));
  const maxBytes = config.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = config.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required for IPFS gateway resolution.");
  }
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new Error("maxBytes must be a positive number.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("timeoutMs must be a positive number.");
  }

  return {
    async resolve(input: string | IpfsLocator) {
      const locator = normalizeIpfsLocator(input);
      if (allowedCids && !allowedCids.has(locator.cid)) {
        throw new Error("CID is not in the allowed IPFS CID list.");
      }

      let lastError: unknown;
      for (const gateway of gateways) {
        const gatewayUrl = buildIpfsGatewayUrl(gateway.toString(), locator, {
          allowHttpLocalhost: config.allowHttpLocalhost
        });

        try {
          const response = await fetchWithTimeout(fetchImpl, gatewayUrl, timeoutMs);
          if (!response.ok) {
            throw new Error(`IPFS gateway returned HTTP ${response.status}.`);
          }

          const contentType = normalizeMimeType(response.headers.get("content-type"));
          if (!isAllowedMimeType(contentType, allowedMimeTypes)) {
            throw new Error(`IPFS content type is not allowed: ${contentType || "unknown"}.`);
          }

          const bytes = await readBoundedResponse(response, maxBytes);
          return {
            locator,
            gatewayUrl,
            contentType,
            bytes
          };
        } catch (error) {
          lastError = error;
        }
      }

      throw new Error("Unable to resolve IPFS content from configured gateways.", {
        cause: lastError
      });
    },
    async resolveText(input: string | IpfsLocator) {
      const result = await this.resolve(input);
      return new TextDecoder().decode(result.bytes);
    },
    async resolveJson<T = unknown>(input: string | IpfsLocator) {
      const result = await this.resolve(input);
      if (!isAllowedMimeType(result.contentType, new Set(["application/json"]))) {
        throw new Error("IPFS JSON resolution requires application/json content.");
      }

      return JSON.parse(new TextDecoder().decode(result.bytes)) as T;
    }
  };
}

function normalizeIpfsLocator(input: string | IpfsLocator): IpfsLocator {
  const locator = typeof input === "string" ? parseIpfsLocator(input) : input;
  if (!isValidIpfsCid(locator.cid)) {
    throw new Error("Invalid IPFS CID.");
  }

  return {
    cid: locator.cid,
    path: normalizeIpfsPath(locator.path)
  };
}

function normalizeIpfsPath(segments: string[]): string[] {
  const normalized: string[] = [];
  for (const segment of segments) {
    if (!segment) {
      continue;
    }

    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new Error("Invalid IPFS path encoding.");
    }

    if (
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      decoded.includes("\0")
    ) {
      throw new Error("Unsafe IPFS path segment.");
    }

    normalized.push(decoded);
  }

  return normalized;
}

function validateGatewayUrl(value: string, allowHttpLocalhost: boolean): URL {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("IPFS gateway URL must not include credentials, query strings, or fragments.");
  }

  const isHttps = url.protocol === "https:";
  const isLocalHttp = allowHttpLocalhost && url.protocol === "http:" && isLocalHostname(url.hostname);
  if (!isHttps && !isLocalHttp) {
    throw new Error("IPFS gateway URL must use HTTPS unless localhost HTTP is explicitly allowed.");
  }

  if (!url.pathname.endsWith("/")) {
    url.pathname = `${url.pathname}/`;
  }

  return url;
}

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

async function fetchWithTimeout(fetchImpl: typeof fetch, url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      credentials: "omit",
      method: "GET",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function readBoundedResponse(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > maxBytes) {
    throw new Error("IPFS response exceeds the configured size limit.");
  }

  if (!response.body || typeof response.body.getReader !== "function") {
    throw new Error("IPFS response streaming is required for bounded reads.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("IPFS response exceeds the configured size limit.");
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function normalizeMimeType(contentType: string | null): string {
  return contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
}

function normalizeConfiguredMimeType(contentType: string): string {
  return contentType.split(";")[0]?.trim().toLowerCase() ?? "";
}

function isAllowedMimeType(contentType: string, allowedMimeTypes: Set<string>): boolean {
  if (!contentType) {
    return false;
  }

  return allowedMimeTypes.has(contentType);
}
