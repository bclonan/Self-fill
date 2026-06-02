# Accessibility

SelfFill elements are accessibility-first Web Components. The core elements remain unstyled by default, but they render semantic control structure, accessible names, descriptions, warnings, required state, invalid state, and live validation messages without requiring a framework.

SelfFill targets WCAG 2.2 AAA-oriented component defaults where the host application does not override them. Full-page AAA conformance still depends on the host page, copy, color choices, focus order, content language, and any custom styles or adapters.

## Default Behavior

Every SelfFill field renders:

- an internal label connected to the input with `aria-labelledby`.
- help text connected with `aria-describedby`.
- warning text connected with `aria-describedby`.
- validation text connected with `aria-errormessage`.
- `aria-required` and native `required` when required.
- `aria-invalid` synced as validation changes.
- `role="alert"` on validation messages.
- `role="status"` on warning text.
- keyboard-accessible fill buttons with explicit accessible names.

The consent dialog renders:

- `role="dialog"`.
- `aria-modal="true"`.
- an accessible title and description.
- high-contrast text and controls.
- visible focus indicators.
- Escape-to-deny behavior.
- basic focus containment while open.

## Field Attributes

Use attributes in plain HTML and template frameworks:

```html
<sf-email
  label="Work email"
  helptext="Use the inbox where the hiring team can reach you."
  warning="This value will be shown before it is shared."
  validation-message="Enter a valid work email."
  required
></sf-email>
```

Supported accessibility attributes:

- `label`: accessible field label.
- `aria-label`: fallback accessible label when `label` is not set.
- `helptext` or `help-text`: descriptive help text.
- `warning` or `warning-text`: custom non-blocking warning text.
- `validation-message` or `invalid-message`: custom message shown when invalid.
- `no-default-warning`: suppresses generated sensitivity and retention warnings.
- `required`: marks the control required.
- `disabled`: disables the internal input and fill button.
- `readonly`: marks text-like internal controls readonly.

## Field Properties

Use properties when working from JavaScript, React refs, Vue refs, or design-system wrappers:

```ts
const email = document.querySelector("sf-email")!;

email.label = "Work email";
email.helpText = "Use the inbox where the hiring team can reach you.";
email.warningText = "This value will be shown before it is shared.";
email.validationMessage = "Enter a valid work email.";
email.required = true;
email.disabled = false;
email.readOnly = false;
```

## Field Slots

Use named slots when labels or descriptions need markup:

```html
<sf-email required>
  <span slot="label">Work email <strong>required</strong></span>
  <span slot="help">Use an inbox you check daily.</span>
  <span slot="warning">This is shared only after consent review.</span>
</sf-email>
```

Slots are:

- `label`
- `help`
- `warning`

Slotted label text is also used in serialized field metadata.

## Form Props And Slots

Forms accept title and help text through attributes, properties, or slots:

```html
<sf-form
  label="Job application"
  helptext="Review each field before sharing."
  purpose="job_application"
  retention="30_days"
>
  <sf-person-name required></sf-person-name>
  <sf-email required></sf-email>
  <sf-consent required></sf-consent>
</sf-form>
```

```html
<sf-form purpose="school_registration" retention="30_days">
  <span slot="title">School registration</span>
  <span slot="help">Guardian contact fields are used by the school office.</span>

  <sf-person-name label="Student name" required></sf-person-name>
  <sf-consent required></sf-consent>
</sf-form>
```

Form slots are:

- `title`
- `help`

## Default Warnings

SelfFill generates warning text when a field is sensitive enough to deserve extra review.

Default warnings are generated for:

- `high` sensitivity fields.
- `restricted` sensitivity fields.
- fields with `retention="receiver_controlled"`.

Override default warnings:

```html
<sf-address
  type="home"
  warning="Only share your current home address if this application requires it."
></sf-address>
```

Suppress default warnings:

```html
<sf-address type="home" no-default-warning></sf-address>
```

Warnings are informational. They do not block validation or submission.

## Validation

SelfFill validates with registry rules:

- required empty values fail.
- invalid emails fail.
- invalid phone values fail.
- invalid ISO dates fail.
- required consent must be checked.
- unknown fields pass unless registered validation exists.

Default validation:

```html
<sf-email required></sf-email>
```

Custom validation message:

```html
<sf-email
  required
  validation-message="Enter an email address that can receive application updates."
></sf-email>
```

Programmatic validation:

```ts
const field = document.querySelector("sf-email")!;
const result = field.validate();

if (!result.valid) {
  console.log(result.errors);
}
```

## Native HTML Controls

Native controls participate through the adapter registry. Accessibility for native controls should use normal HTML:

```html
<label for="guardian-phone">Guardian phone</label>
<p id="guardian-phone-help">Use the number the school should call first.</p>
<input
  id="guardian-phone"
  type="tel"
  data-sf-field="student.guardian.phone.primary"
  aria-describedby="guardian-phone-help"
  required
>
```

SelfFill preserves semantic context and validation metadata for native controls, but the host page owns the native control markup.

## React

```tsx
<sf-email
  label="Work email"
  helptext="Use the inbox where the hiring team can reach you."
  warning="This value is reviewed before sharing."
  validation-message="Enter a valid work email."
  required
/>
```

## Vue

```vue
<sf-email
  label="Work email"
  helptext="Use the inbox where the hiring team can reach you."
  warning="This value is reviewed before sharing."
  validation-message="Enter a valid work email."
  required
/>
```

## AstroJS

```astro
<sf-email
  label="Guardian email"
  helptext="Use the address where the school should send updates."
  warning="Guardian contact data is shared only after review."
  validation-message="Enter a valid guardian email."
  required
></sf-email>
```

## Style Pack Guidance

Accessible style packs should include:

- visible focus indicators.
- no color-only error communication.
- minimum 44px touch targets where possible.
- no horizontal overflow at narrow mobile widths.
- AAA-level contrast for normal text when the host design claims AAA.
- responsive action layouts so buttons do not compress text.

