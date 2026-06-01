# SelfFill v0.1 Reference MVP

SelfFill is a framework-neutral semantic form protocol and reference implementation. It lets websites ask for meaning, not just raw inputs, while the user keeps control of their data in a local encrypted vault.

```html
<sf-form purpose="job_application" retention="not_stored">
  <sf-person-name required></sf-person-name>
  <sf-email required></sf-email>
  <sf-phone></sf-phone>
  <sf-address type="home"></sf-address>
  <sf-consent required></sf-consent>
</sf-form>
```

## What is included

- Native Custom Elements in `@selffill/elements`
- DOM/runtime protocol in `@selffill/runtime`
- Canonical field registry and lightweight schema validation in `@selffill/registry`
- Local-first encrypted IndexedDB vault in `@selffill/vault-local`
- Web Crypto helpers in `@selffill/crypto`
- Public protocol/types in `@selffill/spec`
- Vite demo app with job, medical, and school forms
- Vitest unit/component tests and Playwright demo-flow tests

## Quick start

```bash
npm install
npm run build
npm test
npm run dev
```

The demo app runs from `apps/demo` and includes buttons to unlock/seed the local vault, autofill semantic forms, submit payloads, and inspect local receipts.

## Protocol shape

SelfFill v0.1 is not a browser-registered protocol. It is a documented JSON, DOM event, and runtime contract:

- Elements dispatch `selffill:request-field`
- Forms dispatch `selffill:submit`
- Runtime dispatches `selffill:field-response`
- Runtime APIs include `requestFields`, `collectForm`, `submit`, and `registerVaultProvider`

See `packages/spec/src/index.ts` for canonical protocol types and `packages/runtime/src/index.ts` for the reference runtime.
