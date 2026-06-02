# RFC 0001: SelfFill Semantic Form Protocol v0.1

Status: Draft Reference RFC

Version: 0.1.0

Date: 2026-06-02

Intended audience: browser application developers, framework authors, design-system teams, privacy engineers, and implementers of local user-owned data vaults.

## 1. Abstract

SelfFill defines a framework-neutral semantic form protocol for requesting, validating, sharing, and auditing user-owned form data on the web.

SelfFill v0.1 is intentionally implemented with existing web platform primitives. It does not require a browser extension, a registered URL scheme, browser standard changes, or a framework dependency. It uses native Custom Elements, DOM events, TypeScript contracts, semantic field metadata, adapter-driven form discovery, explicit consent, local encrypted vault storage, and local audit receipts.

This RFC defines the SelfFill v0.1 architecture, data model, DOM event protocol, runtime API, semantic HTML element model, native HTML adapter model, style-pack model, security considerations, conformance requirements, and integration examples for basic HTML, custom styles, React, Vue, and AstroJS.

## 2. Status Of This Memo

This document is a project RFC for the SelfFill v0.1 reference platform. It is not an IETF RFC, W3C Recommendation, WHATWG standard, browser API proposal, registered protocol handler, or legal compliance certification.

SelfFill v0.1 treats "protocol" as a documented JSON, DOM, runtime, and adapter contract that works in browsers today.

Future versions may propose browser-extension bridges, a `selffill://` scheme, cloud sync, derived proofs, or zero-knowledge proofs. Those features are not part of v0.1 conformance.

## 3. Conventions

The key words "MUST", "MUST NOT", "REQUIRED", "SHOULD", "SHOULD NOT", "MAY", and "OPTIONAL" are used in their ordinary RFC sense.

All examples use TypeScript where runtime code is shown. Equivalent JavaScript is valid when type annotations are removed.

## 4. Goals

SelfFill v0.1 has these goals:

- Let websites request meaning-based fields, not just name-based form inputs.
- Let users keep source data in a local vault controlled by the user.
- Let every standard HTML form control participate through adapters.
- Let semantic HTML blocks attach purpose, retention, and context to fields.
- Keep core SelfFill elements styleless by default.
- Let applications attach styles through style packs, CSS parts, or normal page CSS.
- Work in basic HTML, React, Vue, AstroJS, Svelte, Next.js, and other frameworks.
- Produce local receipts that show what was requested, shared, denied, and when.
- Keep network submission explicit and application-controlled.

## 5. Non-Goals

SelfFill v0.1 does not define:

- A browser-native autofill standard.
- A registered URL scheme.
- A browser extension security boundary.
- Cloud synchronization.
- Public IPFS storage for plaintext user data.
- Hardware-backed key storage.
- Legal notarization.
- Zero-knowledge proofs.
- AI form conversion.
- OCR.
- Server-side identity verification.

Applications MUST NOT claim v0.1 provides these future capabilities unless they implement them separately and label them separately.

## 6. Terminology

SelfFill Field:

A canonical semantic field identifier such as `person.email.primary`.

Requester:

The site or app requesting fields. In browsers this usually defaults to `window.location.origin`.

Vault:

A user-owned storage provider that can return semantic field values after unlock and consent.

Runtime:

The orchestration object that listens for SelfFill DOM events, asks the vault for values, opens consent UI, dispatches responses, collects forms, submits payloads through an adapter, and stores receipts.

SelfFill Element:

A native Custom Element such as `<sf-email>` or `<sf-form>`.

Native Control:

A standard HTML form control such as `input`, `textarea`, `select`, or `output`.

Semantic Block:

An HTML block that attaches context to descendant fields. Examples include `section`, `fieldset`, `article`, `sf-form`, and blocks with `data-sf-context`.

Adapter:

A strategy object that discovers, serializes, validates, and optionally fills an element.

Style Pack:

An opt-in set of CSS strings applied to SelfFill shadow roots and optionally to the document.

Receipt:

A local audit record describing a request and the decisions made for it.

## 7. Package Surface

The reference implementation is split into framework-neutral packages:

- `@selffill/spec`: protocol constants, event names, TypeScript types, and request helpers.
- `@selffill/registry`: semantic field registry, validation, masking, semantic block context, and adapter APIs.
- `@selffill/crypto`: Web Crypto helpers for local vault encryption and receipt chain signatures.
- `@selffill/vault-local`: IndexedDB and memory vault providers.
- `@selffill/runtime`: runtime orchestration for requests, consent, receipts, collection, and submit adapters.
- `@selffill/elements`: native Custom Elements and style-pack APIs.
- `@selffill/ipfs`: optional read-only IPFS gateway adapter for public manifests, schemas, docs, or encrypted backup references.
- `@selffill/demo`: Vite reference app with job, medical, school, and native HTML flows.

## 8. Protocol Version

