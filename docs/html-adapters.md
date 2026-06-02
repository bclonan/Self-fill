# HTML Adapters

SelfFill uses an adapter registry so semantic collection is not limited to SelfFill custom tags. The default adapters cover:

- SelfFill custom elements: `sf-field`, `sf-person-name`, `sf-email`, `sf-phone`, `sf-address`, `sf-date-of-birth`, `sf-consent`.
- Native controls: `input`, `textarea`, `select`, and `output`.
- All normal input value types except non-data buttons: `button`, `hidden`, `image`, `reset`, and `submit`.

## Native Semantic Attributes

Use any of these attributes to attach a native control to a semantic field:

```html
<input data-sf-field="person.email.primary" />
<input semantic="person.email.primary" />
<input data-semantic="person.email.primary" />
<input data-sf-semantic="person.email.primary" />
```

SelfFill also infers common fields:

- `type="email"` or names containing `email` -> `person.email.primary`
- `type="tel"` or names containing `phone`, `mobile`, `telephone` -> `person.phone.primary`
- date controls with `birth` or `dob` -> `person.birth.date`
- names containing `address` -> `person.address.home` or `person.address.current`
- names or labels indicating full name -> `person.name.full`
- consent/agree/approval controls -> `consent.user.approval`
- any other named control -> `form.<normalized.name>`

## Semantic Blocks

Semantic blocks provide inherited context:

```html
<sf-form purpose="profile_update">
  <section
    data-sf-context="billing-contact"
    data-sf-purpose="billing_update"
    data-sf-retention="session_only"
    aria-label="Billing contact"
  >
    <label>
      Email
      <input type="email" name="email" required />
    </label>
  </section>
</sf-form>
```

The serialized field includes a `context` array with block tags, IDs, roles, labels, semantic names, inherited purposes, and retention policies. Supported context blocks include `section`, `article`, `fieldset`, `details`, `main`, `header`, `footer`, `aside`, `nav`, `form`, `sf-form`, and any element with `data-sf-block`, `data-sf-context`, or `data-sf-purpose`.

## Native Value Handling

- text-like inputs, `textarea`, and `output` serialize as strings.
- `checkbox` serializes as boolean.
- checked `radio` serializes as its value; unchecked radios are skipped.
- `number` and `range` serialize as numbers when non-empty.
- `select multiple` serializes as an array of selected values.
- `file` serializes safe file metadata only; browsers do not allow programmatic file autofill.

## Register A Custom Adapter

```ts
import {
  registerSemanticElementAdapter,
  toRequestedField,
  validateFieldValue
} from "@selffill/registry";

registerSemanticElementAdapter({
  name: "designSystemTextField",
  priority: 80,
  canHandle(element) {
    return element.matches("ds-text-field[data-sf-field]");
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
      elementTag: element.tagName.toLowerCase(),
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
  }
});
```

Adapters are sorted by descending priority. Register a higher-priority adapter when a design-system component should override the default native behavior.
