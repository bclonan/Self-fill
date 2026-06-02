import type {
  FieldValidationResult,
  SemanticBlockAttachment,
  SemanticElementAdapter,
  RetentionPolicy,
  SemanticFieldDefinition,
  SemanticFieldId,
  SelfFillRequestedField,
  SerializedSemanticField
} from "@selffill/spec";

const personNameSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "SelfFill.PersonName.v1",
  title: "SelfFill Person Name",
  type: "string",
  minLength: 1
};

const dateSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "SelfFill.DateOfBirth.v1",
  title: "SelfFill Date Of Birth",
  type: "string",
  format: "date"
};

const emailSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "SelfFill.EmailAddress.v1",
  title: "SelfFill Email Address",
  type: "string",
  format: "email"
};

const phoneSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "SelfFill.PhoneNumber.v1",
  title: "SelfFill Phone Number",
  type: "string",
  pattern: "^[+0-9().\\-\\s]{7,}$"
};

const addressSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "SelfFill.Address.v1",
  title: "SelfFill Address",
  type: "string",
  minLength: 5
};

const consentSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "SelfFill.Consent.v1",
  title: "SelfFill Consent",
  type: "boolean"
};

export const fieldRegistry: Record<SemanticFieldId, SemanticFieldDefinition> = {
  "person.name.full": {
    field: "person.name.full",
    elementTag: "sf-person-name",
    label: "Full name",
    description: "The user's legal or preferred full name for the current purpose.",
    schemaId: "SelfFill.PersonName.v1",
    schema: personNameSchema,
    sensitivity: "medium",
    validation: { kind: "string", minLength: 1 }
  },
  "person.email.primary": {
    field: "person.email.primary",
    elementTag: "sf-email",
    label: "Email address",
    description: "The user's primary contact email address.",
    schemaId: "SelfFill.EmailAddress.v1",
    schema: emailSchema,
    sensitivity: "medium",
    validation: { kind: "email" }
  },
  "person.phone.primary": {
    field: "person.phone.primary",
    elementTag: "sf-phone",
    label: "Phone number",
    description: "The user's primary contact phone number.",
    schemaId: "SelfFill.PhoneNumber.v1",
    schema: phoneSchema,
    sensitivity: "medium",
    validation: { kind: "phone" }
  },
  "person.address.home": {
    field: "person.address.home",
    elementTag: "sf-address",
    label: "Home address",
    description: "The user's home mailing or residential address.",
    schemaId: "SelfFill.Address.v1",
    schema: addressSchema,
    sensitivity: "high",
    validation: { kind: "address", minLength: 5 }
  },
  "person.address.current": {
    field: "person.address.current",
    elementTag: "sf-address",
    label: "Current address",
    description: "The user's current address for the current application.",
    schemaId: "SelfFill.Address.v1",
    schema: addressSchema,
    sensitivity: "high",
    validation: { kind: "address", minLength: 5 }
  },
  "person.birth.date": {
    field: "person.birth.date",
    elementTag: "sf-date-of-birth",
    label: "Date of birth",
    description: "The user's birth date.",
    schemaId: "SelfFill.DateOfBirth.v1",
    schema: dateSchema,
    sensitivity: "high",
    validation: { kind: "date" }
  },
  "consent.user.approval": {
    field: "consent.user.approval",
    elementTag: "sf-consent",
    label: "Consent",
    description: "User approval for the stated purpose, retention, and submission.",
    schemaId: "SelfFill.Consent.v1",
    schema: consentSchema,
    sensitivity: "low",
    validation: { kind: "boolean" }
  },
  "health.insurance.card": {
    field: "health.insurance.card",
    label: "Insurance card",
    description: "Health insurance card or member details.",
    schemaId: "SelfFill.HealthInsuranceCard.v1",
    schema: { type: "string", minLength: 2 },
    sensitivity: "restricted",
    validation: { kind: "string", minLength: 2 }
  },
  "student.guardian.phone.primary": {
    field: "student.guardian.phone.primary",
    label: "Guardian phone",
    description: "Primary phone number for a guardian.",
    schemaId: "SelfFill.PhoneNumber.v1",
    schema: phoneSchema,
    sensitivity: "medium",
    validation: { kind: "phone" }
  }
};