The v0.1 protocol version is:

```ts
export const SELF_FILL_PROTOCOL_VERSION = "0.1.0";
```

Protocol objects MUST include this version:

- `SelfFillRequest`
- `SelfFillResponse`
- `SelfFillReceipt`
- `SemanticFormPayload`

Receivers SHOULD reject or ignore unknown major versions. Since v0.1 has no major version field, receivers SHOULD compare the full `protocolVersion` string for now.

## 9. Architecture

SelfFill v0.1 has five layers:

1. Semantic markup layer.
2. Adapter discovery and serialization layer.
3. DOM event interoperability layer.
4. Runtime and consent layer.
5. Vault, receipt, and submission adapter layer.

The page owns markup. The runtime owns orchestration. The vault owns stored values. The application owns network submission.

The default reference flow is:

1. A page renders `<sf-form>` and fields, or standard HTML controls with semantic attributes.
2. The user clicks "Fill from vault" or a field-specific fill button.
3. Elements dispatch `selffill:request-field`.
4. The runtime normalizes the request.
5. The runtime reads available values from the unlocked vault.
6. The runtime asks the user for per-field consent.
7. The runtime dispatches `selffill:field-response`.
8. Elements or native controls receive values through adapters.
9. The user submits the semantic payload.
10. The runtime calls the configured submit adapter.
11. The vault stores a local receipt when enabled and unlocked.

## 10. Semantic Field IDs

Semantic field IDs are dot-delimited strings.

Recommended naming:

```txt
domain.subject.qualifier
domain.subject.qualifier.variant
```

Built-in examples:

```txt
person.name.full
person.email.primary
person.phone.primary
person.address.home
person.address.current
person.birth.date
consent.user.approval
health.insurance.card
student.guardian.phone.primary
```

Applications MAY register new fields:

```ts
import { registerFieldDefinition } from "@selffill/registry";

registerFieldDefinition({
  field: "business.tax.ein",
  label: "Employer identification number",
  description: "US employer identification number.",
  schemaId: "SelfFill.BusinessEin.v1",
  schema: {
    type: "string",
    minLength: 9
  },
  sensitivity: "high",
  validation: {
    kind: "string",
    minLength: 9
  }
});
```

Unknown semantic fields MAY be used. Unknown fields validate successfully unless the application registers validation metadata.

## 11. Sensitivity Levels

SelfFill v0.1 defines four sensitivity levels:

```ts
type FieldSensitivity = "low" | "medium" | "high" | "restricted";
```

Suggested usage:

- `low`: non-sensitive preference or consent state.
- `medium`: common contact data such as name, email, or phone.
- `high`: address, birth date, financial, or identity-adjacent data.
- `restricted`: health, government, biometric, or other regulated data.

Consent UI MUST show sensitivity when available.

## 12. Retention Policies

SelfFill v0.1 defines these retention policies:

```ts
type RetentionPolicy =
  | "not_stored"
  | "session_only"
  | "30_days"
  | "receiver_controlled";
```

Retention is a declared requester policy, not enforcement by the local vault. Requesters SHOULD choose the narrowest accurate retention value.

## 13. Share Modes

SelfFill v0.1 defines these share modes:

```ts
type ShareMode = "exact" | "derived" | "proof_only" | "masked";
```

`proof_only` returns `{ proof: true }` in v0.1. It does not provide a cryptographic proof in v0.1.

`derived` and `masked` are representational statuses in v0.1. Applications that rely on them MUST document how they derive or mask values.

## 14. Custom Elements

The reference package defines:

```html
<sf-form></sf-form>
<sf-field></sf-field>
<sf-person-name></sf-person-name>
<sf-email></sf-email>
<sf-phone></sf-phone>
<sf-address></sf-address>
<sf-date-of-birth></sf-date-of-birth>
<sf-consent></sf-consent>
```

Elements MUST be native Custom Elements. Core packages MUST NOT depend on React, Vue, AstroJS, Svelte, Lit, or another framework.

The elements package MUST be safe to import in SSR runtimes where `window`, `document`, `HTMLElement`, and `customElements` are unavailable. In those environments, Custom Element definition MUST no-op.

Named elements map to canonical fields. `<sf-field>` is the escape hatch for fields not covered by named elements:

```html
<sf-field semantic="business.tax.ein" required></sf-field>
```

Field elements MUST accept accessible metadata through attributes, JavaScript properties, and named slots.

Attributes:

- `label`
- `aria-label`
- `helptext` or `help-text`
- `warning` or `warning-text`
- `validation-message` or `invalid-message`
- `no-default-warning`
- `required`
- `disabled`
- `readonly`

Properties:

- `label`
- `helpText`
- `warningText`
- `validationMessage`
- `required`
- `disabled`
- `readOnly`

Field slots:

- `label`
- `help`
- `warning`

Example:

