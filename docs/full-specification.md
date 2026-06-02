# SelfFill v0.1 Full Specification

## 1. Status

SelfFill v0.1 is a reference web platform layer implemented with existing browser primitives. It is not a registered browser protocol, URL scheme, W3C standard, or IETF standard.

The RFC-format companion document is [RFC 0001: SelfFill Semantic Form Protocol v0.1](rfc-0001-selffill-v0.1.md).

The normative implementation source is:

- `packages/spec/src/index.ts` for public protocol types and event names.
- `packages/registry/src/index.ts` for semantic field and element adapter behavior.
- `packages/runtime/src/index.ts` for request, consent, receipt, and submission orchestration.
- `packages/elements/src/index.ts` for native Custom Elements and style-pack attachment.

## 2. Goals

SelfFill v0.1 defines a reusable way for web pages to request semantic user data from a user-owned vault.

The platform must:

- Work with any frontend framework.
- Work with native HTML controls and SelfFill custom elements.
- Preserve semantic context from HTML blocks.
- Keep core elements unstyled by default.
- Allow optional style packs through an adapter-like registry.
- Require explicit runtime orchestration for vault access.
- Keep network submission adapter-driven.
- Produce local receipts for user auditability.

## 3. Non-Goals

SelfFill v0.1 does not provide:

- A registered `selffill://` protocol.
- Browser extension isolation.
- Cloud sync.
- Public IPFS storage for plaintext user data.
- Hardware-backed key storage.
- Zero-knowledge proofs.
- Legal non-repudiation.
- AI form conversion.
- OCR.

These are future layers and must not be assumed by v0.1 integrators.

## 4. Packages

### `@selffill/spec`

Defines public constants, protocol types, event names, vault interfaces, runtime configuration, payload contracts, and adapter interfaces.

### `@selffill/registry`

Defines semantic field metadata, validation, masking, native-control inference, semantic block context, and `SemanticElementAdapter` registration.

### `@selffill/crypto`

Defines Web Crypto helpers for AES-GCM encryption, PBKDF2-SHA256 key derivation, SHA-256 receipt signatures, and stable JSON hashing.

### `@selffill/vault-local`

Defines the local vault providers:

- `IndexedDbVaultProvider` for browser persistence.
- `MemoryVaultProvider` for tests and non-persistent fallback.

### `@selffill/runtime`

Coordinates DOM events, vault reads, consent decisions, response generation, receipt creation, form collection, and submit adapters.

### `@selffill/elements`

Defines native Custom Elements, style-pack registration, and form/field behavior.

### `@selffill/ipfs`

Defines an optional read-only IPFS gateway adapter for public manifests, schemas, documentation, or encrypted backup references. It is not enabled by the core runtime and must not be used to publish plaintext vault values, form payloads, consent decisions, or receipts.

## 5. Protocol Version

The v0.1 protocol version is:

```ts
SELF_FILL_PROTOCOL_VERSION = "0.1.0"
```

All `SelfFillRequest`, `SelfFillResponse`, `SelfFillReceipt`, and `SemanticFormPayload` objects must include this version unless a future migration explicitly defines compatibility behavior.

## 6. DOM Events

SelfFill uses DOM events as its page-level interoperability layer.

### `selffill:request-field`

Dispatched by fields or forms when vault data is requested.

Event detail:

```ts
{
  request?: SelfFillRequest | CreateRequestInput;
  field?: string;
  fields?: Array<{ field: string }>;
}
```

If `request` is present, it wins. If `field` or `fields` are present, the runtime creates a request with default purpose and retention.

### `selffill:field-response`

Dispatched by the runtime back to the requesting target.

Event detail:

```ts
{
  response: SelfFillResponse;
}
```

### `selffill:submit`

Dispatched by `<sf-form>` with a collected `SemanticFormPayload`.

Event detail:

```ts
{
  payload: SemanticFormPayload;
}
```

### `selffill:submit-result`

Dispatched by the runtime after the configured submit adapter resolves.

Event detail:

```ts
{
  result: RuntimeSubmitResult;
}
```

## 7. Request Contract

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

The runtime creates IDs and nonces through `createSelfFillRequest`.

`requester` defaults to `window.location.origin` when available.

## 8. Requested Field Contract

