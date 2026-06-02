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
const HTMLElementBase: typeof HTMLElement =
  typeof globalThis.HTMLElement === "function"
    ? globalThis.HTMLElement
    : (class SelfFillServerHTMLElement {} as unknown as typeof HTMLElement);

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

export class SelfFillFieldElement extends HTMLElementBase {
  static formAssociated = true;
  static observedAttributes = [
    "value",
    "checked",
    "required",
    "disabled",
    "readonly",
    "label",
    "helptext",
    "help-text",
    "warning",
    "warning-text",
    "validation-message",
    "invalid-message",
    "no-default-warning",
    "aria-label",
    "purpose",
    "retention",
    "semantic",
    "type",
    "sensitivity"
  ];

  private internalsRef?: ElementInternals;
  private lightDomObserver?: MutationObserver;
  private renderQueued = false;
  protected inputKind: InputKind = "text";

  constructor() {
    super();
    if (typeof this.attachShadow === "function" && !this.shadowRoot) {
      this.attachShadow({ mode: "open" });
    }
    try {
      this.internalsRef = this.attachInternals();
    } catch {
      this.internalsRef = undefined;
    }
  }

  connectedCallback(): void {
    this.render();
    this.startLightDomObserver();
    this.addEventListener(SELFFILL_FIELD_RESPONSE, this.handleFieldResponse as EventListener);
    this.syncFormValue();
  }