```html
<sf-email
  label="Work email"
  helptext="Use the inbox where the hiring team can reach you."
  warning="This value will be reviewed before sharing."
  validation-message="Enter a valid work email."
  required
></sf-email>
```

Example with slots:

```html
<sf-email required>
  <span slot="label">Work email <strong>required</strong></span>
  <span slot="help">Use an inbox you check daily.</span>
  <span slot="warning">This is shared only after consent review.</span>
</sf-email>
```

Form elements MUST accept accessible title and help text through `label`, `helptext`, `help-text`, `.label`, `.helpText`, and the `title` and `help` slots.

Field and form elements MUST update their rendered shadow UI when observed attributes, supported properties, or named slot content change after mount.

Generic `<sf-field>` MUST support `type`, `input`, and `input-kind` values of `text`, `email`, `tel`, `date`, `textarea`, and `checkbox`. Unknown values MUST fall back to text.

## 15. Native HTML Controls

SelfFill v0.1 supports native controls through the built-in `nativeFormControl` adapter.

Supported controls:

- `input`
- `textarea`
- `select`
- `output`

Excluded input types:

- `button`
- `hidden`
- `image`
- `reset`
- `submit`

Native controls can declare semantic identity explicitly:

```html
<input data-sf-field="person.email.primary" autocomplete="email" required>
```

Accepted semantic attributes:

- `semantic`
- `data-semantic`
- `data-sf-field`
- `data-sf-semantic`

When no explicit semantic field is provided, the adapter MAY infer a field from `type`, `name`, `id`, `autocomplete`, and associated labels.

Inference examples:

```html
<input type="email" name="email">
<input type="tel" name="phone">
<input type="date" name="dateOfBirth">
<textarea name="homeAddress"></textarea>
<input name="newsletter_frequency">
```

The first four examples infer known person fields. The final example becomes `form.newsletter.frequency`.

## 16. Semantic Blocks

Semantic blocks attach context to descendant fields. Supported block sources include:

- `article`
- `aside`
- `details`
- `fieldset`
- `footer`
- `form`
- `header`
- `main`
- `nav`
- `section`
- `sf-form`
- `[data-sf-block]`
- `[data-sf-context]`
- `[data-sf-purpose]`

Example:

```html
<sf-form purpose="medical_intake" retention="session_only">
  <section
    data-sf-context="insurance"
    data-sf-label="Insurance details"
    data-sf-purpose="eligibility_check"
    data-sf-retention="session_only"
  >
    <label>
      Insurance card
      <input data-sf-field="health.insurance.card" required>
    </label>
  </section>
</sf-form>
```

The serialized field includes ordered context from outermost block to innermost block.

## 17. Adapter Pattern

The adapter interface is:

```ts
interface SemanticElementAdapter {
  name: string;
  priority?: number;
  canHandle(element: Element): boolean;
  toRequestedField(element: Element): SelfFillRequestedField | undefined;
  serialize(element: Element): SerializedSemanticField | undefined;
  setValue?(element: Element, value: unknown): void;
}
```

Adapters MUST be deterministic for a given DOM state.

Adapters are sorted by descending priority. A higher-priority adapter wins when multiple adapters can handle an element.

Use custom adapters for design-system components that do not expose normal HTML value semantics:

```ts
import {
  registerSemanticElementAdapter,
  toRequestedField,
  validateFieldValue
} from "@selffill/registry";

registerSemanticElementAdapter({
  name: "acmeTextField",
  priority: 80,
  canHandle(element) {
    return element.tagName.toLowerCase() === "acme-text-field";
  },
  toRequestedField(element) {
    return toRequestedField(element);
  },
  serialize(element) {
    const requested = toRequestedField(element);
    if (!requested) {
      return undefined;
    }

    const value = (element as HTMLElement & { value?: string }).value ?? "";

    return {
      field: requested.field,
      elementTag: "acme-text-field",
      controlName: requested.controlName,
      valueType: "text",
      label: requested.label ?? requested.field,
      required: requested.required ?? false,
      value,
      purpose: requested.purpose,
      retention: requested.retention,
      sensitivity: requested.sensitivity,
      schemaId: requested.schemaId,
      context: requested.context,
      validation: validateFieldValue(requested.field, value, requested.required)
    };
  },
  setValue(element, value) {
    (element as HTMLElement & { value?: string }).value = value == null ? "" : String(value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }
});
```

## 18. Value Serialization

SelfFill serializes native values with these rules:

- Text-like inputs, `textarea`, and `output` serialize as strings.
- `checkbox` serializes as a boolean.
- A checked `radio` serializes as its value.
- An unchecked `radio` is skipped.
- `number` and `range` serialize as numbers when non-empty.
- `select` serializes as one selected value.
- `select multiple` serializes as an array of values.
- `file` serializes file metadata only.

File inputs MUST NOT be programmatically filled.

## 19. Request Contract