export const elementFieldMap: Record<string, SemanticFieldId> = {
  "sf-person-name": "person.name.full",
  "sf-email": "person.email.primary",
  "sf-phone": "person.phone.primary",
  "sf-address": "person.address.home",
  "sf-date-of-birth": "person.birth.date",
  "sf-consent": "consent.user.approval"
};

const semanticBlockSelector = [
  "article",
  "aside",
  "details",
  "fieldset",
  "footer",
  "form",
  "header",
  "main",
  "nav",
  "section",
  "sf-form",
  "[data-sf-block]",
  "[data-sf-context]",
  "[data-sf-purpose]"
].join(",");

const excludedInputTypes = new Set(["button", "hidden", "image", "reset", "submit"]);

const semanticElementAdapters: SemanticElementAdapter[] = [];

export function getFieldDefinition(field: SemanticFieldId): SemanticFieldDefinition | undefined {
  return fieldRegistry[field];
}

export function listFieldDefinitions(): SemanticFieldDefinition[] {
  return Object.values(fieldRegistry);
}

export function registerFieldDefinition(definition: SemanticFieldDefinition): void {
  fieldRegistry[definition.field] = definition;
  if (definition.elementTag) {
    elementFieldMap[definition.elementTag] = definition.field;
  }
}

export function createRequestedField(
  field: SemanticFieldId,
  overrides: Partial<SelfFillRequestedField> = {}
): SelfFillRequestedField {
  const definition = getFieldDefinition(field);

  return {
    field,
    elementTag: definition?.elementTag,
    label: definition?.label,
    share: definition?.defaultShare ?? "exact",
    sensitivity: definition?.sensitivity,
    schemaId: definition?.schemaId,
    ...overrides
  };
}

export function resolveSemanticFieldForElement(element: Element): SemanticFieldId | undefined {
  const explicit = getFirstAttribute(element, ["semantic", "data-semantic", "data-sf-field", "data-sf-semantic"]);
  if (explicit) {
    return explicit;
  }

  const tag = element.tagName.toLowerCase();
  if (tag === "sf-address") {
    const type = element.getAttribute("type") ?? "home";
    if (type === "current") {
      return "person.address.current";
    }
    return "person.address.home";
  }

  return elementFieldMap[tag] ?? inferNativeField(element);
}

export function toRequestedField(element: Element): SelfFillRequestedField | undefined {
  const field = resolveSemanticFieldForElement(element);
  if (!field) {
    return undefined;
  }

  const definition = getFieldDefinition(field);
  return {
    field,
    elementTag: element.tagName.toLowerCase(),
    controlName: getControlName(element),
    valueType: getValueType(element),
    label: getElementLabel(element) ?? definition?.label,
    required: element.hasAttribute("required"),
    purpose: getInheritedAttribute(element, ["purpose", "data-sf-purpose"]) ?? undefined,
    retention: parseRetention(getInheritedAttribute(element, ["retention", "data-sf-retention"])),
    share: parseShareMode(element.getAttribute("share") ?? element.getAttribute("data-sf-share")) ?? definition?.defaultShare ?? "exact",
    sensitivity: parseSensitivity(element.getAttribute("sensitivity")) ?? definition?.sensitivity,
    schemaId: definition?.schemaId,
    context: getSemanticContext(element)
  };
}

export function registerSemanticElementAdapter(adapter: SemanticElementAdapter): void {
  const existingIndex = semanticElementAdapters.findIndex((candidate) => candidate.name === adapter.name);
  if (existingIndex >= 0) {
    semanticElementAdapters.splice(existingIndex, 1, adapter);
  } else {
    semanticElementAdapters.push(adapter);
  }

  semanticElementAdapters.sort((left, right) => (right.priority ?? 0) - (left.priority ?? 0));
}

export function listSemanticElementAdapters(): SemanticElementAdapter[] {
  return [...semanticElementAdapters];
}

export function findSemanticElementAdapter(element: Element): SemanticElementAdapter | undefined {
  return semanticElementAdapters.find((adapter) => adapter.canHandle(element));
}

export function findSemanticFieldElements(root: Element): Element[] {
  const candidates = [root, ...Array.from(root.querySelectorAll("*"))];
  return candidates.filter((element) => Boolean(findSemanticElementAdapter(element)));
}

export function serializeSemanticElement(element: Element): SerializedSemanticField | undefined {
  return findSemanticElementAdapter(element)?.serialize(element);
}

