import { createReceiptSignature } from "@selffill/crypto";
import {
  getFieldDefinition,
  findSemanticFieldElements,
  maskFieldValue,
  serializeSemanticElement,
  setSemanticElementValue,
  toRequestedField,
  validateFieldValue
} from "@selffill/registry";
import {
  createId,
  createSelfFillRequest,
  defaultRequester,
  isSharedDecision,
  SELF_FILL_PROTOCOL_VERSION,
  SELFFILL_FIELD_RESPONSE,
  SELFFILL_REQUEST_FIELD,
  SELFFILL_SUBMIT,
  SELFFILL_SUBMIT_RESULT,
  type ApprovedFieldPayload,
  type CreateRequestInput,
  type DecisionStatus,
  type RetentionPolicy,
  type RuntimeSubmitResult,
  type SelfFillDecision,
  type SelfFillRequest,
  type SelfFillResponse,
  type SelfFillRuntimeConfig,
  type SelfFillReceipt,
  type SemanticFieldId,
  type SemanticFormPayload,
  type SerializedSemanticField,
  type ShareMode,
  type SubmissionAdapter,
  type VaultProvider
} from "@selffill/spec";
import { createLocalVaultProvider } from "@selffill/vault-local";

export interface SelfFillRuntime {
  readonly vaultProvider: VaultProvider;
  registerVaultProvider(provider: VaultProvider): void;
  requestFields(input: CreateRequestInput | SelfFillRequest): Promise<SelfFillResponse>;
  collectForm(formElement: Element): SemanticFormPayload;
  submit(formPayload: SemanticFormPayload): Promise<RuntimeSubmitResult>;
  getReceipts(): Promise<SelfFillReceipt[]>;
  destroy(): void;
}

interface RuntimeEventDetail {
  request?: CreateRequestInput | SelfFillRequest;
  field?: SemanticFieldId;
  fields?: Array<{ field: SemanticFieldId }>;
}

type ConsentDecisionInput = SelfFillDecision & {
  label: string;
  sensitivity: string;
  maskedValue: string;
};

export function createSelfFillRuntime(config: SelfFillRuntimeConfig = {}): SelfFillRuntime {
  const runtimeDocument = config.document ?? globalThis.document;
  let vaultProvider = config.vaultProvider ?? createLocalVaultProvider();
  const requester = config.requester ?? defaultRequester();
  const consentMode = config.consentMode ?? "explicit";
  const receiptsEnabled = config.receipts ?? true;
  const submitter = config.submitter ?? createNoopSubmitter();

  const requestHandler = (event: Event) => {
    const customEvent = event as CustomEvent<RuntimeEventDetail>;
    const target = event.target;
    const request = normalizeEventRequest(customEvent.detail, requester);
    if (!request || !canDispatchEvent(target)) {
      return;
    }

    event.preventDefault();
    void runtime.requestFields(request).then((response) => {
      target.dispatchEvent(
        new CustomEvent(SELFFILL_FIELD_RESPONSE, {
          bubbles: true,
          composed: true,
          detail: { response }
        })
      );
    });
  };

  const submitHandler = (event: Event) => {
    const customEvent = event as CustomEvent<{ payload?: SemanticFormPayload }>;
    const payload = customEvent.detail?.payload;
    const target = event.target;
    if (!payload || !canDispatchEvent(target)) {
      return;
    }

    void runtime.submit(payload).then((result) => {
      target.dispatchEvent(
        new CustomEvent(SELFFILL_SUBMIT_RESULT, {
          bubbles: true,
          composed: true,
          detail: { result }
        })
      );
    });
  };

  runtimeDocument?.addEventListener(SELFFILL_REQUEST_FIELD, requestHandler);
  runtimeDocument?.addEventListener(SELFFILL_SUBMIT, submitHandler);

  const runtime: SelfFillRuntime = {
    get vaultProvider() {
      return vaultProvider;
    },
    registerVaultProvider(provider: VaultProvider) {
      vaultProvider = provider;
    },
    async requestFields(input: CreateRequestInput | SelfFillRequest): Promise<SelfFillResponse> {
      const request = isSelfFillRequest(input)
        ? input
        : createSelfFillRequest({
            requester,
            purpose: input.purpose,
            retention: input.retention,
            fields: input.fields,
            expires: input.expires
          });

      const decisions = await buildDecisions(request, vaultProvider, consentMode, runtimeDocument);
      const approvedFields = createApprovedFields(decisions, request);
      const response: SelfFillResponse = {
        protocolVersion: SELF_FILL_PROTOCOL_VERSION,
        requestId: request.requestId,
        requester: request.requester,
        approvedFields,
        decisions,
        expires: request.expires,
        createdAt: new Date().toISOString()
      };

      if (receiptsEnabled && vaultProvider.isUnlocked()) {
        const receipt = await createReceipt(request, decisions, vaultProvider);
        response.signature = receipt.signature;
        await vaultProvider.appendReceipt(receipt);
      }

      return response;
    },
    collectForm(formElement: Element): SemanticFormPayload {
      const purpose = formElement.getAttribute("purpose") ?? "unspecified";
      const retention = parseRetention(formElement.getAttribute("retention")) ?? "not_stored";
      const fields: Record<SemanticFieldId, SerializedSemanticField> = {};
      const fieldEntries: SerializedSemanticField[] = [];
      let consent: SerializedSemanticField | undefined;

      for (const element of findSemanticFieldElements(formElement)) {
        const serialized = serializeSemanticElement(element);
        if (!serialized) {
          continue;
        }

        fieldEntries.push(serialized);
        if (serialized.field === "consent.user.approval") {
          consent = serialized;
        }
        fields[serialized.field] = serialized;
      }

      return {
        protocolVersion: SELF_FILL_PROTOCOL_VERSION,
        formId: formElement.getAttribute("id") ?? createId("form"),
        requester,
        purpose,
        retention,
        submitTo: formElement.getAttribute("submit-to") ?? undefined,
        fieldEntries,
        fields,
        consent,
        createdAt: new Date().toISOString()
      };
    },
    async submit(formPayload: SemanticFormPayload): Promise<RuntimeSubmitResult> {
      return submitter(formPayload);
    },
    async getReceipts(): Promise<SelfFillReceipt[]> {
      if (!vaultProvider.isUnlocked()) {
        return [];
      }
      return vaultProvider.getReceipts();
    },
    destroy(): void {
      runtimeDocument?.removeEventListener(SELFFILL_REQUEST_FIELD, requestHandler);
      runtimeDocument?.removeEventListener(SELFFILL_SUBMIT, submitHandler);
    }
  };

  return runtime;
}