```ts
interface SelfFillRequest {
  protocolVersion: string;
  requestId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  fields: SelfFillRequestedField[];
  expires?: string;
  nonce: string;
  createdAt: string;
}
```

Example:

```json
{
  "protocolVersion": "0.1.0",
  "requestId": "req_8f3b01",
  "requester": "https://jobs.example",
  "purpose": "job_application",
  "retention": "30_days",
  "fields": [
    {
      "field": "person.name.full",
      "elementTag": "sf-person-name",
      "label": "Full name",
      "required": true,
      "sensitivity": "medium"
    },
    {
      "field": "person.email.primary",
      "elementTag": "sf-email",
      "label": "Email address",
      "required": true,
      "sensitivity": "medium"
    }
  ],
  "nonce": "b7d2f3410426f8d2a458d07fbd5b3b10",
  "createdAt": "2026-06-02T12:00:00.000Z"
}
```

## 20. Decision Contract

```ts
interface SelfFillDecision {
  field: SemanticFieldId;
  status: DecisionStatus;
  value?: unknown;
  share?: ShareMode;
  reason?: string;
  validation?: FieldValidationResult;
}
```

Allowed statuses:

- `approved`
- `denied`
- `edited`
- `derived`
- `proof_only`

Only `approved`, `edited`, `derived`, and `proof_only` decisions are shared in responses.

## 21. Response Contract

```ts
interface SelfFillResponse {
  protocolVersion: string;
  requestId: string;
  requester: string;
  approvedFields: Record<SemanticFieldId, ApprovedFieldPayload>;
  decisions: SelfFillDecision[];
  signature?: SelfFillSignature;
  expires?: string;
  createdAt: string;
}
```

Example:

```json
{
  "protocolVersion": "0.1.0",
  "requestId": "req_8f3b01",
  "requester": "https://jobs.example",
  "approvedFields": {
    "person.email.primary": {
      "field": "person.email.primary",
      "value": "alex@example.com",
      "share": "exact",
      "sensitivity": "medium",
      "validation": {
        "valid": true,
        "errors": []
      }
    }
  },
  "decisions": [
    {
      "field": "person.email.primary",
      "status": "approved",
      "value": "alex@example.com",
      "share": "exact",
      "validation": {
        "valid": true,
        "errors": []
      }
    }
  ],
  "createdAt": "2026-06-02T12:00:03.000Z"
}
```

## 22. Form Payload Contract

```ts
interface SemanticFormPayload {
  protocolVersion: string;
  formId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  submitTo?: string;
  fieldEntries?: SerializedSemanticField[];
  fields: Record<SemanticFieldId, SerializedSemanticField>;
  consent?: SerializedSemanticField;
  createdAt: string;
}
```

`fieldEntries` is ordered and lossless. It preserves repeated controls and duplicate semantic fields.

`fields` is a convenience map keyed by semantic field ID. When multiple controls use the same semantic field, the last serialized value wins in `fields`.

Consumers that care about repeated controls MUST read `fieldEntries`.

## 23. Receipt Contract

```ts
interface SelfFillReceipt {
  protocolVersion: string;
  receiptId: string;
  requestId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  fieldsRequested: SemanticFieldId[];
  fieldsShared: SemanticFieldId[];
  fieldsDenied: SemanticFieldId[];
  decisions: Array<Pick<SelfFillDecision, "field" | "status" | "share" | "reason">>;
  timestamp: string;
  expires?: string;
  signature: SelfFillSignature;
}
```

Receipt signatures use SHA-256 chain markers in the reference implementation.

Receipts are local audit records. They are not legal notarizations and are not cryptographic identity proofs.

## 24. DOM Events

SelfFill v0.1 defines four DOM events.

### 24.1 `selffill:request-field`

Fields and forms dispatch this event when requesting vault data.

```ts
element.dispatchEvent(
  new CustomEvent("selffill:request-field", {
    bubbles: true,
    composed: true,
    cancelable: true,
    detail: {
      request
    }
  })
);
```

### 24.2 `selffill:field-response`

The runtime dispatches this event back to the requesting target.

```ts
target.dispatchEvent(
  new CustomEvent("selffill:field-response", {
    bubbles: true,
    composed: true,
    detail: {
      response
    }
  })
);
```

### 24.3 `selffill:submit`

`<sf-form>` dispatches this event with a semantic payload.

### 24.4 `selffill:submit-result`

The runtime dispatches this event after the submit adapter resolves.

## 25. Runtime API

Create a runtime once per document:

```ts
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

const runtime = createSelfFillRuntime({
  requester: window.location.origin,
  vaultProvider: createLocalVaultProvider(),
  consentMode: "explicit",
  receipts: true,
  submitter: async (payload) => {
    return {
      ok: true,
      payload,
      submittedAt: new Date().toISOString(),
      destination: payload.submitTo
    };
  }
});
```