export function setSemanticElementValue(element: Element, value: unknown): void {
  findSemanticElementAdapter(element)?.setValue?.(element, value);
}

export function validateFieldValue(
  field: SemanticFieldId,
  value: unknown,
  required = false
): FieldValidationResult {
  const definition = getFieldDefinition(field);
  const rule = definition?.validation;
  const errors: string[] = [];

  if (value === undefined || value === null || value === "") {
    if (required || rule?.required) {
      errors.push("A value is required.");
    }
    return { valid: errors.length === 0, errors };
  }

  if (!rule) {
    return { valid: true, errors };
  }

  if (rule.kind === "boolean") {
    if (typeof value !== "boolean") {
      errors.push("Value must be true or false.");
    } else if (required && value !== true) {
      errors.push("Consent must be checked.");
    }
    return { valid: errors.length === 0, errors };
  }

  if (typeof value !== "string") {
    errors.push("Value must be text.");
    return { valid: false, errors };
  }

  const trimmed = value.trim();
  if (rule.minLength && trimmed.length < rule.minLength) {
    errors.push(`Value must be at least ${rule.minLength} characters.`);
  }
  if (rule.maxLength && trimmed.length > rule.maxLength) {
    errors.push(`Value must be at most ${rule.maxLength} characters.`);
  }

  if (rule.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    errors.push("Value must be a valid email address.");
  }

  if (rule.kind === "phone" && !/^[+0-9().\-\s]{7,}$/.test(trimmed)) {
    errors.push("Value must be a valid phone number.");
  }

  if (rule.kind === "date") {
    const timestamp = Date.parse(trimmed);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || Number.isNaN(timestamp)) {
      errors.push("Value must be an ISO date, for example 2000-01-31.");
    }
  }

  if (rule.pattern) {
    const pattern = new RegExp(rule.pattern);
    if (!pattern.test(trimmed)) {
      errors.push("Value does not match the required pattern.");
    }
  }

  return { valid: errors.length === 0, errors };
}

export function maskFieldValue(field: SemanticFieldId, value: unknown): string {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  const definition = getFieldDefinition(field);
  const text = String(value);

  if (definition?.sensitivity === "restricted") {
    return "restricted";
  }

  if (definition?.sensitivity === "high") {
    return text.length <= 4 ? "****" : `${"*".repeat(Math.max(0, text.length - 4))}${text.slice(-4)}`;
  }

  if (field.includes("email")) {
    const [user, domain] = text.split("@");
    if (!user || !domain) {
      return text;
    }
    return `${user.slice(0, 2)}***@${domain}`;
  }

  return text;
}

export const selfFillElementAdapter: SemanticElementAdapter = {
  name: "selfFillElement",
  priority: 100,
  canHandle(element) {
    const tag = element.tagName.toLowerCase();
    return tag.startsWith("sf-") && tag !== "sf-form" && Boolean(resolveSemanticFieldForElement(element));
  },
  toRequestedField(element) {
    return toRequestedField(element);
  },
  serialize(element) {
    const method = (element as Element & { serialize?: () => SerializedSemanticField }).serialize;
    if (typeof method === "function") {
      return method.call(element);
    }

    return serializeWithDefaultAdapter(element, getElementValue(element));
  },
  setValue(element, value) {
    setElementValue(element, value);
  }
};

export const nativeFormControlAdapter: SemanticElementAdapter = {
  name: "nativeFormControl",
  priority: 50,
  canHandle(element) {
    return isNativeFormControl(element) && Boolean(resolveSemanticFieldForElement(element));
  },
  toRequestedField(element) {
    return toRequestedField(element);
  },
  serialize(element) {
    const input = element as HTMLInputElement;
    if (element.tagName.toLowerCase() === "input" && input.type.toLowerCase() === "radio" && !input.checked) {
      return undefined;
    }

    return serializeWithDefaultAdapter(element, getElementValue(element));
  },
  setValue(element, value) {
    setElementValue(element, value);
  }
};

registerSemanticElementAdapter(selfFillElementAdapter);
registerSemanticElementAdapter(nativeFormControlAdapter);

