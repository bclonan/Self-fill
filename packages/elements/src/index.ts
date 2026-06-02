import {
  getFieldDefinition,
  findSemanticFieldElements,
  maskFieldValue,
  resolveSemanticFieldForElement,
  serializeSemanticElement,
  setSemanticElementValue,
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
  type FieldValidationResult,
  type RetentionPolicy,
  type SelfFillResponse,
  type SemanticFieldId,
  type SemanticFormPayload,
  type SerializedSemanticField
} from "@selffill/spec";

type InputKind = "text" | "email" | "tel" | "date" | "textarea" | "checkbox";
type SelfFillStyleTarget = "field" | "form";

export interface SelfFillStylePack {
  name: string;
  label: string;
  fieldCss?: string;
  formCss?: string;
  documentCss?: string;
}

const elementSelector = "sf-form,sf-field,sf-person-name,sf-email,sf-phone,sf-address,sf-date-of-birth,sf-consent";
const stylePacks = new Map<string, SelfFillStylePack>();
let activeStylePackName = "unstyled";

registerSelfFillStylePack({
  name: "unstyled",
  label: "Unstyled"
});

export function registerSelfFillStylePack(stylePack: SelfFillStylePack): void {
  stylePacks.set(stylePack.name, stylePack);
}

export function listSelfFillStylePacks(): SelfFillStylePack[] {
  return Array.from(stylePacks.values());
}

export function getActiveSelfFillStylePack(): SelfFillStylePack {
  return stylePacks.get(activeStylePackName) ?? stylePacks.get("unstyled")!;
}

