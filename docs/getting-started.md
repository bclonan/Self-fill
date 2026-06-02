# Getting Started

## Repository Setup

```bash
git clone <repo-url>
cd selffillv1
npm install
npm run typecheck
npm run build
npm test
npm run test:e2e
```

Run the demo:

```bash
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/).

## Local Demo Steps

1. Unlock the vault. The demo input defaults to `demo-password`.
2. Click `Seed demo data` to encrypt example values in the local vault.
3. Select a reference form tab.
4. Click `Fill from vault`.
5. Approve, edit, proof-only, or deny each requested field.
6. Submit the semantic payload.
7. Inspect JSON output and receipts.

The `Native HTML` tab demonstrates the adapter registry with regular HTML controls inside semantic blocks.
The style-pack selector demonstrates that SelfFill elements are unstyled until the app attaches a responsive pack.

## Add SelfFill To An Existing App

Install:

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

Initialize:

```ts
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

export const runtime = createSelfFillRuntime({
  requester: window.location.origin,
  vaultProvider: createLocalVaultProvider(),
  consentMode: "explicit",
  receipts: true
});
```

Use markup:

```html
<sf-form purpose="school_registration" retention="30_days">
  <sf-person-name label="Student name" required></sf-person-name>
  <sf-address type="current" required></sf-address>
  <sf-email label="Guardian email"></sf-email>
  <sf-consent required></sf-consent>
</sf-form>
```

For native controls, either add `data-sf-field` explicitly or rely on inference from `name`, `type`, `autocomplete`, and associated labels.

## Useful Scripts

- `npm run dev`: run the Vite demo server.
- `npm run preview`: preview the production demo build.
- `npm run typecheck`: TypeScript project-reference check.
- `npm run build`: build packages and demo.
- `npm test`: run unit and component tests.
- `npm run test:e2e`: run Playwright flows.
- `npm audit`: check dependency advisories.

## Troubleshooting

- If the vault says it is locked, unlock it before reading, writing, importing, or exporting fields.
- If Playwright cannot find a browser, run `npx playwright install chromium`.
- If a custom field shows a generic label, register it through `registerFieldDefinition`.
- If a form does not autofill, confirm the runtime is initialized once on the page and the semantic field exists in the vault.
