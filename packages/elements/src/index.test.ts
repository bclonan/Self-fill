import { describe, expect, it } from "vitest";
import {
  applySelfFillStylePack,
  SelfFillEmailElement,
  SelfFillFormElement,
  defineSelfFillElements,
  registerSelfFillStylePack
} from "./index";

describe("@selffill/elements", () => {
  it("defines native custom elements", () => {
    defineSelfFillElements();

    expect(customElements.get("sf-email")).toBe(SelfFillEmailElement);
    expect(customElements.get("sf-form")).toBe(SelfFillFormElement);
  });

  it("no-ops element definition when customElements is unavailable", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "customElements");
    Object.defineProperty(globalThis, "customElements", {
      configurable: true,
      value: undefined
    });

    try {
      expect(defineSelfFillElements()).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "customElements", descriptor ?? {
        configurable: true,
        value: customElements
      });
    }
  });

  it("serializes an email field with validation", () => {
    const element = document.createElement("sf-email") as SelfFillEmailElement;
    element.setAttribute("required", "");
    element.value = "user@example.com";
    document.body.append(element);

    const serialized = element.serialize();

    expect(serialized.field).toBe("person.email.primary");
    expect(serialized.validation.valid).toBe(true);
    element.remove();
  });

  it("exposes the semantic element contract helpers", () => {
    const element = document.createElement("sf-email") as SelfFillEmailElement;
    element.value = "user@example.com";
    document.body.append(element);

    expect(element.explain()).toContain("email");
    expect(element.validate().valid).toBe(true);
    expect(element.mask()).toBe("us***@example.com");

    element.remove();
  });

  it("renders accessible labels, help text, warnings, and validation state", () => {
    const element = document.createElement("sf-email") as SelfFillEmailElement;
    element.label = "Work email";
    element.helpText = "Use the address where recruiters can reach you.";
    element.warningText = "This will be shared with the requester.";
    element.validationMessage = "Enter a valid work email.";
    element.required = true;
    document.body.append(element);

    const input = element.shadowRoot?.querySelector<HTMLInputElement>('[data-testid="sf-input"]');
    const label = element.shadowRoot?.querySelector('[part~="label"]');
    const help = element.shadowRoot?.querySelector('[part~="help-text"]');
    const warning = element.shadowRoot?.querySelector('[part~="warning"]');
    const error = element.shadowRoot?.querySelector('[part~="validation-message"]');

    expect(label?.textContent).toContain("Work email");
    expect(help?.textContent).toContain("recruiters");
    expect(warning?.textContent).toContain("requester");
    expect(input?.getAttribute("aria-required")).toBe("true");
    expect(input?.getAttribute("aria-invalid")).toBe("true");
    expect(input?.getAttribute("aria-describedby")).toContain("help");
    expect(input?.getAttribute("aria-errormessage")).toContain("error");
    expect(error?.getAttribute("role")).toBe("alert");
    expect(error?.textContent).toBe("Enter a valid work email.");

    element.value = "user@example.com";
    expect(element.shadowRoot?.querySelector('[part~="validation-message"]')?.textContent).toBe("");
    expect(element.shadowRoot?.querySelector('[data-testid="sf-input"]')?.getAttribute("aria-invalid")).toBe("false");
    element.remove();
  });

  it("accepts named slots for label, help text, and warnings", () => {
    const element = document.createElement("sf-email") as SelfFillEmailElement;
    element.innerHTML = `
      <span slot="label">Recovery email</span>
      <span slot="help">Used if account recovery is required.</span>
      <span slot="warning">Only share an inbox you control.</span>
    `;
    element.value = "recovery@example.test";
    document.body.append(element);

    expect(element.serialize().label).toBe("Recovery email");
    expect(element.shadowRoot?.querySelector('slot[name="label"]')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('slot[name="help"]')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('slot[name="warning"]')).not.toBeNull();
    element.remove();
  });

  it("reacts to slotted label changes after mount", async () => {
    const element = document.createElement("sf-email") as SelfFillEmailElement;
    const label = document.createElement("span");
    label.slot = "label";
    label.textContent = "Initial email";

    document.body.append(element);
    element.append(label);
    await nextMicrotask();

    expect(element.serialize().label).toBe("Initial email");
    expect(element.shadowRoot?.querySelector('[data-action="autofill"]')?.getAttribute("aria-label")).toContain("Initial email");

    label.textContent = "Updated email";
    await nextMicrotask();

    expect(element.serialize().label).toBe("Updated email");
    expect(element.shadowRoot?.querySelector('[data-action="autofill"]')?.getAttribute("aria-label")).toContain("Updated email");
    element.remove();
  });

  it("reacts to generic field input-kind changes", () => {
    const element = document.createElement("sf-field");
    element.setAttribute("semantic", "consent.user.approval");
    element.setAttribute("type", "checkbox");
    document.body.append(element);

    expect(element.shadowRoot?.querySelector<HTMLInputElement>('[data-testid="sf-input"]')?.type).toBe("checkbox");
    (element as HTMLElement & { value: unknown }).value = true;
    expect(element.shadowRoot?.querySelector<HTMLInputElement>('[data-testid="sf-input"]')?.checked).toBe(true);

    element.setAttribute("semantic", "person.email.primary");
    element.setAttribute("type", "email");
    (element as HTMLElement & { value: unknown }).value = "user@example.test";

    expect(element.shadowRoot?.querySelector<HTMLInputElement>('[data-testid="sf-input"]')?.type).toBe("email");
    expect(element.shadowRoot?.querySelector<HTMLInputElement>('[data-testid="sf-input"]')?.value).toBe("user@example.test");
    element.remove();
  });

  it("collects payloads from sf-form", () => {
    const form = document.createElement("sf-form") as SelfFillFormElement;
    form.setAttribute("purpose", "job_application");
    form.innerHTML = `
      <sf-person-name value="Ada Lovelace" required></sf-person-name>
      <section data-sf-context="native-contact">
        <input type="email" name="email" value="ada@example.test" />
      </section>
    `;
    document.body.append(form);

    const payload = form.collectPayload();

    expect(payload.purpose).toBe("job_application");
    expect(payload.fields["person.name.full"].value).toBe("Ada Lovelace");
    expect(payload.fields["person.email.primary"].value).toBe("ada@example.test");
    expect(payload.fields["person.email.primary"].context?.at(-1)?.semantic).toBe("native-contact");
    expect(payload.fieldEntries?.map((entry) => entry.field)).toEqual([
      "person.name.full",
      "person.email.primary"
    ]);
    form.remove();
  });

  it("includes submit destinations in form payloads", () => {
    const form = document.createElement("sf-form") as SelfFillFormElement;
    form.setAttribute("purpose", "job_application");
    form.setAttribute("submit-to", "https://api.example.test/apply");
    document.body.append(form);

    expect(form.collectPayload().submitTo).toBe("https://api.example.test/apply");
    form.remove();
  });

  it("accepts form title and help through props and slots", () => {
    const form = document.createElement("sf-form") as SelfFillFormElement;
    form.label = "Accessible profile form";
    form.helpText = "Fields are shared only after review.";
    document.body.append(form);

    expect(form.shadowRoot?.querySelector('[part~="title"]')?.textContent).toContain("Accessible profile form");
    expect(form.shadowRoot?.querySelector('[part~="help-text"]')?.textContent).toContain("after review");

    form.innerHTML = `
      <span slot="title">Slotted profile form</span>
      <span slot="help">Slotted guidance.</span>
    `;
    form.removeAttribute("label");
    form.removeAttribute("helptext");

    expect(form.shadowRoot?.querySelector('slot[name="title"]')).not.toBeNull();
    expect(form.shadowRoot?.querySelector('slot[name="help"]')).not.toBeNull();
    form.remove();
  });

  it("is unstyled by default and supports attachable style packs", () => {
    applySelfFillStylePack("unstyled");
    const element = document.createElement("sf-email") as SelfFillEmailElement;
    document.body.append(element);

    expect(element.shadowRoot?.querySelector('style[data-sf-style-pack="true"]')).toBeNull();

    registerSelfFillStylePack({
      name: "test-pack",
      label: "Test pack",
      fieldCss: ":host { display: block; }"
    });
    applySelfFillStylePack("test-pack");

    expect(element.shadowRoot?.querySelector('style[data-sf-style-pack="true"]')?.textContent).toContain("display: block");

    applySelfFillStylePack("unstyled");
    expect(element.shadowRoot?.querySelector('style[data-sf-style-pack="true"]')).toBeNull();
    element.remove();
  });
});

async function nextMicrotask(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}
