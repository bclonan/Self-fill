import type { SelfFillSignature } from "@selffill/spec";

export interface EncryptedPayload {
  alg: "AES-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

const DEFAULT_ITERATIONS = 150_000;

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  getCrypto().getRandomValues(bytes);
  return bytes;
}

export function createSalt(): string {
  return toBase64Url(randomBytes(16));
}

export async function deriveVaultKey(
  password: string,
  salt: string,
  iterations = DEFAULT_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getCrypto().subtle;
  const material = await subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: toArrayBuffer(fromBase64Url(salt)),
      iterations
    },
    material,
    {
      name: "AES-GCM",
      length: 256
    },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptJson(
  value: unknown,
  key: CryptoKey,
  salt: string,
  iterations = DEFAULT_ITERATIONS
): Promise<EncryptedPayload> {
  const iv = randomBytes(12);
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = await getCrypto().subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(encoded)
  );

  return {
    alg: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iterations,
    salt,
    iv: toBase64Url(iv),
    ciphertext: toBase64Url(new Uint8Array(ciphertext))
  };
}

export async function decryptJson<T = unknown>(payload: EncryptedPayload, key: CryptoKey): Promise<T> {
  const plaintext = await getCrypto().subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(fromBase64Url(payload.iv)) },
    key,
    toArrayBuffer(fromBase64Url(payload.ciphertext))
  );

  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export async function sha256Base64Url(value: string): Promise<string> {
  const digest = await getCrypto().subtle.digest("SHA-256", toArrayBuffer(new TextEncoder().encode(value)));
  return toBase64Url(new Uint8Array(digest));
}

export async function createReceiptSignature(
  receiptBody: Record<string, unknown>,
  previous?: string
): Promise<SelfFillSignature> {
  const signedAt = new Date().toISOString();
  const value = await sha256Base64Url(stableStringify({ previous, receiptBody, signedAt }));

  return {
    alg: "sha256-chain",
    value: `sha256:${value}`,
    signedAt,
    previous
  };
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/u, "");
}

export function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, sortValue(entry)])
    );
  }

  return value;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function getCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error("SelfFill crypto requires Web Crypto.");
  }

  return globalThis.crypto;
}