function createNoopSubmitter(): SubmissionAdapter {
  return async (payload) => ({
    ok: true,
    payload,
    submittedAt: new Date().toISOString(),
    destination: payload.submitTo
  });
}

function canDispatchEvent(target: EventTarget | null): target is EventTarget {
  return Boolean(target && typeof target.dispatchEvent === "function");
}

async function buildDecisions(
  request: SelfFillRequest,
  vaultProvider: VaultProvider,
  consentMode: "explicit" | "implicit",
  runtimeDocument: Document | undefined
): Promise<SelfFillDecision[]> {
  const inputs: ConsentDecisionInput[] = [];

  for (const requested of request.fields) {
    let value: unknown;
    if (vaultProvider.isUnlocked()) {
      value = await vaultProvider.getField(requested.field);
    }

    const definition = getFieldDefinition(requested.field);
    const validation = validateFieldValue(requested.field, value, requested.required);
    const status: DecisionStatus = value === undefined || value === "" ? "denied" : "approved";

    inputs.push({
      field: requested.field,
      status,
      value,
      share: requested.share ?? "exact",
      reason: value === undefined || value === "" ? "No vault value available." : undefined,
      validation,
      label: requested.label ?? definition?.label ?? requested.field,
      sensitivity: requested.sensitivity ?? definition?.sensitivity ?? "medium",
      maskedValue: maskFieldValue(requested.field, value)
    });
  }

  if (consentMode === "implicit" || !runtimeDocument?.body) {
    return inputs.map(({ label, sensitivity, maskedValue, ...decision }) => decision);
  }

  return showConsentModal(runtimeDocument, request, inputs);
}

function createApprovedFields(
  decisions: SelfFillDecision[],
  request: SelfFillRequest
): Record<SemanticFieldId, ApprovedFieldPayload> {
  const approvedFields: Record<SemanticFieldId, ApprovedFieldPayload> = {};

  for (const decision of decisions) {
    if (!isSharedDecision(decision.status)) {
      continue;
    }

    const requested = request.fields.find((field) => field.field === decision.field);
    const definition = getFieldDefinition(decision.field);
    const share: ShareMode = decision.share ?? requested?.share ?? "exact";

    approvedFields[decision.field] = {
      field: decision.field,
      value: decision.status === "proof_only" ? { proof: true } : decision.value,
      share,
      sensitivity: requested?.sensitivity ?? definition?.sensitivity,
      validation: decision.validation ?? validateFieldValue(decision.field, decision.value, requested?.required)
    };
  }

  return approvedFields;
}