function serializeWithDefaultAdapter(element: Element, value: unknown): SerializedSemanticField | undefined {
  const requested = toRequestedField(element);
  if (!requested) {
    return undefined;
  }

  const definition = getFieldDefinition(requested.field);
  const required = requested.required ?? false;

  return {
    field: requested.field,
    elementTag: requested.elementTag ?? element.tagName.toLowerCase(),
    controlName: requested.controlName,
    valueType: requested.valueType,
    label: requested.label ?? definition?.label ?? requested.field,
    required,
    value,
    purpose: requested.purpose,
    retention: requested.retention,
    sensitivity: requested.sensitivity,
    schemaId: requested.schemaId,
    disabled: isDisabled(element),
    readonly: isReadonly(element),
    context: requested.context,
    validation: validateFieldValue(requested.field, value, required)
  };
}

function isNativeFormControl(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select" || tag === "output") {
    return true;
  }

  if (tag !== "input") {
    return false;
  }

  const type = ((element as HTMLInputElement).type || "text").toLowerCase();
  return !excludedInputTypes.has(type);
}

function getElementValue(element: Element): unknown {
  const tag = element.tagName.toLowerCase();

  if (tag === "select") {
    const select = element as HTMLSelectElement;
    if (select.multiple) {
      return Array.from(select.selectedOptions).map((option) => option.value);
    }
    return select.value;
  }

  if (tag === "textarea" || tag === "output") {
    return (element as HTMLTextAreaElement | HTMLOutputElement).value;
  }

  if (tag !== "input") {
    return (element as Element & { value?: unknown }).value ?? element.getAttribute("value") ?? "";
  }

  const input = element as HTMLInputElement;
  const type = input.type.toLowerCase();

  if (type === "checkbox") {
    return input.checked;
  }

  if (type === "radio") {
    return input.checked ? input.value : undefined;
  }

  if (type === "file") {
    return Array.from(input.files ?? []).map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified
    }));
  }

  if ((type === "number" || type === "range") && input.value !== "") {
    return input.valueAsNumber;
  }

  return input.value;
}

function setElementValue(element: Element, value: unknown): void {
  const tag = element.tagName.toLowerCase();

  if (tag.startsWith("sf-")) {
    (element as Element & { value?: unknown }).value = value;
    emitValueEvents(element);
    return;
  }

  if (tag === "select") {
    const select = element as HTMLSelectElement;
    if (select.multiple && Array.isArray(value)) {
      const values = new Set(value.map(String));
      for (const option of Array.from(select.options)) {
        option.selected = values.has(option.value);
      }
    } else {
      select.value = value == null ? "" : String(value);
    }
    emitValueEvents(element);
    return;
  }

  if (tag === "textarea" || tag === "output") {
    (element as HTMLTextAreaElement | HTMLOutputElement).value = value == null ? "" : String(value);
    emitValueEvents(element);
    return;
  }

  if (tag !== "input") {
    if ("value" in element) {
      (element as Element & { value: unknown }).value = value;
    }
    emitValueEvents(element);
    return;
  }

  const input = element as HTMLInputElement;
  const type = input.type.toLowerCase();

  if (type === "file") {
    return;
  }

  if (type === "checkbox") {
    input.checked = value === true || value === "true" || value === "on" || value === "yes";
    emitValueEvents(element);
    return;
  }

  if (type === "radio") {
    input.checked = input.value === String(value);
    emitValueEvents(element);
    return;
  }

  input.value = value == null ? "" : String(value);
  emitValueEvents(element);
}

function emitValueEvents(element: Element): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function getElementLabel(element: Element): string | undefined {
  return (
    getFirstAttribute(element, ["label", "aria-label", "data-sf-label", "placeholder", "title"]) ??
    getNamedSlotText(element, "label") ??
    getAssociatedLabel(element) ??
    getControlName(element)
  );
}

function getAssociatedLabel(element: Element): string | undefined {
  const closestLabel = element.closest("label");
  if (closestLabel) {
    return normalizeText(closestLabel.textContent);
  }

  const id = element.getAttribute("id");
  if (!id || !element.ownerDocument) {
    return undefined;
  }

  const labels = Array.from(element.ownerDocument.querySelectorAll("label"));
  const label = labels.find((candidate) => candidate.htmlFor === id);
  return normalizeText(label?.textContent);
}