export function applySelfFillStylePack(name: string): void {
  if (!stylePacks.has(name)) {
    throw new Error(`Unknown SelfFill style pack: ${name}`);
  }

  activeStylePackName = name;
  applyDocumentStylePack();
  for (const element of Array.from(globalThis.document?.querySelectorAll(elementSelector) ?? [])) {
    if (element instanceof SelfFillFormElement) {
      element.applyStylePack();
    } else if (element instanceof SelfFillFieldElement) {
      element.applyStylePack();
    }
  }
}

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

  attributeChangedCallback(name: string): void {
    if (this.isConnected) {
      if (name === "value" || name === "checked") {
        this.syncAttributeState();
      } else {
        this.render();
        this.syncFormValue();
      }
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

  requestValue(): void {
    this.requestVaultValue();
  }

  validate(value: unknown = this.value): FieldValidationResult {
    return validateFieldValue(this.field, value, this.hasAttribute("required"));
  }

  explain(): string {
    return getFieldDefinition(this.field)?.description ?? "A SelfFill semantic field.";
  }

  mask(value: unknown = this.value): string {
    return maskFieldValue(this.field, value);
  }

  applyStylePack(): void {
    applyStylePackToShadow(this, "field");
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
      controlName: requested?.controlName,
      valueType: requested?.valueType,
      label,
      required,
      value,
      purpose: this.getAttribute("purpose") ?? undefined,
      retention: parseRetention(this.getAttribute("retention")),
      sensitivity: requested?.sensitivity ?? definition?.sensitivity,
      schemaId: definition?.schemaId,
      disabled: this.hasAttribute("disabled"),
      readonly: this.hasAttribute("readonly"),
      context: requested?.context,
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
      ? `<textarea id="${inputId}" part="input textarea" data-role="input" data-testid="sf-input" ${requiredMark}>${escapeHtml(value)}</textarea>`
      : this.inputKind === "checkbox"
        ? `<input id="${inputId}" part="input checkbox" data-role="input" data-testid="sf-input" type="checkbox" ${checked ? "checked" : ""} ${requiredMark} />`
        : `<input id="${inputId}" part="input" data-role="input" data-testid="sf-input" type="${this.inputKind}" value="${escapeHtml(value)}" ${requiredMark} />`;

    this.shadowRoot!.innerHTML = `
      <div part="field" data-field="${escapeHtml(this.field)}">
        <label part="label" for="${inputId}">${escapeHtml(label)}${required ? " *" : ""}</label>
        <div part="description">${escapeHtml(description)}</div>
        <div part="control">
          ${input}
          <button part="button fill-button" type="button" data-action="autofill" aria-label="Request ${escapeHtml(label)} from SelfFill vault">Fill</button>
        </div>
        <div part="error" data-role="error" aria-live="polite"></div>
      </div>
    `;
    this.applyStylePack();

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

  private syncAttributeState(): void {
    const input = this.inputElement;
    if (!input) {
      this.render();
      this.syncFormValue();
      return;
    }

    if (this.inputKind === "checkbox") {
      (input as HTMLInputElement).checked = this.hasAttribute("checked");
    } else {
      input.value = this.getAttribute("value") ?? "";
    }

    this.syncFormValue();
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
    const fieldEntries: SerializedSemanticField[] = [];
    let consent: SerializedSemanticField | undefined;

    for (const element of findSemanticFieldElements(this)) {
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
      formId: this.id || createId("form"),
      requester: defaultRequester(),
      purpose: this.getAttribute("purpose") ?? "unspecified",
      retention: parseRetention(this.getAttribute("retention")) ?? "not_stored",
      submitTo: this.getAttribute("submit-to") ?? undefined,
      fieldEntries,
      fields,
      consent,
      createdAt: new Date().toISOString()
    };
  }

  applyStylePack(): void {
    applyStylePackToShadow(this, "form");
  }

  private requestFormValues(): void {
    const requested = findSemanticFieldElements(this)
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

    for (const element of findSemanticFieldElements(this)) {
      const field = toRequestedField(element)?.field;
      const approved = field ? response.approvedFields[field] : undefined;
      if (!approved || approved.share === "proof_only") {
        continue;
      }
      setSemanticElementValue(element, approved.value);
    }
  };

  private render(): void {
    const purpose = this.getAttribute("purpose") ?? "unspecified";
    const retention = this.getAttribute("retention") ?? "not_stored";

    this.shadowRoot!.innerHTML = `
      <div part="header">
        <div>
          <h2 part="title">Semantic form</h2>
          <p part="meta">Purpose: ${escapeHtml(purpose)} - Retention: ${escapeHtml(retention)}</p>
        </div>
      </div>
      <div part="content">
        <slot></slot>
      </div>
      <div part="actions">
        <button part="button fill-button" type="button" data-action="fill-form">Fill from vault</button>
        <button part="button submit-button" type="button" data-action="submit-form">Submit semantic payload</button>
      </div>
    `;
    this.applyStylePack();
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

function applyStylePackToShadow(element: HTMLElement, target: SelfFillStyleTarget): void {
  const root = element.shadowRoot;
  if (!root) {
    return;
  }

  const stylePack = getActiveSelfFillStylePack();
  const css = target === "field" ? stylePack.fieldCss : stylePack.formCss;
  const existing = root.querySelector<HTMLStyleElement>('style[data-sf-style-pack="true"]');

  if (!css?.trim()) {
    existing?.remove();
    return;
  }

  const style = existing ?? element.ownerDocument.createElement("style");
  style.dataset.sfStylePack = "true";
  style.textContent = css;

  if (!existing) {
    root.prepend(style);
  }
}

function applyDocumentStylePack(): void {
  const runtimeDocument = globalThis.document;
  if (!runtimeDocument?.head) {
    return;
  }

  const stylePack = getActiveSelfFillStylePack();
  const existing = runtimeDocument.querySelector<HTMLStyleElement>('style[data-sf-document-style-pack="true"]');

  if (!stylePack.documentCss?.trim()) {
    existing?.remove();
    runtimeDocument.documentElement.dataset.sfStylePack = stylePack.name;
    return;
  }

  const style = existing ?? runtimeDocument.createElement("style");
  style.dataset.sfDocumentStylePack = "true";
  style.textContent = stylePack.documentCss;
  runtimeDocument.documentElement.dataset.sfStylePack = stylePack.name;

  if (!existing) {
    runtimeDocument.head.append(style);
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