Runtime methods:

```ts
runtime.registerVaultProvider(provider);
await runtime.requestFields(request);
runtime.collectForm(formElement);
await runtime.submit(formPayload);
await runtime.getReceipts();
runtime.destroy();
```

Applications SHOULD call `destroy()` when tearing down a document-level runtime in single-page app tests, stories, previews, or hot-reload contexts.

## 26. Vault Provider Contract

```ts
interface VaultProvider {
  unlock(password: string): Promise<void>;
  lock(): void;
  isUnlocked(): boolean;
  getField(field: SemanticFieldId): Promise<unknown | undefined>;
  setField(field: SemanticFieldId, value: unknown): Promise<void>;
  deleteField(field: SemanticFieldId): Promise<void>;
  listFields(): Promise<SemanticFieldId[]>;
  appendReceipt(receipt: SelfFillReceipt): Promise<void>;
  getReceipts(): Promise<SelfFillReceipt[]>;
  exportBackup(): Promise<VaultBackup>;
  importBackup(backup: VaultBackup): Promise<void>;
}
```

The reference local vault stores encrypted field values in IndexedDB after a password-derived unlock.

If the vault is locked, the runtime MUST NOT read values and MUST NOT write a receipt.

## 27. Consent

Consent MUST be explicit by default for user-facing field sharing.

The reference runtime supports:

```ts
consentMode: "explicit" | "implicit"
```

Explicit mode opens a consent modal when `document.body` is available.

Implicit mode MAY be used in tests, trusted local flows, or non-visual integrations. Production applications SHOULD use explicit mode.

Consent UI MUST show:

- requester
- purpose
- retention
- requested fields
- available masked values
- sensitivity
- per-field decision controls

## 28. Submission Adapter

Network submission is explicitly adapter-driven.

The default submitter returns a local success result and does not transmit data.

Applications that need network submission MUST provide a submitter:

```ts
const runtime = createSelfFillRuntime({
  submitter: async (payload) => {
    const response = await fetch(payload.submitTo ?? "/api/forms", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    return {
      ok: response.ok,
      payload,
      submittedAt: new Date().toISOString(),
      destination: payload.submitTo,
      status: response.status,
      responseBody: await response.json().catch(() => undefined)
    };
  }
});
```

## 29. Styling Model

SelfFill core elements MUST be styleless by default.

Applications can style SelfFill in three ways:

1. Normal CSS for page layout and native HTML controls.
2. CSS `::part()` selectors for exposed shadow parts.
3. Style packs registered through `@selffill/elements`.

The built-in style pack is:

```ts
applySelfFillStylePack("unstyled");
```

Public style-pack API:

```ts
registerSelfFillStylePack(stylePack);
applySelfFillStylePack(name);
listSelfFillStylePacks();
getActiveSelfFillStylePack();
```

Style packs SHOULD be responsive. They SHOULD avoid forcing a one-size-fits-all visual theme onto host applications.

## 30. Accessibility Requirements

SelfFill elements MUST render accessible internal controls with:

- labels connected through `aria-labelledby`.
- help text connected through `aria-describedby`.
- warning text connected through `aria-describedby`.
- validation messages connected through `aria-errormessage`.
- `aria-required` synced with required state.
- `aria-invalid` synced with validation state.
- native `required`, `disabled`, and `readonly` semantics where applicable.
- `role="alert"` for validation messages.
- `role="status"` for warnings.
- keyboard-accessible fill buttons with explicit accessible names.

SelfFill SHOULD target WCAG 2.2 AAA-oriented component defaults where the host application does not override them. Full-page AAA conformance still depends on host page content, language, focus order, styling, and custom adapters.

Default warnings MUST be generated for:

- `high` sensitivity fields.
- `restricted` sensitivity fields.
- fields with `retention="receiver_controlled"`.

Custom warning text MUST override default warning text. `no-default-warning` MUST suppress generated warnings.

Consent UI SHOULD use:

- `role="dialog"`.
- `aria-modal="true"`.
- accessible title and description references.
- high-contrast text and controls.
- visible focus indicators.
- focus containment while open.
- Escape handling that denies or cancels sharing.

Applications using native controls are responsible for normal HTML accessibility: associated labels, required indicators, validation messages, and keyboard support.

## 31. Edge-Case Rules

Locked vault:

The runtime MUST deny missing values and MUST NOT write receipts.

Missing field:

An unlocked vault with no value for a requested field MUST produce a denied decision with a reason.

Repeated semantic fields:

Repeated controls MUST be preserved in `fieldEntries`.

Radio groups:

Unchecked radios MUST be skipped. Checked radios serialize their value.

Multi-select:

Multiple select controls MUST serialize arrays.

File inputs:

File inputs MUST serialize metadata only and MUST NOT be programmatically filled.

Unknown native controls:

Named controls that cannot be inferred SHOULD serialize as `form.<normalized.name>`.

