import { describe, expect, it } from "vitest";
import {
  SelfFillEmailElement,
  SelfFillFormElement,
  defineSelfFillElements
} from "./index";

describe("@selffill/elements", () => {
  it("defines native custom elements", () => {
    defineSelfFillElements();

    expect(customElements.get("sf-email")).toBe(SelfFillEmailElement);
    expect(customElements.get("sf-form")).toBe(SelfFillFormElement);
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

  it("collects payloads from sf-form", () => {
    const form = document.createElement("sf-form") as SelfFillFormElement;
    form.setAttribute("purpose", "job_application");
    form.innerHTML = '<sf-person-name value="Ada Lovelace" required></sf-person-name>';
    document.body.append(form);

    const payload = form.collectPayload();

    expect(payload.purpose).toBe("job_application");
    expect(payload.fields["person.name.full"].value).toBe("Ada Lovelace");
    form.remove();
  });
});