  disconnectedCallback(): void {
    this.lightDomObserver?.disconnect();
    this.lightDomObserver = undefined;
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

  get label(): string {
    return this.getAttribute("label") ?? "";
  }

  set label(next: string) {
    setOptionalAttribute(this, "label", next);
  }

  get helpText(): string {
    return this.getAttribute("helptext") ?? this.getAttribute("help-text") ?? "";
  }

  set helpText(next: string) {
    this.removeAttribute("help-text");
    setOptionalAttribute(this, "helptext", next);
  }

  get warningText(): string {
    return this.getAttribute("warning") ?? this.getAttribute("warning-text") ?? "";
  }

  set warningText(next: string) {
    this.removeAttribute("warning-text");
    setOptionalAttribute(this, "warning", next);
  }

  get validationMessage(): string {
    return this.getAttribute("validation-message") ?? this.getAttribute("invalid-message") ?? "";
  }

  set validationMessage(next: string) {
    this.removeAttribute("invalid-message");
    setOptionalAttribute(this, "validation-message", next);
  }

  get required(): boolean {
    return this.hasAttribute("required");
  }

  set required(next: boolean) {
    setBooleanAttribute(this, "required", next);
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(next: boolean) {
    setBooleanAttribute(this, "disabled", next);
  }

  get readOnly(): boolean {
    return this.hasAttribute("readonly");
  }

  set readOnly(next: boolean) {
    setBooleanAttribute(this, "readonly", next);
  }

  get value(): unknown {
    const input = this.inputElement;
    if (this.resolveInputKind() === "checkbox") {
      return Boolean((input as HTMLInputElement | null)?.checked);
    }

    return input?.value ?? this.getAttribute("value") ?? "";
  }

  set value(next: unknown) {
    if (this.resolveInputKind() === "checkbox") {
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
    const required = this.required;
    const label = this.resolveLabel(definition);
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
    if (!this.shadowRoot) {
      return;
    }

    const definition = getFieldDefinition(this.field);
    const label = this.resolveLabel(definition);
    const description = this.resolveHelpText(definition);
    const warning = this.resolveWarningText(definition);
    const inputKind = this.resolveInputKind();
    const validation = this.validate(this.getAttribute("value") ?? (inputKind === "checkbox" ? this.hasAttribute("checked") : ""));
    const validationMessage = this.resolveValidationMessage(validation);
    const required = this.required;
    const disabled = this.disabled;
    const readonly = this.readOnly;
    const value = this.getAttribute("value") ?? "";
    const checked = this.hasAttribute("checked");
    const inputId = `${this.localName}-${this.field.replace(/[^a-z0-9]+/gi, "-")}`;
    const labelId = `${inputId}-label`;
    const descriptionId = `${inputId}-help`;
    const warningId = `${inputId}-warning`;
    const errorId = `${inputId}-error`;
    const describedBy = `${descriptionId} ${warningId} ${errorId}`;
    const commonControlAttributes = [
      `id="${inputId}"`,
      'data-role="input"',
      'data-testid="sf-input"',
      `aria-labelledby="${labelId}"`,
      `aria-describedby="${describedBy}"`,
      `aria-errormessage="${errorId}"`,
      `aria-invalid="${validation.valid ? "false" : "true"}"`,
      `aria-required="${required ? "true" : "false"}"`,
      disabled ? "disabled" : "",
      readonly && inputKind !== "checkbox" ? "readonly" : "",
      required ? "required" : ""
    ].filter(Boolean).join(" ");
    const input = inputKind === "textarea"
      ? `<textarea part="input textarea" ${commonControlAttributes}>${escapeHtml(value)}</textarea>`
      : inputKind === "checkbox"
        ? `<input part="input checkbox" ${commonControlAttributes} type="checkbox" ${checked ? "checked" : ""} />`
        : `<input part="input" ${commonControlAttributes} type="${inputKind}" value="${escapeHtml(value)}" />`;

    this.shadowRoot!.innerHTML = `
      <div part="field" data-field="${escapeHtml(this.field)}">
        <label part="label" id="${labelId}" for="${inputId}">
          <slot name="label">${escapeHtml(label)}</slot>${required ? '<span part="required-indicator" aria-hidden="true"> *</span>' : ""}
        </label>
        <div part="description help-text" id="${descriptionId}">
          <slot name="help">${escapeHtml(description)}</slot>
        </div>
        <div part="warning" id="${warningId}" role="status" aria-live="polite">
          <slot name="warning">${escapeHtml(warning)}</slot>
        </div>
        <div part="control">
          ${input}
          <button part="button fill-button" type="button" data-action="autofill" aria-label="Request ${escapeHtml(label)} from SelfFill vault" aria-describedby="${descriptionId}" ${disabled ? "disabled" : ""}>Fill</button>
        </div>
        <div part="error validation-message" id="${errorId}" data-role="error" role="alert" aria-live="assertive">${escapeHtml(validationMessage)}</div>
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
    const inputKind = this.resolveInputKind();

    if (input && inputKind !== "checkbox") {
      if (this.getAttribute("value") !== input.value) {
        this.setAttribute("value", input.value);
      }
    }
    if (input && inputKind === "checkbox") {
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
    const message = this.resolveValidationMessage(serialized.validation);
    if (error) {
      error.textContent = message;
    }
    input?.setAttribute("aria-invalid", serialized.validation.valid ? "false" : "true");
    this.syncInternalsValidity(serialized, input, message);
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

    if (this.resolveInputKind() === "checkbox") {
      (input as HTMLInputElement).checked = this.hasAttribute("checked");
    } else {
      input.value = this.getAttribute("value") ?? "";
    }

    this.syncFormValue();
  }

  private startLightDomObserver(): void {
    if (typeof MutationObserver === "undefined") {
      return;
    }

    this.lightDomObserver?.disconnect();
    this.lightDomObserver = new MutationObserver(() => this.scheduleRenderAndSync());
    this.lightDomObserver.observe(this, {
      attributes: true,
      attributeFilter: ["slot"],
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  private scheduleRenderAndSync(): void {
    if (this.renderQueued) {
      return;
    }

    this.renderQueued = true;
    queueMicrotask(() => {
      this.renderQueued = false;
      if (!this.isConnected) {
        return;
      }

      this.render();
      this.syncFormValue();
    });
  }

  protected resolveInputKind(): InputKind {
    if (this.localName !== "sf-field") {
      return this.inputKind;
    }

    return parseInputKind(this.getAttribute("input-kind") ?? this.getAttribute("input") ?? this.getAttribute("type")) ?? this.inputKind;
  }

  private resolveLabel(definition: ReturnType<typeof getFieldDefinition>): string {
    return (
      this.getAttribute("label") ??
      this.getAttribute("aria-label") ??
      getNamedSlotText(this, "label") ??
      definition?.label ??
      this.field
    );
  }

  private resolveHelpText(definition: ReturnType<typeof getFieldDefinition>): string {
    return (
      this.getAttribute("helptext") ??
      this.getAttribute("help-text") ??
      getNamedSlotText(this, "help") ??
      definition?.description ??
      "Semantic SelfFill field."
    );
  }

  private resolveWarningText(definition: ReturnType<typeof getFieldDefinition>): string {
    const customWarning =
      this.getAttribute("warning") ??
      this.getAttribute("warning-text") ??
      getNamedSlotText(this, "warning");
    if (customWarning) {
      return customWarning;
    }

    if (this.hasAttribute("no-default-warning")) {
      return "";
    }

    const sensitivity = this.getAttribute("sensitivity") ?? definition?.sensitivity;
    const retention = parseRetention(this.getAttribute("retention"));
    const messages: string[] = [];

    if (sensitivity === "restricted") {
      messages.push("Restricted data: review the purpose before sharing.");
    } else if (sensitivity === "high") {
      messages.push("Sensitive data: confirm this field is necessary.");
    }

    if (retention === "receiver_controlled") {
      messages.push("Retention is controlled by the receiver after submission.");
    }

    return messages.join(" ");
  }

  private resolveValidationMessage(validation: FieldValidationResult): string {
    if (validation.valid) {
      return "";
    }

    return this.validationMessage || validation.errors.join(" ");
  }

  private syncInternalsValidity(
    serialized: SerializedSemanticField,
    input: HTMLInputElement | HTMLTextAreaElement | null,
    message: string
  ): void {
    try {
      if (!this.internalsRef || typeof this.internalsRef.setValidity !== "function") {
        return;
      }

      if (serialized.validation.valid) {
        this.internalsRef.setValidity({});
      } else {
        this.internalsRef.setValidity({ customError: true }, message, input ?? undefined);
      }
    } catch {
      // ElementInternals support varies across test and older browser environments.
    }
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

export class SelfFillFormElement extends HTMLElementBase {
  static observedAttributes = ["purpose", "retention", "submit-to", "label", "helptext", "help-text"];
  private lightDomObserver?: MutationObserver;
  private renderQueued = false;

  constructor() {
    super();
    if (typeof this.attachShadow === "function" && !this.shadowRoot) {
      this.attachShadow({ mode: "open" });
    }
  }

  connectedCallback(): void {
    this.render();
    this.startLightDomObserver();
    this.shadowRoot?.querySelector('[data-action="fill-form"]')?.addEventListener("click", () => this.requestFormValues());
    this.shadowRoot?.querySelector('[data-action="submit-form"]')?.addEventListener("click", () => this.submitSemanticPayload());
    this.addEventListener(SELFFILL_FIELD_RESPONSE, this.handleFormResponse as EventListener);
  }

  disconnectedCallback(): void {
    this.lightDomObserver?.disconnect();
    this.lightDomObserver = undefined;
    this.removeEventListener(SELFFILL_FIELD_RESPONSE, this.handleFormResponse as EventListener);
  }

  attributeChangedCallback(): void {
    if (this.isConnected) {
      this.render();
    }
  }

  get label(): string {
    return this.getAttribute("label") ?? "";
  }

  set label(next: string) {
    setOptionalAttribute(this, "label", next);
  }

  get helpText(): string {
    return this.getAttribute("helptext") ?? this.getAttribute("help-text") ?? "";
  }

  set helpText(next: string) {
    this.removeAttribute("help-text");
    setOptionalAttribute(this, "helptext", next);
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
    if (!this.shadowRoot) {
      return;
    }

    const purpose = this.getAttribute("purpose") ?? "unspecified";
    const retention = this.getAttribute("retention") ?? "not_stored";
    const formTitle = this.label || getNamedSlotText(this, "title") || "Semantic form";
    const formHelp =
      this.helpText ||
      getNamedSlotText(this, "help") ||
      `Purpose: ${purpose}. Retention: ${retention}.`;
    const titleId = `${this.id || "sf-form"}-title`;
    const helpId = `${this.id || "sf-form"}-help`;

    this.shadowRoot!.innerHTML = `
      <div part="header" aria-labelledby="${titleId}" aria-describedby="${helpId}">
        <div>
          <h2 part="title" id="${titleId}"><slot name="title">${escapeHtml(formTitle)}</slot></h2>
          <p part="meta help-text" id="${helpId}"><slot name="help">${escapeHtml(formHelp)}</slot></p>
        </div>
      </div>
      <div part="content">
        <slot></slot>
      </div>
      <div part="actions">
        <button part="button fill-button" type="button" data-action="fill-form" aria-describedby="${helpId}">Fill from vault</button>
        <button part="button submit-button" type="button" data-action="submit-form" aria-describedby="${helpId}">Submit semantic payload</button>
      </div>
    `;
    this.applyStylePack();
  }

  private startLightDomObserver(): void {
    if (typeof MutationObserver === "undefined") {
      return;
    }

    this.lightDomObserver?.disconnect();
    this.lightDomObserver = new MutationObserver(() => this.scheduleRender());
    this.lightDomObserver.observe(this, {
      attributes: true,
      attributeFilter: ["slot"],
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  private scheduleRender(): void {
    if (this.renderQueued) {
      return;
    }

    this.renderQueued = true;
    queueMicrotask(() => {
      this.renderQueued = false;
      if (this.isConnected) {
        this.render();
      }
    });
  }
}

export function defineSelfFillElements(): boolean {
  if (!canDefineCustomElements()) {
    return false;
  }

  defineOnce("sf-form", SelfFillFormElement);
  defineOnce("sf-field", SelfFillGenericFieldElement);
  defineOnce("sf-person-name", SelfFillPersonNameElement);
  defineOnce("sf-email", SelfFillEmailElement);
  defineOnce("sf-phone", SelfFillPhoneElement);
  defineOnce("sf-address", SelfFillAddressElement);
  defineOnce("sf-date-of-birth", SelfFillDateOfBirthElement);
  defineOnce("sf-consent", SelfFillConsentElement);
  return true;
}

defineSelfFillElements();

function defineOnce(tag: string, constructor: CustomElementConstructor): void {
  const registry = globalThis.customElements;
  if (registry && !registry.get(tag)) {
    registry.define(tag, constructor);
  }
}

function canDefineCustomElements(): boolean {
  return typeof globalThis.HTMLElement === "function" && typeof globalThis.customElements !== "undefined";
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

function parseInputKind(value: string | null): InputKind | undefined {
  if (
    value === "text" ||
    value === "email" ||
    value === "tel" ||
    value === "date" ||
    value === "textarea" ||
    value === "checkbox"
  ) {
    return value;
  }

  return undefined;
}

function setOptionalAttribute(element: HTMLElement, name: string, value: string | null | undefined): void {
  if (value == null || value === "") {
    element.removeAttribute(name);
    return;
  }

  element.setAttribute(name, String(value));
}

function setBooleanAttribute(element: HTMLElement, name: string, value: boolean): void {
  if (value) {
    element.setAttribute(name, "");
  } else {
    element.removeAttribute(name);
  }
}

function getNamedSlotText(element: Element, slotName: string): string | undefined {
  const text = Array.from(element.children)
    .filter((child) => child.getAttribute("slot") === slotName)
    .map((child) => child.textContent ?? "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return text || undefined;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
