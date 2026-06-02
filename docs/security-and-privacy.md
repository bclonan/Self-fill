# Security And Privacy

## v0.1 Baseline

- Vault data is local-first.
- Browser storage uses IndexedDB when available.
- Field values are encrypted with AES-GCM.
- Vault keys are derived from a password using PBKDF2-SHA256.
- The runtime asks for explicit consent by default.
- Receipts are stored locally and chained with SHA-256 markers.
- The reference runtime does not send data over the network unless the host app provides an explicit submit adapter.
- Optional IPFS support is read-only by default and must not be used for plaintext vault fields, form payloads, decisions, or receipts.

## Data Flow

1. A semantic field or form dispatches `selffill:request-field`.
2. The runtime reads requested fields from the unlocked vault.
3. The consent modal lets the user approve, edit, proof-only, or deny.
4. The runtime returns approved fields to the requesting element.
5. A receipt is written locally if receipts are enabled.
6. On form submission, the runtime emits a submit result from the configured submit adapter.

## What This Does Not Claim Yet

- No remote sync or recovery service.
- No browser extension isolation.
- No hardware-backed key storage.
- No zero-knowledge proofs.
- No external receipt notarization.
- No formal standard registration.
- No guarantee that public IPFS content can be deleted after publication.

## Production Guidance

- Require HTTPS outside local development.
- Use a strong password or replace the vault provider with a passkey-backed provider.
- Provide a submit adapter only where network submission is expected and reviewed.
- Avoid requesting restricted fields unless the business purpose requires them.
- Prefer `proof_only` or derived claims when raw values are unnecessary.
- Treat receipts as user-local audit records, not as legal non-repudiation.
- Add CSP, dependency review, and browser compatibility checks before public deployment.

## IPFS Security

`@selffill/ipfs` resolves content-addressed artifacts through configured gateways. It is optional and not part of the core consent or vault protocol.

Use IPFS only for public docs, public schema manifests, signed release metadata, or encrypted backup blobs. Do not publish plaintext vault values, form payloads, consent decisions, receipts, passwords, key material, salts, nonces, or recovery secrets to public IPFS.

The reference adapter rejects HTTP gateways unless localhost HTTP is explicitly enabled for development, rejects credentials and URL fragments, validates CID shapes, normalizes path segments, rejects redirects, enforces MIME allowlists, enforces byte limits, and supports CID allowlists.

Treat resolved IPFS content as untrusted remote input. Validate JSON schemas, keep byte limits narrow, pin expected CIDs, and never execute HTML or scripts resolved from IPFS.
