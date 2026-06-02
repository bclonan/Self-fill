# Framework Integration

SelfFill elements are native Custom Elements. Import them once, then use the tags from any framework.
They are styleless by default; attach a style pack or use CSS parts to match your design system.

For full copy-paste examples across basic HTML, custom styles, React, Vue, and AstroJS, see [Framework examples](framework-examples.md). For the RFC-level contract, see [RFC 0001](rfc-0001-selffill-v0.1.md).

## Vanilla

```ts
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";

createSelfFillRuntime({
  requester: window.location.origin,
  consentMode: "explicit",
  receipts: true
});
```

Attach styles explicitly:

```ts
import { applySelfFillStylePack, registerSelfFillStylePack } from "@selffill/elements";

registerSelfFillStylePack({
  name: "app",
  label: "Application",
  fieldCss: ":host { display: block; } [part~='field'] { display: grid; gap: 8px; }",
  formCss: ":host { display: block; } [part~='content'] { display: grid; gap: 12px; }"
});

applySelfFillStylePack("app");
```

```html
<sf-form purpose="contact_update">
  <sf-person-name required></sf-person-name>
  <sf-email required></sf-email>
  <sf-consent required></sf-consent>
</sf-form>
```

Native HTML controls can be mixed with custom elements:

```html
<sf-form purpose="profile_update">
  <section data-sf-context="profile-contact">
    <label>
      Email
      <input type="email" name="email" required />
    </label>
    <label>
      Home address
      <textarea data-sf-field="person.address.home"></textarea>
    </label>
  </section>
  <sf-consent required></sf-consent>
</sf-form>
```

Use adapter registration from `@selffill/registry` for design-system inputs that do not expose normal HTML value semantics.

## React

Import once in your app entrypoint:

```tsx
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";

createSelfFillRuntime({ requester: window.location.origin });
```

Use lowercase custom-element tags:

```tsx
export function ApplicationForm() {
  return (
    <sf-form purpose="job_application" retention="not_stored">
      <sf-person-name required />
      <sf-email required purpose="contact" />
      <sf-consent required />
    </sf-form>
  );
}
```

If TypeScript complains about JSX intrinsic elements, add:

```ts
declare namespace JSX {
  interface IntrinsicElements {
    "sf-form": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    "sf-person-name": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    "sf-email": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    "sf-consent": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
  }
}
```

## Vue

Tell Vue to treat `sf-*` tags as custom elements:

```ts
export default {
  compilerOptions: {
    isCustomElement: (tag: string) => tag.startsWith("sf-")
  }
};
```

Then use:

```vue
<template>
  <sf-form purpose="doctor_intake" retention="session_only">
    <sf-person-name required />
    <sf-date-of-birth required />
    <sf-consent required />
  </sf-form>
</template>
```

## AstroJS

Create a browser runtime component:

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

  void (async () => {
    await runtime.vaultProvider.unlock("local-user-password");
  })();

  window.selfFillRuntime = runtime;
</script>
```

Use SelfFill tags in an Astro page after loading the runtime component:

```astro
---
import SelfFillRuntime from "../components/SelfFillRuntime.astro";
---

<SelfFillRuntime />

<sf-form purpose="school_registration" retention="30_days" submit-to="/api/school">
  <sf-person-name label="Student name" required></sf-person-name>
  <sf-address type="current" required></sf-address>
  <input type="tel" data-sf-field="student.guardian.phone.primary">
  <sf-consent required></sf-consent>
</sf-form>
```

Astro can render SelfFill markup statically, but runtime initialization must happen in the browser.

## Svelte

Import once in the browser entrypoint:

```ts
import "@selffill/elements";
```

Use tags directly:

```svelte
<sf-form purpose="student_registration" retention="30_days">
  <sf-person-name required />
  <sf-address type="current" required />
  <sf-consent required />
</sf-form>
```

## Next.js

SelfFill uses browser APIs. Initialize it from a client component:

```tsx
"use client";

import "@selffill/elements";
import { useEffect } from "react";
import { createSelfFillRuntime } from "@selffill/runtime";

export function SelfFillRuntimeProvider() {
  useEffect(() => {
    const runtime = createSelfFillRuntime({
      requester: window.location.origin,
      consentMode: "explicit",
      receipts: true
    });

    return () => runtime.destroy();
  }, []);

  return null;
}
```

Render semantic forms only in client-rendered routes or after the provider is mounted.
