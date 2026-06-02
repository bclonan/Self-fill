# IPFS Support

SelfFill v0.1 includes optional IPFS support through `@selffill/ipfs`.

This package is a read-only gateway adapter for resolving public, content-addressed artifacts such as documentation, registry manifests, JSON schemas, or encrypted backup references. It is not part of the core field request protocol and it is not enabled by default.

## Security Boundary

IPFS content is public and persistent once published through normal public networks. SelfFill applications must treat IPFS as untrusted remote input.

Do not publish these values to public IPFS:

- Plaintext vault fields.
- Plaintext form payloads.
- Plaintext consent decisions.
- Plaintext local receipts.
- Vault passwords, key material, salts, nonces, or recovery secrets.
- Medical, identity, financial, government, biometric, or child data.

Acceptable v0.1 uses:

- Public documentation snapshots.
- Public semantic registry manifests.
- Public JSON schemas.
- Signed release metadata.
- Encrypted backup blobs where encryption happens before IPFS publication and keys are never stored with the blob.

SelfFill cannot make IPFS "entirely secure" for every use. The reference adapter makes narrow, safe defaults available and rejects risky inputs by default.

## Adapter Defaults

`createIpfsGatewayAdapter` applies these controls:

- HTTPS gateways only.
- HTTP is allowed only for explicit localhost development.
- No gateway credentials, query strings, or fragments.
- `ipfs://` locators only.
- CIDv0 and base32 CIDv1 shape validation.
- Optional CID allowlists.
- Safe path segment normalization.
- No locator query strings or fragments.
- No redirects.
- Response timeout.
- Maximum response byte limit.
- MIME type allowlist.
- Bounded streaming reads.
- Fetch implementation injection for tests and hardened runtimes.

The default MIME allowlist is:

```txt
application/json
text/plain
text/markdown
application/octet-stream
```

The default response size limit is 1 MiB.

## Install

```bash
npm install @selffill/ipfs
```

## Resolve A Public Manifest

```ts
import { createIpfsGatewayAdapter } from "@selffill/ipfs";

const ipfs = createIpfsGatewayAdapter({
  gateways: ["https://ipfs.example.com"],
  allowedCids: ["bafybeigdyrzt5a3q4um7m7q5k4ks4hpae3k53q6xqlq7v7kqg5qj4qkqju"],
  allowedMimeTypes: ["application/json"],
  maxBytes: 64 * 1024,
  timeoutMs: 5000
});

const manifest = await ipfs.resolveJson<{ name: string; version: string }>(
  "ipfs://bafybeigdyrzt5a3q4um7m7q5k4ks4hpae3k53q6xqlq7v7kqg5qj4qkqju/manifest.json"
);
```

## Resolve Text

```ts
const markdown = await ipfs.resolveText(
  "ipfs://bafybeigdyrzt5a3q4um7m7q5k4ks4hpae3k53q6xqlq7v7kqg5qj4qkqju/docs/protocol.md"
);
```

## Local Development Gateway

HTTP gateways are rejected by default. For a local node during development, opt in explicitly:

```ts
const localIpfs = createIpfsGatewayAdapter({
  gateways: ["http://127.0.0.1:8080"],
  allowHttpLocalhost: true
});
```

Do not ship `allowHttpLocalhost: true` in production code.

## Encrypted Backup Pattern

SelfFill encrypted backups may be stored on IPFS only after encryption is complete.

Recommended flow:

1. Unlock the vault locally.
2. Export the encrypted backup object.
3. Encrypt the backup again with a backup-specific key if it will leave the device.
4. Upload only the encrypted blob.
5. Store the CID separately from the decryption key.
6. On import, resolve by CID, verify expected size and content type, decrypt locally, then call `importBackup`.

Never store the backup password or key next to the CID.

## Gateway Policy

Production applications should use a gateway policy:

- Use a gateway operator you trust, or run your own gateway.
- Pin and audit the exact CID values expected by the application.
- Prefer CID allowlists for app-controlled documents and manifests.
- Keep `maxBytes` close to the expected artifact size.
- Keep `allowedMimeTypes` as small as possible.
- Treat resolved JSON as untrusted and validate it before use.
- Do not execute scripts or HTML resolved from IPFS.

## SSR

`@selffill/ipfs` is safe to import in SSR runtimes. It does not touch browser globals at import time. Actual resolution requires a `fetch` implementation, either from the runtime environment or passed as `fetchImpl`.

## Test Coverage

The reference tests cover:

- CID validation.
- Locator parsing and formatting.
- Unsafe path rejection.
- Gateway URL validation.
- CID allowlists.
- JSON resolution.
- MIME rejection.
- Oversized response rejection.