async function createReceipt(
  request: SelfFillRequest,
  decisions: SelfFillDecision[],
  vaultProvider: VaultProvider
): Promise<SelfFillReceipt> {
  const receipts = await vaultProvider.getReceipts();
  const previous = receipts.at(-1)?.signature.value;
  const body = {
    protocolVersion: SELF_FILL_PROTOCOL_VERSION,
    receiptId: createId("receipt"),
    requestId: request.requestId,
    requester: request.requester,
    purpose: request.purpose,
    retention: request.retention,
    fieldsRequested: request.fields.map((field) => field.field),
    fieldsShared: decisions.filter((decision) => isSharedDecision(decision.status)).map((decision) => decision.field),
    fieldsDenied: decisions.filter((decision) => decision.status === "denied").map((decision) => decision.field),
    decisions: decisions.map((decision) => ({
      field: decision.field,
      status: decision.status,
      share: decision.share,
      reason: decision.reason
    })),
    timestamp: new Date().toISOString(),
    expires: request.expires
  };

  return {
    ...body,
    signature: await createReceiptSignature(body, previous)
  };
}

function normalizeEventRequest(
  detail: RuntimeEventDetail | undefined,
  requester: string
): CreateRequestInput | SelfFillRequest | undefined {
  if (!detail) {
    return undefined;
  }

  if (detail.request) {
    return detail.request;
  }

  if (detail.field) {
    return {
      requester,
      purpose: "field_autofill",
      retention: "not_stored",
      fields: [{ field: detail.field }]
    };
  }

  if (detail.fields?.length) {
    return {
      requester,
      purpose: "form_autofill",
      retention: "not_stored",
      fields: detail.fields
    };
  }

  return undefined;
}

function isSelfFillRequest(input: CreateRequestInput | SelfFillRequest): input is SelfFillRequest {
  return "requestId" in input && "protocolVersion" in input;
}

function parseRetention(value: string | null): RetentionPolicy | undefined {
  if (
    value === "not_stored" ||
    value === "session_only" ||
    value === "30_days" ||
    value === "receiver_controlled"
  ) {
    return value;
  }

  return undefined;
}

