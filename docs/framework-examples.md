# Framework Examples

This page is a quick integration guide for common frontend stacks. The normative contract is defined in [RFC 0001](rfc-0001-selffill-v0.1.md).

SelfFill uses native Custom Elements, DOM events, and runtime adapters, so the same semantic tags work across frameworks.

## Basic HTML

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

```ts
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

const runtime = createSelfFillRuntime({
  requester: window.location.origin,
  vaultProvider: createLocalVaultProvider(),
  consentMode: "explicit",
  receipts: true
});

await runtime.vaultProvider.unlock("local-user-password");
```

```html
<sf-form purpose="job_application" retention="30_days">
  <sf-person-name
    label="Legal name"
    helptext="Use the name you want associated with this application."
    required
  ></sf-person-name>
  <sf-email
    label="Work email"
    helptext="Use the inbox where the hiring team can reach you."
    validation-message="Enter a valid work email."
    required
  ></sf-email>
  <sf-phone></sf-phone>

  <section data-sf-context="preferences">
    <label>
      Preferred shift
      <select name="preferred_shift" data-sf-field="job.preference.shift">
        <option value="morning">Morning</option>
        <option value="evening">Evening</option>
      </select>
    </label>
  </section>

  <sf-consent required></sf-consent>
</sf-form>
```

Use slots when label, help, or warning content needs markup:

```html
<sf-email required>
  <span slot="label">Work email <strong>required</strong></span>
  <span slot="help">Use an inbox you check daily.</span>
  <span slot="warning">This is shared only after consent review.</span>
</sf-email>
```

## Apply Your Own Styles

Use CSS parts for lightweight page-level styling:

```css
sf-form::part(content) {
  display: grid;
  gap: 16px;
}

sf-form::part(actions) {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

sf-email::part(input),
sf-person-name::part(input),
sf-phone::part(input) {
  width: 100%;
  box-sizing: border-box;
  min-height: 42px;
  border: 1px solid #9aa7b8;
  border-radius: 6px;
  padding: 8px 10px;
}

@media (max-width: 560px) {
  sf-form::part(actions),
  sf-form::part(button) {
    width: 100%;
  }
}
```

Use a style pack when styling should be reusable across an app:

```ts
import {
  applySelfFillStylePack,
  registerSelfFillStylePack
} from "@selffill/elements";

registerSelfFillStylePack({
  name: "app",
  label: "Application",
  fieldCss: `
    :host { display: block; }
    [part~="field"] { display: grid; gap: 6px; }
    [part~="control"] {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
    }
    [part~="input"],
    [part~="textarea"] {
      width: 100%;
      box-sizing: border-box;
      min-height: 42px;
      border: 1px solid #9aa7b8;
      border-radius: 6px;
      padding: 8px 10px;
    }
    @media (max-width: 560px) {
      [part~="control"] { grid-template-columns: 1fr; }
      [part~="button"] { width: 100%; }
    }
  `,
  formCss: `
    :host { display: block; }
    [part~="content"] { display: grid; gap: 16px; }
    [part~="actions"] {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 18px;
    }
  `
});

applySelfFillStylePack("app");
```

## React

Initialize SelfFill once:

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

Add JSX typings:

```ts
import type React from "react";

type SelfFillProps = React.DetailedHTMLProps<
  React.HTMLAttributes<HTMLElement>,
  HTMLElement
> & {
  purpose?: string;
  retention?: string;
  semantic?: string;
  type?: string;
  label?: string;
  helptext?: string;
  "help-text"?: string;
  warning?: string;
  "warning-text"?: string;
  "validation-message"?: string;
  "invalid-message"?: string;
  required?: boolean | string;
  "submit-to"?: string;
  "data-sf-field"?: string;
  "data-sf-context"?: string;
};

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "sf-form": SelfFillProps;
      "sf-field": SelfFillProps;
      "sf-person-name": SelfFillProps;
      "sf-email": SelfFillProps;
      "sf-phone": SelfFillProps;
      "sf-address": SelfFillProps;
      "sf-date-of-birth": SelfFillProps;
      "sf-consent": SelfFillProps;
    }
  }
}
```

Use the tags in JSX:

```tsx
import { useEffect } from "react";
import { runtime } from "./selffill";

export function JobApplicationForm() {
  useEffect(() => {
    void runtime.vaultProvider.unlock("local-user-password");
  }, []);

  return (
    <sf-form purpose="job_application" retention="30_days" submit-to="/api/jobs">
      <sf-person-name label="Legal name" helptext="Use your application name." required />
      <sf-email
        label="Work email"
        helptext="Use the inbox where the hiring team can reach you."
        validation-message="Enter a valid work email."
        required
      />
      <sf-phone />
      <sf-consent required />
    </sf-form>
  );
}
```

## Vue

Configure custom elements:

```ts
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith("sf-")
        }
      }
    })
  ]
});
```

Initialize SelfFill:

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

Use the elements:

```vue
<script setup lang="ts">
import { onMounted } from "vue";
import { runtime } from "../selffill";

onMounted(async () => {
  await runtime.vaultProvider.unlock("local-user-password");
});
</script>

<template>
  <sf-form purpose="medical_intake" retention="session_only">
    <sf-person-name label="Patient name" helptext="Use the name on the appointment." required />
    <sf-date-of-birth
      helptext="Use ISO format if entering manually."
      warning="Birth date is sensitive identity data."
      required
    />
    <input data-sf-field="health.insurance.card" required>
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

Use it from a page:

```astro
---
import SelfFillRuntime from "../components/SelfFillRuntime.astro";
---

<SelfFillRuntime />

<main>
  <sf-form purpose="school_registration" retention="30_days" submit-to="/api/school">
    <sf-person-name
      label="Student name"
      helptext="Use the student's enrollment name."
      required
    ></sf-person-name>
    <sf-address
      type="current"
      warning="Current address is used for residency review."
      required
    ></sf-address>
    <input type="tel" data-sf-field="student.guardian.phone.primary">
    <sf-consent required></sf-consent>
  </sf-form>
</main>
```

Astro can render the markup statically. The runtime and custom-element definitions must still load in the browser.
