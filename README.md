# SelfFill v0.1 Reference Platform

SelfFill is a framework-neutral semantic form protocol and reference implementation. It lets a site request meaning-based fields while the user keeps the source data in a local encrypted vault.

Core SelfFill elements are styleless by default. Applications attach presentation through style-pack adapters, CSS `part`s, or normal page CSS for native controls.
Fields include accessible labels, help text, warnings, required state, invalid state, and live validation messages by default. Labels, help text, warnings, validation messages, and form titles can be passed as attributes, properties, or named slots.
The elements package is SSR-safe to import; browser registration no-ops until `HTMLElement` and `customElements` are available.

```html
<sf-form purpose="job_application" retention="not_stored">
  <sf-person-name required></sf-person-name>
  <sf-email required purpose="contact"></sf-email>
  <sf-phone purpose="recruiter_contact"></sf-phone>
  <sf-address type="home"></sf-address>
  <sf-consent required></sf-consent>
</sf-form>
```

## Packages

- `@selffill/spec`: protocol constants, event names, and TypeScript types.
- `@selffill/registry`: canonical semantic field registry, validation, masking, and extension APIs.
- `@selffill/crypto`: Web Crypto helpers for vault encryption and receipt signatures.
- `@selffill/vault-local`: local-first IndexedDB vault plus an in-memory test provider.
- `@selffill/runtime`: request/consent/receipt/submission orchestration.
- `@selffill/elements`: native Custom Elements that work in any frontend framework.
- `@selffill/ipfs`: optional read-only IPFS gateway adapter for public manifests, schemas, docs, or encrypted backup references.
- `@selffill/demo`: Vite reference console with job, medical, and school flows.

## Requirements

- Node.js 22 or newer.
- npm 10 or newer.
- Chromium for Playwright e2e tests. The installed `@playwright/test` package manages this locally.

## Install And Run

```bash
npm install
npm run typecheck
npm run build
npm test
npm run test:e2e
npm run dev
```

Open the demo at [http://127.0.0.1:5173/](http://127.0.0.1:5173/).

## Demo Workflow

1. Unlock the local vault with the default demo password or your own password.
2. Seed demo data or edit individual vault fields in the `Vault fields` panel.
3. Choose the Job, Medical, School, or Native HTML reference form.
4. Click `Fill from vault`.
5. Review the consent modal and approve, edit, proof-only, or deny each field.
6. Click `Submit semantic payload`.
7. Inspect the protocol output and local receipts.
8. Use `Export` and `Import` in the Backup panel to move the local vault data.

The `Native HTML` tab shows the adapter path: normal `input`, `textarea`, `select`, and checkbox controls can participate when they use `semantic`, `data-sf-field`, a known `name`, or an inferred HTML input type.
The `Style pack` selector shows that the demo is attaching presentation separately from the framework core.

## Use In A Site

Install the packages:

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

Initialize the runtime once:

```ts
import "@selffill/elements";
import { applySelfFillStylePack, registerSelfFillStylePack } from "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

registerSelfFillStylePack({
  name: "app",
  label: "Application",
  fieldCss: ":host { display: block; } [part~='control'] { display: grid; gap: 8px; }",
  formCss: ":host { display: block; } [part~='content'] { display: grid; gap: 12px; }"
});
applySelfFillStylePack("app");

const runtime = createSelfFillRuntime({
  requester: window.location.origin,
  vaultProvider: createLocalVaultProvider(),
  consentMode: "explicit",
  receipts: true,
  submitter: async (payload) => {
    // Replace this with your own explicit network submission adapter.
    return {
      ok: true,
      payload,
      submittedAt: new Date().toISOString(),
      destination: payload.submitTo
    };
  }
});

await runtime.vaultProvider.unlock("user-password");
```

Author semantic markup:

```html
<sf-form
  purpose="rental_application"
  retention="30_days"
  submit-to="https://api.example.com/applications"
>
  <sf-person-name required></sf-person-name>
  <sf-email required></sf-email>
  <sf-address type="current" required></sf-address>
  <sf-field semantic="finance.income.annual.estimated"></sf-field>
  <sf-consent required></sf-consent>
</sf-form>
```

Native controls also work:

```html
<sf-form purpose="profile_update" retention="session_only">
  <section data-sf-context="profile" data-sf-purpose="contact_update">
    <label>
      Email
      <input type="email" name="email" required />
    </label>
    <label>
      Address
      <textarea data-sf-field="person.address.home"></textarea>
    </label>
  </section>
</sf-form>
```

## Extend The Field Registry

```ts
import { registerFieldDefinition } from "@selffill/registry";

registerFieldDefinition({
  field: "business.tax.ein",
  label: "Employer identification number",
  description: "US employer identification number.",
  schemaId: "SelfFill.BusinessEin.v1",
  schema: { type: "string", minLength: 9 },
  sensitivity: "high",
  validation: { kind: "string", minLength: 9 }
});
```

Then use it with the generic field element:

```html
<sf-field semantic="business.tax.ein" required></sf-field>
```

## Verification Commands

```bash
npm run typecheck   # TypeScript project references
npm run build       # Build all packages and the demo app
npm test            # Vitest unit/component tests
npm run test:e2e    # Playwright demo-flow tests on desktop and Pixel 5 mobile
npm audit           # Dependency advisory check
```

The e2e suite includes a narrow mobile overflow check and runs all reference flows against a Pixel 5 profile.

## Documentation

- [Getting started](docs/getting-started.md)
- [RFC 0001: SelfFill Semantic Form Protocol v0.1](docs/rfc-0001-selffill-v0.1.md)
- [Protocol v0.1](docs/protocol.md)
- [Full specification](docs/full-specification.md)
- [Accessibility](docs/accessibility.md)
- [SSR and reactivity](docs/ssr-and-reactivity.md)
- [HTML adapters](docs/html-adapters.md)
- [Style packs](docs/style-packs.md)
- [IPFS support](docs/ipfs.md)
- [Framework integration](docs/framework-integration.md)
- [Framework examples](docs/framework-examples.md)
- [Security and privacy](docs/security-and-privacy.md)
- [Deployment](docs/deployment.md)

## Current Boundaries

SelfFill v0.1 is a reference platform, not a registered browser or IETF protocol. It deliberately uses Custom Elements, DOM events, TypeScript interfaces, and explicit runtime adapters so it works on existing web platforms today. Browser extensions, `selffill://`, cloud sync, AI form conversion, derived proofs, and zero-knowledge proofs are reserved for later versions.
