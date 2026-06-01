import {
  getFieldDefinition,
  resolveSemanticFieldForElement,
  toRequestedField,
  validateFieldValue
} from "@selffill/registry";
import {
  createId,
  createSelfFillRequest,
  defaultRequester,
  SELF_FILL_PROTOCOL_VERSION,
  SELFFILL_FIELD_RESPONSE,
  SELFFILL_REQUEST_FIELD,
  SELFFILL_SUBMIT,
  type RetentionPolicy,
  type SelfFillResponse,
  type SemanticFieldId,
  type SemanticFormPayload,
  type SerializedSemanticField
} from "@selffill/spec";

type InputKind = "text" | "email" | "tel" | "date" | "textarea" | "checkbox";

const fieldSelector = "sf-field,sf-person-name,sf-email,sf-phone,sf-address,sf-date-of-birth,sf-consent";

export class SelfFillFieldElement extends HTMLElement {
  static formAssociated = true;
  static observedAttributes = [
    "value",
    "checked",
    "required",
    "label",
    "purpose",
    "retention",
    "semantic",
    "type",
    "sensitivity"
  ];

  private internalsRef?: ElementInternals;
  protected inputKind: InputKind = "text";

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    try {
      this.internalsRef = this.attachInternals();
    } catch {
      this.internalsRef = undefined;
    }
  }

  connectedCallback(): void {
    this.render();
    this.addEventListener(SELFFILL_FIELD_RESPONSE, this.handleFieldResponse as EventListener);
    this.syncFormValue();
  }

  disconnectedCallback(): void {
    this.removeEventListener(SELFFILL_FIELD_RESPONSE, this.handleFieldResponse as EventListener);
  }

  attributeChangedCallback(): void {
    if (this.isConnected) {
      this.render();
      this.syncFormValue();
    }
  }

  get field(): SemanticFieldId {
    return resolveSemanticFieldForElement(this) ?? "unknown.field";
  }

  get value(): unknown {
    const input = this.inputElement;
    if (this.inputKind === "checkbox") {
      return Boolean((input as HTMLInputElement | null)?.checked);
    }

    return input?.value ?? this.getAttribute("value") ?? "";
  }

  set value(next: unknown) {
    if (this.inputKind === "checkbox") {
      if (next === true || next === "true" || next === "on") {
        this.setAttribute("checked", "");
      } else {
        this.removeAttribute("checked");
      }
      return;
    }

    this.setAttribute("value", next == null ? "" : String(next));
  }

  serialize(): SerializedSemanticField {
    const requested = toRequestedField(this);
    const field = requested?.field ?? this.field;
    const definition = getFieldDefinition(field);
    const required = this.hasAttribute("required");
    const label = this.getAttribute("label") ?? definition?.label ?? field;
    const value = this.value;

    return {
      field,
      elementTag: this.tagName.toLowerCase(),
      label,
      required,
      value,
      purpose: this.getAttribute("purpose") ?? undefined,
      retention: parseRetention(this.getAttribute("retention")),
      sensitivity: requested?.sensitivity ?? definition?.sensitivity,
      schemaId: definition?.schemaId,
      validation: validateFieldValue(field, value, required)
    };
  }

  protected render(): void {
    const definition = getFieldDefinition(this.field);
    const label = this.getAttribute("label") ?? definition?.label ?? this.field;
    const description = definition?.description ?? "Semantic SelfFill field.";
    const required = this.hasAttribute("required");
    const value = this.getAttribute("value") ?? "";
    const checked = this.hasAttribute("checked");
    const inputId = `${this.localName}-${this.field.replace(/[^a-z0-9]+/gi, "-")}`;
    const requiredMark = required ? " required" : "";
    const input = this.inputKind === "textarea"
      ? `<textarea id="${inputId}" data-role="input" data-testid="sf-input" ${requiredMark}>${escapeHtml(value)}</textarea>`
      : this.inputKind === "checkbox"
        ? `<input id="${inputId}" data-role="input" data-testid="sf-input" type="checkbox" ${checked ? "checked" : ""} ${requiredMark} />`
        : `<input id="${inputId}" data-role="input" data-testid="sf-input" type="${this.inputKind}" value="${escapeHtml(value)}" ${requiredMark} />`;

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
          color: #172033;
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .field {
          display: grid;
          gap: 6px;
        }
        label {
          font-weight: 650;
          font-size: 13px;
          line-height: 1.25;
        }
        .description {
          color: #64748b;
          font-size: 12px;
          line-height: 1.35;
        }
        .control {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 8px;
          align-items: stretch;
        }
        input,
        textarea {
          width: 100%;
          min-height: 40px;
          box-sizing: border-box;
          border: 1px solid #b6c4d7;
          border-radius: 6px;
          background: #ffffff;
          color: #172033;
          padding: 8px 10px;
          font: inherit;
        }
        input[type="checkbox"] {
          width: 22px;
          min-height: 22px;
          align-self: center;
        }
        textarea {
          min-height: 76px;
          resize: vertical;
        }
        button {
          border: 1px solid #94a3b8;
          border-radius: 6px;
          background: #f8fafc;
          color: #172033;
          font: inherit;
          font-weight: 650;
          padding: 0 10px;
          cursor: pointer;
        }
        .error {
          min-height: 16px;
          color: #b42318;
          font-size: 12px;
        }
      </style>
      <div class="field">
        <label for="${inputId}">${escapeHtml(label)}${required ? " *" : ""}</label>
        <div class="description">${escapeHtml(description)}</div>
        <div class="control">
          ${input}
          <button type="button" data-action="autofill" aria-label="Request ${escapeHtml(label)} from SelfFill vault">Fill</button>
        </div>
        <div class="error" data-role="error" aria-live="polite"></div>
      </div>
    `;

    this.shadowRoot?.querySelector('[data-action="autofill"]')?.addEventListener("click", () => {
      this.requestVaultValue();
    });
    this.inputElement?.addEventListener("input", () => this.syncFormValue());
    this.inputElement?.addEventListener("change", () => this.syncFormValue());
  }

  protected requestVaultValue(): void {
    const requested = toRequestedField(this);
    if (!requested) {
      return;
    }

    this.dispatchEvent(
      new CustomEvent(SELFFILL_REQUEST_FIELD, {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          request: createSelfFillRequest({
            requester: defaultRequester(),
            purpose: this.getAttribute("purpose") ?? "field_autofill",
            retention: parseRetention(this.getAttribute("retention")) ?? "not_stored",
            fields: [requested]
          })
        }
      })
    );
  }

  private handleFieldResponse = (event: CustomEvent<{ response?: SelfFillResponse }>) => {
    const response = event.detail?.response;
    const approved = response?.approvedFields[this.field];
    if (!approved || approved.share === "proof_only") {
      return;
    }

    this.value = approved.value;
    this.syncFormValue();
  };

  private syncFormValue(): void {
    const serialized = this.serialize();
    const input = this.inputElement;

    if (input && this.inputKind !== "checkbox") {
      if (this.getAttribute("value") !== input.value) {
        this.setAttribute("value", input.value);
      }
    }
    if (input && this.inputKind === "checkbox") {
      if ((input as HTMLInputElement).checked) {
        if (!this.hasAttribute("checked")) {
          this.setAttribute("checked", "");
        }
      } else {
        if (this.hasAttribute("checked")) {
          this.removeAttribute("checked");
        }
      }
    }

    this.internalsRef?.setFormValue(
      typeof serialized.value === "boolean" ? String(serialized.value) : String(serialized.value ?? "")
    );

    const error = this.shadowRoot?.querySelector<HTMLElement>('[data-role="error"]');
    if (error) {
      error.textContent = serialized.validation.valid ? "" : serialized.validation.errors.join(" ");
    }
  }

  private get inputElement(): HTMLInputElement | HTMLTextAreaElement | null {
    return this.shadowRoot?.querySelector('[data-role="input"]') ?? null;
  }
}

export class SelfFillGenericFieldElement extends SelfFillFieldElement {}

export class SelfFillPersonNameElement extends SelfFillFieldElement {
  protected inputKind: InputKind = "text";
}

export class SelfFillEmailElement extends SelfFillFieldElement {
  protected inputKind: InputKind = "email";
}

export class SelfFillPhoneElement extends SelfFillFieldElement {
  protected inputKind: InputKind = "tel";
}

export class SelfFillAddressElement extends SelfFillFieldElement {
  protected inputKind: InputKind = "textarea";
}

export class SelfFillDateOfBirthElement extends SelfFillFieldElement {
  protected inputKind: InputKind = "date";
}

export class SelfFillConsentElement extends SelfFillFieldElement {
  protected inputKind: InputKind = "checkbox";
}

export class SelfFillFormElement extends HTMLElement {
  static observedAttributes = ["purpose", "retention", "submit-to"];

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback(): void {
    this.render();
    this.shadowRoot?.querySelector('[data-action="fill-form"]')?.addEventListener("click", () => this.requestFormValues());
    this.shadowRoot?.querySelector('[data-action="submit-form"]')?.addEventListener("click", () => this.submitSemanticPayload());
    this.addEventListener(SELFFILL_FIELD_RESPONSE, this.handleFormResponse as EventListener);
  }

  disconnectedCallback(): void {
    this.removeEventListener(SELFFILL_FIELD_RESPONSE, this.handleFormResponse as EventListener);
  }

  attributeChangedCallback(): void {
    if (this.isConnected) {
      this.render();
    }
  }

  collectPayload(): SemanticFormPayload {
    const fields: Record<SemanticFieldId, SerializedSemanticField> = {};
    let consent: SerializedSemanticField | undefined;

    for (const element of this.querySelectorAll<SelfFillFieldElement>(fieldSelector)) {
      const serialized = element.serialize();
      if (serialized.field === "consent.user.approval") {
        consent = serialized;
      }
      fields[serialized.field] = serialized;
    }

    return {
      protocolVersion: SELF_FILL_PROTOCOL_VERSION,
      formId: this.id || createId("form"),
      requester: defaultRequester(),
      purpose: this.getAttribute("purpose") ?? "unspecified",
      retention: parseRetention(this.getAttribute("retention")) ?? "not_stored",
      fields,
      consent,
      createdAt: new Date().toISOString()
    };
  }

  private requestFormValues(): void {
    const requested = Array.from(this.querySelectorAll(fieldSelector))
      .map((element) => toRequestedField(element))
      .filter((field): field is NonNullable<typeof field> => Boolean(field));

    this.dispatchEvent(
      new CustomEvent(SELFFILL_REQUEST_FIELD, {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          request: createSelfFillRequest({
            requester: defaultRequester(),
            purpose: this.getAttribute("purpose") ?? "form_autofill",
            retention: parseRetention(this.getAttribute("retention")) ?? "not_stored",
            fields: requested
          })
        }
      })
    );
  }

  private submitSemanticPayload(): void {
    const payload = this.collectPayload();
    this.dispatchEvent(
      new CustomEvent(SELFFILL_SUBMIT, {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { payload }
      })
    );
  }

  private handleFormResponse = (event: CustomEvent<{ response?: SelfFillResponse }>) => {
    const response = event.detail?.response;
    if (!response) {
      return;
    }

    for (const element of this.querySelectorAll<SelfFillFieldElement>(fieldSelector)) {
      const approved = response.approvedFields[element.field];
      if (!approved || approved.share === "proof_only") {
        continue;
      }
      element.value = approved.value;
    }
  };

  private render(): void {
    const purpose = this.getAttribute("purpose") ?? "unspecified";
    const retention = this.getAttribute("retention") ?? "not_stored";

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
          border: 1px solid #c7d2e4;
          border-radius: 8px;
          background: #ffffff;
          color: #172033;
          overflow: hidden;
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .header,
        .actions {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          align-items: center;
          padding: 14px 16px;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
        }
        .actions {
          justify-content: flex-end;
          border-top: 1px solid #e2e8f0;
          border-bottom: 0;
        }
        h2 {
          margin: 0;
          font-size: 16px;
          line-height: 1.25;
        }
        p {
          margin: 4px 0 0;
          color: #64748b;
          font-size: 12px;
        }
        .content {
          display: grid;
          gap: 14px;
          padding: 16px;
        }
        button {
          min-height: 36px;
          border: 1px solid #94a3b8;
          border-radius: 6px;
          background: #ffffff;
          color: #172033;
          padding: 0 12px;
          font: inherit;
          font-weight: 650;
          cursor: pointer;
        }
        button[data-action="submit-form"] {
          background: #0f766e;
          color: #ffffff;
          border-color: #0f766e;
        }
      </style>
      <div class="header">
        <div>
          <h2>Semantic form</h2>
          <p>Purpose: ${escapeHtml(purpose)} · Retention: ${escapeHtml(retention)}</p>
        </div>
      </div>
      <div class="content">
        <slot></slot>
      </div>
      <div class="actions">
        <button type="button" data-action="fill-form">Fill from vault</button>
        <button type="button" data-action="submit-form">Submit semantic payload</button>
      </div>
    `;
  }
}

export function defineSelfFillElements(): void {
  defineOnce("sf-form", SelfFillFormElement);
  defineOnce("sf-field", SelfFillGenericFieldElement);
  defineOnce("sf-person-name", SelfFillPersonNameElement);
  defineOnce("sf-email", SelfFillEmailElement);
  defineOnce("sf-phone", SelfFillPhoneElement);
  defineOnce("sf-address", SelfFillAddressElement);
  defineOnce("sf-date-of-birth", SelfFillDateOfBirthElement);
  defineOnce("sf-consent", SelfFillConsentElement);
}

defineSelfFillElements();

function defineOnce(tag: string, constructor: CustomElementConstructor): void {
  if (!customElements.get(tag)) {
    customElements.define(tag, constructor);
  }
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