Unknown semantic fields:

Unknown fields MAY be requested and submitted. They validate successfully unless registered validation exists.

## 32. Security Considerations

SelfFill v0.1 reduces accidental over-sharing, but it is not a browser security boundary.

Implementers MUST understand:

- The requesting page can run arbitrary JavaScript in its own origin.
- v0.1 consent UI is rendered in-page by the runtime.
- A malicious page can imitate visual UI unless additional browser or extension isolation is introduced.
- Local vault encryption protects stored data at rest, not values after they are shared into a page.
- Receipts record local audit state, not legal proof of identity or delivery.
- `proof_only` is not a zero-knowledge proof in v0.1.

Recommended mitigations:

- Use explicit consent for production.
- Show requester, purpose, retention, sensitivity, and field list.
- Keep high and restricted sensitivity values masked until approval.
- Avoid auto-submitting after autofill.
- Use HTTPS for network submitters.
- Do not log full semantic payloads in production.
- Do not store vault passwords in application state.
- Keep custom adapters small, deterministic, and tested.
- Use IPFS only for public artifacts or encrypted blobs. Plaintext vault values, form payloads, consent decisions, receipts, passwords, key material, salts, nonces, and recovery secrets MUST NOT be published to public IPFS.
- Treat IPFS gateway responses as untrusted remote input. Use HTTPS gateways, CID allowlists, MIME allowlists, byte limits, timeouts, and JSON validation.

## 33. Privacy Considerations

SelfFill values SHOULD remain local until the user consents.

Requesters SHOULD ask for the minimum field set necessary for the declared purpose.

Receipts SHOULD include field IDs and decisions but SHOULD avoid storing unnecessary full values.

Applications SHOULD allow the user to export and import backups when using the local vault.

## 34. Compatibility

SelfFill v0.1 targets modern browsers with:

- Custom Elements
- Shadow DOM
- Web Crypto
- IndexedDB
- DOM CustomEvent
- standard form controls

Server-side rendering frameworks MUST initialize SelfFill runtime only in the browser.

## 35. Conformance Checklist

A v0.1 compatible implementation MUST:

- Include `protocolVersion: "0.1.0"` in protocol objects.
- Dispatch and listen for the v0.1 DOM events.
- Use the request, response, receipt, and payload shapes defined in this RFC.
- Preserve ordered repeated fields in `fieldEntries`.
- Keep core elements independent from frontend frameworks.
- Keep core elements styleless by default.
- Import safely in server-side rendering runtimes.
- No-op Custom Element definition when browser globals are unavailable.
- React to supported attribute, property, and slot changes after mount.
- Provide accessible labels, help text, warnings, and validation messages by default.
- Accept labels, help text, warnings, and validation messages through attributes, properties, and named slots.
- Treat file autofill as a no-op.
- Avoid reading the vault while locked.
- Avoid writing receipts while locked.
- Support application-controlled submit adapters.

A v0.1 compatible application SHOULD:

- Initialize a runtime once per document.
- Use explicit consent for production.
- Register custom semantic fields for domain-specific data.
- Register custom adapters for non-native design-system controls.
- Use responsive style packs or CSS parts.
- Test desktop and mobile flows.

## 36. Basic HTML Example

This example uses Vite or another bundler that can resolve npm packages.

Install:

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

Create `src/main.ts`:

```ts
import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

const runtime = createSelfFillRuntime({
  requester: window.location.origin,
  vaultProvider: createLocalVaultProvider(),
  consentMode: "explicit",
  receipts: true,
  submitter: async (payload) => {
    const response = await fetch(payload.submitTo ?? "/api/applications", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    return {
      ok: response.ok,
      payload,
      submittedAt: new Date().toISOString(),
      destination: payload.submitTo,
      status: response.status
    };
  }
});

await runtime.vaultProvider.unlock("local-user-password");
await runtime.vaultProvider.setField("person.name.full", "Alex Morgan");
await runtime.vaultProvider.setField("person.email.primary", "alex@example.com");
await runtime.vaultProvider.setField("person.phone.primary", "+1 555 0100");
```

Create `index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>SelfFill Basic HTML</title>
    <script type="module" src="/src/main.ts"></script>
  </head>
  <body>
    <main>
      <sf-form
        id="application"
        purpose="job_application"
        retention="30_days"
        submit-to="/api/applications"
      >
        <sf-person-name
          label="Legal name"
          helptext="Use the name you want associated with this application."
          required
        ></sf-person-name>
        <sf-email
          label="Work email"
          helptext="Use an inbox where the hiring team can reach you."
          validation-message="Enter a valid email address."
          required
        ></sf-email>
        <sf-phone></sf-phone>

        <section data-sf-context="work-eligibility" data-sf-label="Work eligibility">
          <label>
            Can work in the United States
            <input
              type="checkbox"
              name="work_authorized"
              data-sf-field="employment.work_authorized.us"
            >
          </label>
        </section>

        <sf-consent required></sf-consent>
      </sf-form>
    </main>
  </body>
</html>
```

