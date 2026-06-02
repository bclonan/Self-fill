export const SELF_FILL_PROTOCOL_VERSION = "0.1.0";

export const SELFFILL_REQUEST_FIELD = "selffill:request-field";
export const SELFFILL_FIELD_RESPONSE = "selffill:field-response";
export const SELFFILL_SUBMIT = "selffill:submit";
export const SELFFILL_SUBMIT_RESULT = "selffill:submit-result";

export type FieldSensitivity = "low" | "medium" | "high" | "restricted";

export type RetentionPolicy =
  | "not_stored"
  | "session_only"
  | "30_days"
  | "receiver_controlled";

export type ShareMode = "exact" | "derived" | "proof_only" | "masked";

export type DecisionStatus =
  | "approved"
  | "denied"
  | "edited"
  | "derived"
  | "proof_only";

export type SemanticFieldId = string;

export interface FieldValidationResult {
  valid: boolean;
  errors: string[];
}

export interface FieldValidationRule {
  kind:
    | "string"
    | "email"
    | "phone"
    | "date"
    | "address"
    | "boolean";
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}

export interface SemanticFieldDefinition {
  field: SemanticFieldId;
  elementTag?: string;
  label: string;
  description: string;
  schemaId: string;
  schema: Record<string, unknown>;
  sensitivity: FieldSensitivity;
  validation: FieldValidationRule;
  defaultShare?: ShareMode;
}

export interface SelfFillRequestedField {
  field: SemanticFieldId;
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

export interface SemanticBlockAttachment {
  tagName: string;
  id?: string;
  role?: string;
  semantic?: string;
  label?: string;
  purpose?: string;
  retention?: RetentionPolicy;
}

export interface SelfFillRequest {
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

export interface SelfFillDecision {
  field: SemanticFieldId;
  status: DecisionStatus;
  value?: unknown;
  share?: ShareMode;
  reason?: string;
  validation?: FieldValidationResult;
}

export interface ApprovedFieldPayload {
  field: SemanticFieldId;
  value: unknown;
  share: ShareMode;
  sensitivity?: FieldSensitivity;
  validation: FieldValidationResult;
}

export interface SelfFillSignature {
  alg: "sha256-chain";
  value: string;
  signedAt: string;
  previous?: string;
}

export interface SelfFillResponse {
  protocolVersion: string;
  requestId: string;
  requester: string;
  approvedFields: Record<SemanticFieldId, ApprovedFieldPayload>;
  decisions: SelfFillDecision[];
  signature?: SelfFillSignature;
  expires?: string;
  createdAt: string;
}

export interface SelfFillReceipt {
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

export interface SerializedSemanticField {
  field: SemanticFieldId;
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

export interface SemanticElementAdapter {
  name: string;
  priority?: number;
  canHandle(element: Element): boolean;
  toRequestedField(element: Element): SelfFillRequestedField | undefined;
  serialize(element: Element): SerializedSemanticField | undefined;
  setValue?(element: Element, value: unknown): void;
}

export interface SemanticFormPayload {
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

export interface VaultBackup {
  version: 1;
  createdAt: string;
  fields: unknown[];
  receipts: SelfFillReceipt[];
}

export interface VaultProvider {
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

export interface SelfFillRuntimeConfig {
  requester?: string;
  vaultProvider?: VaultProvider;
  consentMode?: "explicit" | "implicit";
  receipts?: boolean;
  document?: Document;
  submitter?: SubmissionAdapter;
}

export interface RuntimeSubmitResult {
  ok: boolean;
  payload: SemanticFormPayload;
  submittedAt: string;
  destination?: string;
  status?: number;
  error?: string;
  responseBody?: unknown;
}

export type SubmissionAdapter = (payload: SemanticFormPayload) => Promise<RuntimeSubmitResult>;

export interface CreateRequestInput {
  requester?: string;
  purpose: string;
  retention?: RetentionPolicy;
  fields: SelfFillRequestedField[];
  expires?: string;
}

export function createId(prefix: string): string {
  const cryptoRef = globalThis.crypto;
  if (cryptoRef?.randomUUID) {
    return `${prefix}_${cryptoRef.randomUUID()}`;
  }

  const random = Math.random().toString(36).slice(2);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function createNonce(): string {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function createSelfFillRequest(input: CreateRequestInput): SelfFillRequest {
  return {
    protocolVersion: SELF_FILL_PROTOCOL_VERSION,
    requestId: createId("req"),
    requester: input.requester ?? defaultRequester(),
    purpose: input.purpose,
    retention: input.retention ?? "not_stored",
    fields: input.fields,
    expires: input.expires,
    nonce: createNonce(),
    createdAt: new Date().toISOString()
  };
}

export function defaultRequester(): string {
  if (globalThis.location?.origin) {
    return globalThis.location.origin;
  }

  return "local://selffill";
}

export function isSharedDecision(status: DecisionStatus): boolean {
  return status === "approved" || status === "edited" || status === "derived" || status === "proof_only";
}
