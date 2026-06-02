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
