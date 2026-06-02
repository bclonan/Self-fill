# SelfFill Protocol v0.1

SelfFill v0.1 is a JSON, DOM event, and runtime contract. It is not a browser-registered URL scheme.

For the RFC proposal, see [RFC 0001](rfc-0001-selffill-v0.1.md). For the complete implementation behavior, see [Full specification](full-specification.md). For field labeling, help text, warnings, and validation UX, see [Accessibility](accessibility.md).

## Event Contract

- `selffill:request-field`: dispatched by fields and forms when they need vault data.
- `selffill:field-response`: dispatched by the runtime with a `SelfFillResponse`.
- `selffill:submit`: dispatched by `<sf-form>` with a `SemanticFormPayload`.
- `selffill:submit-result`: dispatched by the runtime with a `RuntimeSubmitResult`.

## Request Shape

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

Requested fields can carry native-control metadata and semantic block context:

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
  context?: SemanticBlockAttachment[];
}
```

Example:

```json
{
  "protocolVersion": "0.1.0",
  "requestId": "req_123",
  "requester": "https://school.example",
  "purpose": "student_registration",
  "retention": "30_days",
  "fields": [
    {
      "field": "person.name.full",
      "required": true,
      "share": "exact"
    }
  ],
  "nonce": "8ef7...",
  "createdAt": "2026-06-01T12:00:00.000Z"
}
```

## Consent Decisions

Each requested field becomes one decision:

- `approved`: share the vault value.
- `edited`: share a user-edited value.
- `derived`: share a derived value.
- `proof_only`: share proof metadata, not the raw value.
- `denied`: share nothing.

## Response Shape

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

## Form Payload Shape

```ts
interface SemanticFormPayload {
  protocolVersion: string;
  formId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  submitTo?: string;
  fields: Record<string, SerializedSemanticField>;
  consent?: SerializedSemanticField;
  createdAt: string;
}
```

`submitTo` is carried as metadata. The reference runtime does not send data over the network unless the application provides an explicit `submitter` adapter.

Each serialized field carries the same control metadata plus value, validation, and block context. This is how a plain HTML input inside a semantic `section`, `fieldset`, or `article` remains explainable after collection.

## Receipts

Receipts are local audit records:

```ts
interface SelfFillReceipt {
  receiptId: string;
  requestId: string;
  requester: string;
  purpose: string;
  retention: RetentionPolicy;
  fieldsRequested: string[];
  fieldsShared: string[];
  fieldsDenied: string[];
  timestamp: string;
  signature: SelfFillSignature;
}
```

The current signature is a local SHA-256 receipt-chain marker. It is useful for tamper-evident local audit trails, not third-party legal attestation.

## Custom Fields

Use `registerFieldDefinition` to add project-specific semantics:

```ts
registerFieldDefinition({
  field: "health.member.id",
  label: "Member ID",
  description: "Health plan member identifier.",
  schemaId: "SelfFill.HealthMemberId.v1",
  schema: { type: "string", minLength: 2 },
  sensitivity: "restricted",
  validation: { kind: "string", minLength: 2 }
});
```

## Element Adapters

The registry owns adapter registration:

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

The default adapters support SelfFill custom elements and native HTML form controls. Applications can register more adapters for design-system controls, custom widgets, or framework-specific wrappers.
