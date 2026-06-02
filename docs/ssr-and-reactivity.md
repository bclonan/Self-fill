# SSR And Reactivity

SelfFill v0.1 is safe to import from server-side rendering runtimes. The Custom Elements package guards browser-only globals, so Node, Astro SSR, Next.js SSR, Nuxt SSR, and static prerender steps can import package symbols without requiring `window`, `document`, `HTMLElement`, or `customElements`.

## SSR Contract

Server-safe:

- importing `@selffill/elements`.
- importing `@selffill/runtime`.
- importing `@selffill/registry`.
- rendering SelfFill tags as HTML strings.
- registering field definitions.
- registering style-pack metadata.

Client-only:

- defining browser Custom Elements.
- creating a visual runtime attached to `document`.
- unlocking IndexedDB vault storage.
- requesting fields from the vault.
- opening consent UI.
- applying document CSS from a style pack.

`defineSelfFillElements()` returns `false` when `customElements` or `HTMLElement` is unavailable. In the browser it defines any missing SelfFill tags and returns `true`.

```ts
import { defineSelfFillElements } from "@selffill/elements";

if (typeof window !== "undefined") {
  defineSelfFillElements();
}
```

The package also calls `defineSelfFillElements()` on import. On the server that call is a no-op.

## SSR Markup

SelfFill tags can be rendered by SSR like normal HTML:

```html
<sf-form purpose="job_application" retention="30_days">
  <sf-person-name label="Legal name" required></sf-person-name>
  <sf-email
    label="Work email"
    helptext="Use an inbox where the hiring team can reach you."
    validation-message="Enter a valid work email."
    required
  ></sf-email>
  <sf-consent required></sf-consent>
</sf-form>
```

Before hydration, these are inert custom-element tags. After the client bundle imports `@selffill/elements`, the browser upgrades them and renders shadow controls.

## Client Runtime

Initialize the runtime only in the browser:

```ts
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

export function mountSelfFill() {
  if (typeof window === "undefined") {
    return undefined;
  }

  return createSelfFillRuntime({
    requester: window.location.origin,
    vaultProvider: createLocalVaultProvider(),
    consentMode: "explicit",
    receipts: true
  });
}
```

## React Or Next.js

```tsx
"use client";

import "@selffill/elements";
import { useEffect } from "react";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

export function SelfFillProvider() {
  useEffect(() => {
    const runtime = createSelfFillRuntime({
      requester: window.location.origin,
      vaultProvider: createLocalVaultProvider(),
      consentMode: "explicit",
      receipts: true
    });

    return () => runtime.destroy();
  }, []);

  return null;
}
```

SelfFill markup can be server-rendered, but the provider must be a client component.

## AstroJS

```astro
<script>
  import "@selffill/elements";
  import { createSelfFillRuntime } from "@selffill/runtime";
  import { createLocalVaultProvider } from "@selffill/vault-local";

  const runtime = createSelfFillRuntime({
    requester: window.location.origin,
    vaultProvider: createLocalVaultProvider(),
    consentMode: "explicit",
    receipts: true
  });

  window.selfFillRuntime = runtime;
</script>
```

Astro can prerender the tags. The script upgrades them in the browser.

## Vue Or Nuxt

Configure Vue to treat `sf-*` tags as custom elements. For Nuxt or SSR builds, import SelfFill from a client-only plugin:

```ts
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

export default defineNuxtPlugin(() => {
  const runtime = createSelfFillRuntime({
    requester: window.location.origin,
    vaultProvider: createLocalVaultProvider(),
    consentMode: "explicit",
    receipts: true
  });

  return {
    provide: {
      selfFill: runtime
    }
  };
});
```

Use a `.client.ts` plugin file in Nuxt so vault and consent behavior only run in the browser.

## Reactive Behavior

SelfFill fields are reactive to:

- `value`
- `checked`
- `required`
- `disabled`
- `readonly`
- `label`
- `aria-label`
- `helptext`
- `help-text`
- `warning`
- `warning-text`
- `validation-message`
- `invalid-message`
- `no-default-warning`
- `purpose`
- `retention`
- `semantic`
- `type`
- `sensitivity`
- slotted label, help, and warning content.

SelfFill forms are reactive to:

- `purpose`
- `retention`
- `submit-to`
- `label`
- `helptext`
- `help-text`
- slotted title and help content.

When these values change after mount, the shadow UI rerenders and validation state is resynced.

## Generic Field Input Kinds

`<sf-field>` supports reusable input kinds through `type`, `input`, or `input-kind`:

```html
<sf-field semantic="person.email.primary" type="email" required></sf-field>
<sf-field semantic="consent.user.approval" type="checkbox" required></sf-field>
<sf-field semantic="person.address.home" input-kind="textarea"></sf-field>
```

Named elements keep their fixed control behavior. For example, `<sf-address type="current">` uses `type` to select `person.address.current`, not to switch the control away from a textarea.

## Edge Cases

SSR import without browser globals:

`@selffill/elements` imports safely and element definition no-ops.

Double registration:

`defineSelfFillElements()` checks existing tags before defining them.

Hydration order:

Server-rendered tags are inert until the client imports `@selffill/elements`.

Slot changes:

Label, help, and warning slots update rendered ARIA labels, descriptions, and serialized metadata after mount.

Unknown generic field type:

Unknown `type`, `input`, or `input-kind` values fall back to text.

File inputs:

Native file inputs serialize metadata only and are never programmatically filled.

Locked vault:

The runtime denies field values and skips receipt writes.

Missing vault values:

Missing values produce denied decisions with reasons.

Repeated fields:

Repeated fields are preserved in `fieldEntries`; `fields` remains a convenience map.

Mobile:

Style packs and demo flows are verified against desktop Chromium and a Pixel 5 profile.

