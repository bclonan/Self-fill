import { describe, expect, it } from "vitest";
import {
  createRequestedField,
  findSemanticFieldElements,
  getFieldDefinition,
  maskFieldValue,
  registerFieldDefinition,
  resolveSemanticFieldForElement,
  serializeSemanticElement,
  setSemanticElementValue,
  validateFieldValue
} from "./index";

describe("@selffill/registry", () => {
  it("looks up canonical field definitions", () => {
    const definition = getFieldDefinition("person.email.primary");

    expect(definition?.schemaId).toBe("SelfFill.EmailAddress.v1");
    expect(definition?.sensitivity).toBe("medium");
  });

  it("resolves semantic fields from web component tags and attributes", () => {
    const element = document.createElement("sf-address");
    element.setAttribute("type", "current");

    expect(resolveSemanticFieldForElement(element)).toBe("person.address.current");
  });

  it("validates email fields", () => {
    expect(validateFieldValue("person.email.primary", "user@example.com").valid).toBe(true);
    expect(validateFieldValue("person.email.primary", "not-email").valid).toBe(false);
  });

  it("masks high sensitivity values", () => {
    expect(maskFieldValue("person.address.home", "123 Main Street")).toBe("***********reet");
  });

  it("registers custom field definitions for extension fields", () => {
    registerFieldDefinition({
      field: "business.tax.ein",
      label: "Employer identification number",
      description: "US employer identification number.",
      schemaId: "SelfFill.BusinessEin.v1",
      schema: { type: "string" },
      sensitivity: "high",
      validation: { kind: "string", minLength: 9 }
    });

    expect(createRequestedField("business.tax.ein").schemaId).toBe("SelfFill.BusinessEin.v1");
  });

  it("requires checked consent when consent is required", () => {
    expect(validateFieldValue("consent.user.approval", false, true)).toEqual({
      valid: false,
      errors: ["Consent must be checked."]
    });
  });

  it("serializes and fills native controls through adapters", () => {
    const form = document.createElement("form");
    form.innerHTML = `
      <section data-sf-context="contact" data-sf-purpose="contact_update">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required />
        <textarea data-sf-field="person.address.home">123 Main Street</textarea>
        <select data-sf-field="form.contact_method">
          <option value="email">Email</option>
          <option value="phone">Phone</option>
        </select>
      </section>
    `;
    document.body.append(form);

    const fields = findSemanticFieldElements(form);
    const email = fields.find((element) => element.getAttribute("name") === "email")!;
    const address = fields.find((element) => element.tagName.toLowerCase() === "textarea")!;
    const select = fields.find((element) => element.tagName.toLowerCase() === "select")!;

    setSemanticElementValue(email, "user@example.com");
    setSemanticElementValue(select, "phone");

    const emailSerialized = serializeSemanticElement(email)!;
    const addressSerialized = serializeSemanticElement(address)!;
    const selectSerialized = serializeSemanticElement(select)!;

    expect(emailSerialized.field).toBe("person.email.primary");
    expect(emailSerialized.value).toBe("user@example.com");
    expect(emailSerialized.context?.at(-1)?.semantic).toBe("contact");
    expect(emailSerialized.purpose).toBe("contact_update");
    expect(addressSerialized.value).toBe("123 Main Street");
    expect(selectSerialized.value).toBe("phone");

    form.remove();
  });

  it("infers stable fallback fields for named native inputs", () => {
    const input = document.createElement("input");
    input.name = "favorite_color";

    expect(resolveSemanticFieldForElement(input)).toBe("form.favorite.color");
  });

  it("serializes only the checked radio in a native radio group", () => {
    const form = document.createElement("form");
    form.innerHTML = `
      <input type="radio" name="contact_choice" data-sf-field="form.contact.choice" value="email" />
      <input type="radio" name="contact_choice" data-sf-field="form.contact.choice" value="phone" checked />
    `;

    const fields = findSemanticFieldElements(form);
    const serialized = fields.map((field) => serializeSemanticElement(field)).filter(Boolean);

    expect(serialized).toHaveLength(1);
    expect(serialized[0]?.value).toBe("phone");
  });

  it("fills native radio groups by applying the same semantic value to each adapter target", () => {
    const form = document.createElement("form");
    form.innerHTML = `
      <input type="radio" name="contact_choice" data-sf-field="form.contact.choice" value="email" />
      <input type="radio" name="contact_choice" data-sf-field="form.contact.choice" value="phone" />
    `;

    for (const field of findSemanticFieldElements(form)) {
      setSemanticElementValue(field, "email");
    }

    const radios = form.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios[0].checked).toBe(true);
    expect(radios[1].checked).toBe(false);
  });

  it("serializes multiple select controls as arrays and fills selected options", () => {
    const select = document.createElement("select");
    select.multiple = true;
    select.setAttribute("data-sf-field", "form.preferences.channels");
    select.innerHTML = `
      <option value="email">Email</option>
      <option value="sms">SMS</option>
      <option value="mail">Mail</option>
    `;

    setSemanticElementValue(select, ["email", "mail"]);

    expect(serializeSemanticElement(select)?.value).toEqual(["email", "mail"]);
  });

  it("serializes numeric inputs as numbers when non-empty", () => {
    const input = document.createElement("input");
    input.type = "number";
    input.name = "household_size";
    input.value = "3";

    expect(serializeSemanticElement(input)?.value).toBe(3);
  });

  it("does not attempt to programmatically fill file inputs", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.setAttribute("data-sf-field", "form.attachment");

    expect(() => setSemanticElementValue(input, "C:/secret.pdf")).not.toThrow();
    expect(input.value).toBe("");
  });
});