## 37. Apply Your Own Styles

SelfFill elements expose shadow parts. For small apps, use `::part()`:

```css
sf-form {
  display: block;
  max-width: 720px;
  margin: 0 auto;
}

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
sf-phone::part(input),
sf-address::part(textarea) {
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

For reusable app-wide styling, register a style pack:

```ts
import {
  applySelfFillStylePack,
  registerSelfFillStylePack
} from "@selffill/elements";

registerSelfFillStylePack({
  name: "product",
  label: "Product",
  fieldCss: `
    :host {
      display: block;
    }

    [part~="field"] {
      display: grid;
      gap: 6px;
    }

    [part~="label"] {
      font-weight: 650;
    }

    [part~="description"] {
      color: #536274;
      font-size: 0.92rem;
    }

    [part~="control"] {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      align-items: end;
    }

    [part~="input"],
    [part~="textarea"] {
      width: 100%;
      box-sizing: border-box;
      min-height: 42px;
      border: 1px solid #9aa7b8;
      border-radius: 6px;
      padding: 8px 10px;
      font: inherit;
    }

    [part~="button"] {
      min-height: 42px;
      border: 1px solid #2f6f73;
      border-radius: 6px;
      background: #2f6f73;
      color: white;
      padding: 0 14px;
      font: inherit;
      font-weight: 650;
    }

    @media (max-width: 560px) {
      [part~="control"] {
        grid-template-columns: 1fr;
      }

      [part~="button"] {
        width: 100%;
      }
    }
  `,
  formCss: `
    :host {
      display: block;
    }

    [part~="header"] {
      margin-bottom: 14px;
    }

    [part~="content"] {
      display: grid;
      gap: 16px;
    }

    [part~="actions"] {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 18px;
    }

    [part~="button"] {
      min-height: 42px;
      border-radius: 6px;
      padding: 0 14px;
      font: inherit;
      font-weight: 650;
    }

    @media (max-width: 560px) {
      [part~="actions"],
      [part~="button"] {
        width: 100%;
      }
    }
  `,
  documentCss: `
    html[data-sf-style-pack="product"] {
      color-scheme: light;
    }
  `
});

applySelfFillStylePack("product");
```

## 38. React Example

Install:

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

Create `src/selffill.ts`:

```ts
import "@selffill/elements";
import { createSelfFillRuntime, type SelfFillRuntime } from "@selffill/runtime";
import { createLocalVaultProvider } from "@selffill/vault-local";

let runtime: SelfFillRuntime | undefined;

export function getSelfFillRuntime(): SelfFillRuntime {
  if (!runtime) {
    runtime = createSelfFillRuntime({
      requester: window.location.origin,
      vaultProvider: createLocalVaultProvider(),
      consentMode: "explicit",
      receipts: true
    });
  }

  return runtime;
}
```

Create `src/selffill-elements.d.ts`:

```ts
import type React from "react";

type SelfFillElementProps = React.DetailedHTMLProps<
  React.HTMLAttributes<HTMLElement>,
  HTMLElement
> & {
  purpose?: string;
  retention?: "not_stored" | "session_only" | "30_days" | "receiver_controlled";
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
      "sf-form": SelfFillElementProps;
      "sf-field": SelfFillElementProps;
      "sf-person-name": SelfFillElementProps;
      "sf-email": SelfFillElementProps;
      "sf-phone": SelfFillElementProps;
      "sf-address": SelfFillElementProps;
      "sf-date-of-birth": SelfFillElementProps;
      "sf-consent": SelfFillElementProps;
    }
  }
}
```

Create `src/ApplicationForm.tsx`:

```tsx
import { useEffect } from "react";
import { getSelfFillRuntime } from "./selffill";

export function ApplicationForm() {
  useEffect(() => {
    const runtime = getSelfFillRuntime();

    void runtime.vaultProvider.unlock("local-user-password").then(async () => {
      await runtime.vaultProvider.setField("person.name.full", "Alex Morgan");
      await runtime.vaultProvider.setField("person.email.primary", "alex@example.com");
    });
  }, []);

  return (
    <main>
      <sf-form purpose="job_application" retention="30_days" submit-to="/api/jobs">
        <sf-person-name label="Legal name" helptext="Use your application name." required />
        <sf-email
          label="Work email"
          helptext="Use the inbox where the hiring team can reach you."
          validation-message="Enter a valid work email."
          required
        />
        <sf-phone />

        <section data-sf-context="candidate-preferences">
          <label>
            Preferred location
            <input name="preferred_location" data-sf-field="job.preference.location" />
          </label>
        </section>

        <sf-consent required />
      </sf-form>
    </main>
  );
}
```

For Next.js, initialize SelfFill only inside a client component because it uses browser APIs.

## 39. Vue Example

Install:

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

Configure Vue custom elements in `vite.config.ts`:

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

Create `src/selffill.ts`:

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

Create `src/components/MedicalIntake.vue`:

```vue
<script setup lang="ts">
import { onMounted } from "vue";
import { runtime } from "../selffill";

