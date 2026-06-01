import type {
  FieldValidationResult,
  RetentionPolicy,
  SemanticFieldDefinition,
  SemanticFieldId,
  SelfFillRequestedField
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

export function getFieldDefinition(field: SemanticFieldId): SemanticFieldDefinition | undefined {
  return fieldRegistry[field];
}

export function listFieldDefinitions(): SemanticFieldDefinition[] {
  return Object.values(fieldRegistry);
}

export function resolveSemanticFieldForElement(element: Element): SemanticFieldId | undefined {
  const explicit = element.getAttribute("semantic");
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

  return elementFieldMap[tag];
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
    label: element.getAttribute("label") ?? definition?.label,
    required: element.hasAttribute("required"),
    purpose: element.getAttribute("purpose") ?? undefined,
    retention: parseRetention(element.getAttribute("retention")),
    share: definition?.defaultShare ?? "exact",
    sensitivity: parseSensitivity(element.getAttribute("sensitivity")) ?? definition?.sensitivity,
    schemaId: definition?.schemaId
  };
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
