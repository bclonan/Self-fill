import { describe, expect, it } from "vitest";
import { MemoryVaultProvider } from "@selffill/vault-local";
import { createSelfFillRuntime } from "./index";

describe("@selffill/runtime", () => {
  it("requests fields from a vault and records a receipt", async () => {
    const vault = new MemoryVaultProvider();
    await vault.unlock("password");
    await vault.setField("person.name.full", "Ada Lovelace");

    const runtime = createSelfFillRuntime({
      requester: "https://example.test",
      vaultProvider: vault,
      consentMode: "implicit"
    });

    const response = await runtime.requestFields({
      purpose: "job_application",
      fields: [{ field: "person.name.full", required: true }]
    });

    expect(response.approvedFields["person.name.full"].value).toBe("Ada Lovelace");
    expect(await vault.getReceipts()).toHaveLength(1);
    runtime.destroy();
  });

  it("collects serialized semantic form fields", async () => {
    const form = document.createElement("sf-form");
    form.setAttribute("purpose", "school_registration");
    form.innerHTML = '<sf-field semantic="student.guardian.phone.primary" required value="+1 555 0100"></sf-field>';
    document.body.append(form);

    const runtime = createSelfFillRuntime({ consentMode: "implicit" });
    const payload = runtime.collectForm(form);

    expect(payload.fields["student.guardian.phone.primary"].value).toBe("+1 555 0100");
    runtime.destroy();
    form.remove();
  });
});