onMounted(async () => {
  await runtime.vaultProvider.unlock("local-user-password");
  await runtime.vaultProvider.setField("person.name.full", "Alex Morgan");
  await runtime.vaultProvider.setField("person.birth.date", "1990-03-14");
});
</script>

<template>
  <main>
    <sf-form purpose="medical_intake" retention="session_only" submit-to="/api/intake">
      <sf-person-name required />
      <sf-date-of-birth required />

      <section
        data-sf-context="insurance"
        data-sf-label="Insurance"
        data-sf-purpose="eligibility_check"
      >
        <label>
          Insurance card
          <input data-sf-field="health.insurance.card" required>
        </label>
      </section>

      <sf-consent required />
    </sf-form>
  </main>
</template>
```

## 40. AstroJS Example

Install:

```bash
npm install @selffill/elements @selffill/runtime @selffill/vault-local
```

Create `src/components/SelfFillRuntime.astro`:

```astro
<script>
  import "@selffill/elements";
  import { createSelfFillRuntime } from "@selffill/runtime";
  import { createLocalVaultProvider } from "@selffill/vault-local";

  const runtime = createSelfFillRuntime({
    requester: window.location.origin,
    vaultProvider: createLocalVaultProvider(),
    consentMode: "explicit",
    receipts: true,
    submitter: async (payload) => {
      const response = await fetch(payload.submitTo ?? "/api/forms", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      return {
        ok: response.ok,
        payload,
        submittedAt: new Date().toISOString(),
        destination: payload.submitTo,
        status: response.status
      };
    }
  });

  void (async () => {
    await runtime.vaultProvider.unlock("local-user-password");
    await runtime.vaultProvider.setField("person.name.full", "Alex Morgan");
    await runtime.vaultProvider.setField("person.email.primary", "alex@example.com");
  })();

  window.selfFillRuntime = runtime;
</script>
```

Create `src/pages/register.astro`:

```astro
---
import SelfFillRuntime from "../components/SelfFillRuntime.astro";
---

<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>School Registration</title>
  </head>
  <body>
    <SelfFillRuntime />

    <main>
      <sf-form purpose="school_registration" retention="30_days" submit-to="/api/school">
        <sf-person-name label="Student name" required></sf-person-name>
        <sf-address type="current" required></sf-address>

        <section data-sf-context="guardian" data-sf-label="Guardian">
          <label>
            Guardian phone
            <input type="tel" data-sf-field="student.guardian.phone.primary">
          </label>
        </section>

        <sf-consent required></sf-consent>
      </sf-form>
    </main>
  </body>
</html>
```

Astro pages render HTML on the server, but SelfFill runtime initialization MUST run in the browser. Astro component scripts are bundled for the page and can import SelfFill packages.

## 41. Migration And Versioning

v0.1 has no wire-compatible migration system beyond explicit `protocolVersion`.

Future versions SHOULD:

- preserve v0.1 DOM event names where possible.
- include compatibility checks for request and response objects.
- define migration behavior for semantic field schema changes.
- separate browser-extension trust boundaries from in-page runtime behavior.

## 42. Test Requirements

The reference implementation currently verifies:

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit
```

Required coverage includes:

- registry lookup
- schema validation
- masking
- serialization
- consent decisions
- encrypted vault read/write
- wrong-password behavior
- export/import backup
- receipt signing and chaining
- custom elements
- native controls
- repeated fields
- radio groups
- multi-select
- file input no-op fill
- desktop demo flows
- mobile demo flows
- responsive no-overflow checks

## 43. IANA Considerations

This RFC requests no IANA actions.

`selffill://` is reserved as future project terminology only. It is not registered by v0.1 and MUST NOT be treated as available browser infrastructure.

## 44. References

Implementation references in this repository:

- [Full specification](full-specification.md)
- [Protocol v0.1](protocol.md)
- [HTML adapters](html-adapters.md)
- [Accessibility](accessibility.md)
- [Style packs](style-packs.md)
- [IPFS support](ipfs.md)
- [Framework examples](framework-examples.md)
- [Security and privacy](security-and-privacy.md)

## 45. Future Work

Potential future RFCs:

- RFC 0002: browser extension bridge and isolated consent UI.
- RFC 0003: `selffill://` protocol handler.
- RFC 0004: cloud sync provider contract.
- RFC 0005: derived proof and zero-knowledge proof model.
- RFC 0006: AI-assisted form conversion into semantic markup.
- RFC 0007: registry governance and public schema catalog.
