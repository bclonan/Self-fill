import { describe, expect, it } from "vitest";
import {
  getFieldDefinition,
  maskFieldValue,
  resolveSemanticFieldForElement,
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
});