function getSemanticContext(element: Element): SemanticBlockAttachment[] {
  const context: SemanticBlockAttachment[] = [];
  let current = element.parentElement;

  while (current) {
    if (current.matches(semanticBlockSelector)) {
      const attachment: SemanticBlockAttachment = {
        tagName: current.tagName.toLowerCase()
      };
      const id = current.getAttribute("id");
      const role = current.getAttribute("role");
      const semantic = getFirstAttribute(current, ["semantic", "data-semantic", "data-sf-block", "data-sf-context"]);
      const label = getFirstAttribute(current, ["aria-label", "data-sf-label", "title"]);
      const purpose = getFirstAttribute(current, ["purpose", "data-sf-purpose"]);
      const retention = parseRetention(getFirstAttribute(current, ["retention", "data-sf-retention"]));

      if (id) {
        attachment.id = id;
      }
      if (role) {
        attachment.role = role;
      }
      if (semantic) {
        attachment.semantic = semantic;
      }
      if (label) {
        attachment.label = label;
      }
      if (purpose) {
        attachment.purpose = purpose;
      }
      if (retention) {
        attachment.retention = retention;
      }
      context.unshift(attachment);
    }

    current = current.parentElement;
  }

  return context;
}

function getInheritedAttribute(element: Element, names: string[]): string | null {
  let current: Element | null = element;

  while (current) {
    const value = getFirstAttribute(current, names);
    if (value) {
      return value;
    }
    current = current.parentElement;
  }

  return null;
}

function getFirstAttribute(element: Element, names: string[]): string | null {
  for (const name of names) {
    const value = element.getAttribute(name);
    if (value && value.trim()) {
      return value.trim();
    }
  }

  return null;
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

function inferNativeField(element: Element): SemanticFieldId | undefined {
  if (!isNativeFormControl(element)) {
    return undefined;
  }

  const tag = element.tagName.toLowerCase();
  const inputType = tag === "input" ? (element as HTMLInputElement).type.toLowerCase() : tag;
  const name = getControlName(element);
  const id = element.getAttribute("id") ?? "";
  const autocomplete = element.getAttribute("autocomplete") ?? "";
  const label = getAssociatedLabel(element) ?? "";
  const haystack = `${name ?? ""} ${id} ${autocomplete} ${label} ${inputType}`.toLowerCase();

  if (inputType === "email" || haystack.includes("email")) {
    return "person.email.primary";
  }
  if (inputType === "tel" || haystack.includes("phone") || haystack.includes("mobile") || haystack.includes("telephone")) {
    return "person.phone.primary";
  }
  if (inputType === "date" && (haystack.includes("birth") || haystack.includes("dob"))) {
    return "person.birth.date";
  }
  if (haystack.includes("address")) {
    return haystack.includes("current") ? "person.address.current" : "person.address.home";
  }
  if (haystack.includes("full name") || haystack.includes("fullname") || haystack.includes("person name") || haystack === "name") {
    return "person.name.full";
  }
  if (haystack.includes("consent") || haystack.includes("agree") || haystack.includes("approval")) {
    return "consent.user.approval";
  }
  if (name || id) {
    return `form.${sanitizeSemanticSegment(name ?? id)}`;
  }

  return undefined;
}

function getControlName(element: Element): string | undefined {
  return element.getAttribute("name") ?? undefined;
}

function getValueType(element: Element): string | undefined {
  const tag = element.tagName.toLowerCase();
  if (tag === "input") {
    return (element as HTMLInputElement).type.toLowerCase();
  }

  return tag;
}

function isDisabled(element: Element): boolean {
  return "disabled" in element ? Boolean((element as Element & { disabled?: boolean }).disabled) : element.hasAttribute("disabled");
}

function isReadonly(element: Element): boolean {
  return "readOnly" in element ? Boolean((element as Element & { readOnly?: boolean }).readOnly) : element.hasAttribute("readonly");
}

function sanitizeSemanticSegment(value: string): string {
  const sanitized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");

  return sanitized || "field";
}

function normalizeText(value: string | null | undefined): string | undefined {
  const normalized = value?.replace(/\s+/g, " ").trim();
  return normalized || undefined;
}

function parseShareMode(value: string | null) {
  if (value === "exact" || value === "derived" || value === "proof_only" || value === "masked") {
    return value;
  }

  return undefined;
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

function parseSensitivity(value: string | null) {
  if (value === "low" || value === "medium" || value === "high" || value === "restricted") {
    return value;
  }

  return undefined;
}