function showConsentModal(
  runtimeDocument: Document,
  request: SelfFillRequest,
  inputs: ConsentDecisionInput[]
): Promise<SelfFillDecision[]> {
  return new Promise((resolve) => {
    const HTMLElementRef = globalThis.HTMLElement;
    const previousFocus =
      typeof HTMLElementRef === "function" && runtimeDocument.activeElement instanceof HTMLElementRef
        ? runtimeDocument.activeElement
        : undefined;
    const overlay = runtimeDocument.createElement("div");
    overlay.className = "sf-consent-overlay";
    overlay.dataset.testid = "sf-consent-modal";
    overlay.innerHTML = `
      <div class="sf-consent-dialog" role="dialog" aria-modal="true" aria-labelledby="sf-consent-title" aria-describedby="sf-consent-description" tabindex="-1">
        <style>
          .sf-consent-overlay {
            position: fixed;
            inset: 0;
            z-index: 2147483647;
            display: grid;
            place-items: center;
            background: rgba(15, 23, 42, 0.42);
            color: #172033;
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          }
          .sf-consent-dialog {
            width: min(760px, calc(100vw - 32px));
            max-height: calc(100vh - 32px);
            overflow: auto;
            background: #ffffff;
            border: 1px solid #c7d2e4;
            border-radius: 8px;
            box-shadow: 0 24px 64px rgba(15, 23, 42, 0.24);
          }
          .sf-consent-header,
          .sf-consent-actions {
            padding: 16px 18px;
            border-bottom: 1px solid #e2e8f0;
          }
          .sf-consent-actions {
            border-top: 1px solid #e2e8f0;
            border-bottom: 0;
            display: flex;
            justify-content: flex-end;
            gap: 10px;
          }
          .sf-consent-header h2 {
            margin: 0 0 6px;
            font-size: 18px;
            line-height: 1.25;
          }
          .sf-consent-header p {
            margin: 0;
            color: #334155;
            font-size: 13px;
          }
          .sf-consent-body {
            padding: 0 18px 8px;
          }
          .sf-consent-row {
            display: grid;
            grid-template-columns: minmax(120px, 1fr) 112px minmax(150px, 1.2fr) 128px;
            gap: 10px;
            align-items: center;
            padding: 12px 0;
            border-bottom: 1px solid #eef2f7;
          }
          .sf-consent-row label {
            font-weight: 650;
            font-size: 13px;
          }
          .sf-consent-row small {
            display: block;
            margin-top: 4px;
            color: #334155;
            font-weight: 450;
          }
          .sf-consent-row input,
          .sf-consent-row select {
            width: 100%;
            box-sizing: border-box;
            border: 1px solid #bac6d8;
            border-radius: 6px;
            min-height: 36px;
            padding: 7px 9px;
            font: inherit;
          }
          .sf-consent-row output {
            font-size: 12px;
            color: #334155;
          }
          .sf-consent-actions button {
            border: 1px solid #9fb0c6;
            border-radius: 6px;
            background: #ffffff;
            min-height: 36px;
            padding: 0 14px;
            font-weight: 650;
            cursor: pointer;
          }
          .sf-consent-actions [data-action="approve"] {
            background: #064e3b;
            color: #ffffff;
            border-color: #064e3b;
          }
          .sf-consent-row input:focus-visible,
          .sf-consent-row select:focus-visible,
          .sf-consent-actions button:focus-visible,
          .sf-consent-dialog:focus-visible {
            outline: 3px solid #1d4ed8;
            outline-offset: 2px;
          }
          @media (max-width: 720px) {
            .sf-consent-row {
              grid-template-columns: 1fr;
            }
          }
        </style>
        <div class="sf-consent-header">
          <h2 id="sf-consent-title">Review SelfFill request</h2>
          <p id="sf-consent-description">${escapeHtml(request.requester)} is asking for ${inputs.length} field(s) for ${escapeHtml(request.purpose)}. Retention: ${escapeHtml(request.retention)}.</p>
        </div>
        <div class="sf-consent-body">
          ${inputs
            .map(
              (input, index) => `
                <div class="sf-consent-row" data-field="${escapeHtml(input.field)}">
                  <label for="sf-consent-value-${index}">
                    ${escapeHtml(input.label)}
                    <small>${escapeHtml(input.field)} - ${escapeHtml(input.sensitivity)}</small>
                  </label>
                  <output>${escapeHtml(input.maskedValue || "No vault value")}</output>
                  <input id="sf-consent-value-${index}" data-role="value" value="${escapeHtml(input.value == null ? "" : String(input.value))}" />
                  <select data-role="status" aria-label="${escapeHtml(input.label)} decision">
                    <option value="approved" ${input.status === "approved" ? "selected" : ""}>Approve</option>
                    <option value="edited">Approve edited</option>
                    <option value="proof_only">Proof only</option>
                    <option value="denied" ${input.status === "denied" ? "selected" : ""}>Deny</option>
                  </select>
                </div>
              `
            )
            .join("")}
        </div>
        <div class="sf-consent-actions">
          <button type="button" data-action="deny">Deny all</button>
          <button type="button" data-action="approve">Share selected</button>
        </div>
      </div>
    `;

    const finish = (denyAll: boolean) => {
      const decisions = inputs.map((input) => {
        const row = overlay.querySelector<HTMLElement>(`[data-field="${cssEscape(input.field)}"]`);
        const valueInput = row?.querySelector<HTMLInputElement>('[data-role="value"]');
        const statusInput = row?.querySelector<HTMLSelectElement>('[data-role="status"]');
        const status = denyAll ? "denied" : ((statusInput?.value as DecisionStatus | undefined) ?? input.status);
        const value = status === "denied" ? undefined : valueInput?.value;

        return {
          field: input.field,
          status,
          value,
          share: status === "proof_only" ? "proof_only" : input.share,
          reason: status === "denied" ? "Denied by user." : undefined,
          validation: validateFieldValue(input.field, value, status !== "denied")
        } satisfies SelfFillDecision;
      });

      overlay.remove();
      previousFocus?.focus();
      resolve(decisions);
    };

    const getFocusable = () =>
      Array.from(
        overlay.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => !element.hasAttribute("hidden"));

    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(true);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = getFocusable();
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable.at(-1)!;
      if (event.shiftKey && runtimeDocument.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && runtimeDocument.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    overlay.querySelector('[data-action="approve"]')?.addEventListener("click", () => finish(false));
    overlay.querySelector('[data-action="deny"]')?.addEventListener("click", () => finish(true));

    runtimeDocument.body.append(overlay);
    (overlay.querySelector('[data-action="approve"]') as HTMLElement | null)?.focus();
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cssEscape(value: string): string {
  if ("CSS" in globalThis && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }

  return value.replace(/"/g, '\\"');
}