```ts
interface SelfFillRequestedField {
  field: string;
  elementTag?: string;
  controlName?: string;
  valueType?: string;
  label?: string;
  required?: boolean;
  purpose?: string;
  retention?: RetentionPolicy;
  share?: ShareMode;
  sensitivity?: FieldSensitivity;
  schemaId?: string;
  context?: SemanticBlockAttachment[];
}
```

`field` is the canonical semantic field ID. `controlName` and `valueType` describe the originating native control when available.

## 9. Semantic Blocks

Semantic blocks attach contextual metadata to fields found inside them.

Supported block sources:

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

Context shape:

```ts
interface SemanticBlockAttachment {
  tagName: string;
  id?: string;
  role?: string;
  semantic?: string;
  label?: string;
  purpose?: string;
  retention?: RetentionPolicy;
}
```

Context is ordered from outermost block to innermost block.

## 10. Semantic Field Registry

The registry maps canonical field IDs to labels, schemas, validation, and sensitivity.

Built-in fields include:

- `person.name.full`
- `person.email.primary`
- `person.phone.primary`
- `person.address.home`
- `person.address.current`
- `person.birth.date`
- `consent.user.approval`
- `health.insurance.card`
- `student.guardian.phone.primary`

Applications can extend the registry:

```ts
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

## 11. Validation

Validation result:

```ts
interface FieldValidationResult {
  valid: boolean;
  errors: string[];
}
```

Built-in validation kinds:

- `string`
- `email`
- `phone`
- `date`
- `address`
- `boolean`

Unknown fields without registry rules are valid by default.

Required empty values return `A value is required.`

Required boolean consent must be `true` and otherwise returns `Consent must be checked.`

## 12. Element Adapter Pattern

SelfFill discovers and serializes controls through `SemanticElementAdapter`.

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

Adapters are sorted by descending priority. Higher-priority adapters override lower-priority adapters.

Built-in adapters:

- `selfFillElement` for SelfFill Custom Elements.
- `nativeFormControl` for native HTML form controls.

Public adapter APIs:

- `registerSemanticElementAdapter`
- `listSemanticElementAdapters`
- `findSemanticElementAdapter`
- `findSemanticFieldElements`
- `serializeSemanticElement`
- `setSemanticElementValue`

## 13. Native HTML Control Support

The default native adapter handles:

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

### Native Field Attachment

Controls can declare semantics with:

- `semantic`
- `data-semantic`
- `data-sf-field`
- `data-sf-semantic`

Example:

```html
<input data-sf-field="person.email.primary" />
```

### Native Field Inference

When no explicit semantic field is present, inference uses input type, name, ID, autocomplete, and label text.

Rules:

- email controls -> `person.email.primary`
- telephone controls -> `person.phone.primary`
- birth date or DOB date controls -> `person.birth.date`
- address controls -> `person.address.home` or `person.address.current`
- full name controls -> `person.name.full`
- consent, agree, or approval controls -> `consent.user.approval`
- other named controls -> `form.<normalized.name>`

## 14. Native Value Semantics

Value serialization rules:

- text-like `input`, `textarea`, and `output` serialize as strings.
- `checkbox` serializes as boolean.
- checked `radio` serializes as its value.
- unchecked `radio` serializes as `undefined` and is skipped by form collection.
- `number` and `range` serialize as numbers when non-empty.
- `select` serializes as one selected value.
- `select multiple` serializes as an array of selected values.
- `file` serializes safe file metadata only.

File controls must not be programmatically filled because browsers intentionally block file input autofill.

## 15. Form Payload Contract

```ts
interface SemanticFormPayload {
  protocolVersion: string;
  formId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  submitTo?: string;
  fieldEntries?: SerializedSemanticField[];
  fields: Record<string, SerializedSemanticField>;
  consent?: SerializedSemanticField;
  createdAt: string;
}
```

`fieldEntries` is the ordered lossless field list. It preserves repeated controls and duplicate semantic fields.

`fields` is a convenience map keyed by semantic field ID. If repeated controls share the same semantic field, the latest serialized field wins in the map. Consumers that need repeated values must use `fieldEntries`.

## 16. Serialized Field Contract

```ts
interface SerializedSemanticField {
  field: string;
  elementTag: string;
  controlName?: string;
  valueType?: string;
  label: string;
  required: boolean;
  value: unknown;
  purpose?: string;
  retention?: RetentionPolicy;
  sensitivity?: FieldSensitivity;
  schemaId?: string;
  disabled?: boolean;
  readonly?: boolean;
  context?: SemanticBlockAttachment[];
  validation: FieldValidationResult;
}
```

## 17. Runtime

Runtime creation:

```ts
createSelfFillRuntime({
  requester,
  vaultProvider,
  consentMode,
  receipts,
  document,
  submitter
});
```

Runtime methods:

- `registerVaultProvider(provider)`
- `requestFields(input)`
- `collectForm(formElement)`
- `submit(formPayload)`
- `getReceipts()`
- `destroy()`

The runtime listens for SelfFill DOM events on the configured document.

## 18. Consent

`consentMode` may be:

- `explicit`
- `implicit`

Explicit mode opens the consent modal when document body is available.

Implicit mode skips the modal and applies the default decision state derived from vault availability.

Decision statuses:

- `approved`
- `denied`
- `edited`
- `derived`
- `proof_only`

Only approved, edited, derived, and proof-only decisions are shared.

## 19. Response Contract

```ts
interface SelfFillResponse {
  protocolVersion: string;
  requestId: string;
  requester: string;
  approvedFields: Record<string, ApprovedFieldPayload>;
  decisions: SelfFillDecision[];
  signature?: SelfFillSignature;
  expires?: string;
  createdAt: string;
}
```

Proof-only decisions return `{ proof: true }` as the approved value in v0.1.

## 20. Receipts

Receipts are local audit records created when receipts are enabled and the vault is unlocked.

```ts
interface SelfFillReceipt {
  protocolVersion: string;
  receiptId: string;
  requestId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  fieldsRequested: string[];
  fieldsShared: string[];
  fieldsDenied: string[];
  decisions: Array<Pick<SelfFillDecision, "field" | "status" | "share" | "reason">>;
  timestamp: string;
  expires?: string;
  signature: SelfFillSignature;
}
```

Receipt signatures are SHA-256 chain markers. Each receipt after the first stores the previous receipt signature value.

Receipts are not legal notarizations.

## 21. Vault Provider Contract

```ts
interface VaultProvider {
  unlock(password: string): Promise<void>;
  lock(): void;
  isUnlocked(): boolean;
  getField(field: string): Promise<unknown | undefined>;
  setField(field: string, value: unknown): Promise<void>;
  deleteField(field: string): Promise<void>;
  listFields(): Promise<string[]>;
  appendReceipt(receipt: SelfFillReceipt): Promise<void>;
  getReceipts(): Promise<SelfFillReceipt[]>;
  exportBackup(): Promise<VaultBackup>;
  importBackup(backup: VaultBackup): Promise<void>;
}
```

The local IndexedDB vault encrypts field values with AES-GCM and derives keys from passwords with PBKDF2-SHA256.

The memory vault is non-persistent and intended for tests and fallback environments.

## 22. Submission

Network submission is adapter-driven.

Default submission returns a successful local result and does not transmit data.

Applications that need network submission must provide `submitter`.

```ts
submitter: async (payload) => {
  const response = await fetch(payload.submitTo!, {
    method: "POST",
    headers: { "content-type": "application/json" },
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
```

## 23. Custom Elements

Built-in elements:

- `<sf-form>`
- `<sf-field>`
- `<sf-person-name>`
- `<sf-email>`
- `<sf-phone>`
- `<sf-address>`
- `<sf-date-of-birth>`
- `<sf-consent>`

Core elements are styleless by default and expose shadow parts for styling.

Field accessibility attributes:

- `label`
- `aria-label`
- `helptext`
- `help-text`
- `warning`
- `warning-text`
- `validation-message`
- `invalid-message`
- `no-default-warning`
- `required`
- `disabled`
- `readonly`

Field accessibility properties:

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

Form accessibility attributes and properties:

- `label`
- `helptext`
- `help-text`
- `.label`
- `.helpText`

Form slots:

- `title`
- `help`

Field helpers:

- `requestValue()`
- `validate(value?)`
- `explain()`
- `mask(value?)`
- `serialize()`

Form helper:

- `collectPayload()`

Fields must connect internal controls to label, help, warning, and validation surfaces with ARIA. Required, invalid, disabled, and readonly states must be reflected onto the internal control where the control type supports them.

## 24. Style Packs

SelfFill styling is opt-in.

Public style APIs:

- `registerSelfFillStylePack`
- `listSelfFillStylePacks`
- `getActiveSelfFillStylePack`
- `applySelfFillStylePack`

The built-in style pack is `unstyled`.

Applications attach style packs by name. The demo registers `workbench`, `compact`, and `contrast` packs.

## 25. Responsive Requirements

The demo must remain usable on mobile viewports.

Conformance checks include:

- no horizontal document overflow at a 360px viewport.
- all demo flows pass on desktop Chromium.
- all demo flows pass on a Pixel 5 mobile profile.

Style packs should include mobile breakpoints for form actions and field controls.

## 25.1 Accessibility Requirements

SelfFill targets WCAG 2.2 AAA-oriented component defaults where the host application does not override them. Full page AAA conformance depends on host page content, language, focus order, custom adapters, and attached styles.

Field elements must render:

- an accessible label connected with `aria-labelledby`.
- help text connected with `aria-describedby`.
- warning text connected with `aria-describedby`.
- validation text connected with `aria-errormessage`.
- `aria-required`.
- `aria-invalid`.
- native `required`, `disabled`, and `readonly` where applicable.
- validation messages with `role="alert"`.
- warnings with `role="status"`.

Default warnings are generated for high sensitivity, restricted sensitivity, and receiver-controlled retention. Custom warning text overrides generated warnings. `no-default-warning` suppresses generated warnings.

The consent modal must expose dialog semantics, title and description references, keyboard-accessible controls, Escape handling, focus containment, and high-contrast default styling.

## 26. Edge-Case Rules

### Locked Vault

If the vault is locked, runtime field requests must not read values. Missing values become denied decisions and no receipt is written.

### Missing Field

If an unlocked vault has no value for a requested field, the decision is denied with reason `No vault value available.`

### Repeated Semantic Fields

Repeated fields are preserved in `fieldEntries`. The `fields` map is a convenience lookup and must not be used when repeated controls matter.

### Radio Groups

Unchecked radios are skipped during serialization. Checked radios serialize their value. Filling a radio group applies the same semantic value to each candidate radio and checks the matching radio.

### Multi-Select

Multiple select controls serialize as arrays and fill from arrays.

### File Inputs

File inputs serialize file metadata when files are present. Programmatic filling is a no-op.

### Unknown Native Controls

Named controls without an inferred canonical field use `form.<normalized.name>`.

### Unknown Semantic Fields

Unknown semantic fields are allowed and validate successfully unless an application registers validation metadata.

### IPFS Inputs

IPFS locators must use the `ipfs://` scheme. Query strings, fragments, unsafe path segments, and invalid CID shapes are rejected by the reference adapter. Gateway responses must satisfy configured MIME type, byte size, timeout, and optional CID allowlist controls.

## 27. Test Matrix

Current required commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit
```

Coverage includes:

- registry lookup and validation.
- native input inference.
- radio groups.
- multi-select controls.
- number controls.
- file input no-op fill.
- styleless default elements.
- attachable style packs.
- runtime request/response flow.
- locked vault behavior.
- receipt chaining.
- duplicate field preservation.
- desktop and mobile demo flows.
- mobile no-overflow layout.

## 28. Compatibility Boundary

SelfFill v0.1 targets modern browsers with:

- Custom Elements.
- Shadow DOM.
- Web Crypto.
- IndexedDB.
- DOM events.

The platform must keep core behavior independent from React, Vue, Svelte, Next.js, or any other framework.

## 29. SSR And Reactivity Boundary

`@selffill/elements` must be safe to import when `window`, `document`, `HTMLElement`, and `customElements` are unavailable.

`defineSelfFillElements()` must return `false` and perform no work when browser Custom Elements are unavailable. It must return `true` after defining or confirming all SelfFill tags in a browser context.

Server-rendered SelfFill tags are inert markup until the client imports `@selffill/elements`.

Field elements must react to attribute and property changes for value, checked, required, disabled, readonly, label, help text, warnings, validation messages, purpose, retention, semantic field, type, and sensitivity.

Field elements must also react to light-DOM changes for `label`, `help`, and `warning` slots.

Generic `<sf-field>` must support `type`, `input`, and `input-kind` for `text`, `email`, `tel`, `date`, `textarea`, and `checkbox`. Unknown input kinds must fall back to text.
