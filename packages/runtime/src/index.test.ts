import { describe, expect, it } from "vitest";
import { MemoryVaultProvider } from "@selffill/vault-local";
import { SELFFILL_SUBMIT_RESULT } from "@selffill/spec";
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

  it("denies missing locked-vault values without writing receipts", async () => {
    const vault = new MemoryVaultProvider();
    const runtime = createSelfFillRuntime({
      requester: "https://example.test",
      vaultProvider: vault,
      consentMode: "implicit"
    });

    const response = await runtime.requestFields({
      purpose: "profile_update",
      fields: [{ field: "person.email.primary", required: true }]
    });

    expect(response.approvedFields["person.email.primary"]).toBeUndefined();
    expect(response.decisions[0]).toMatchObject({
      field: "person.email.primary",
      status: "denied",
      reason: "No vault value available."
    });
    expect(await runtime.getReceipts()).toEqual([]);

    runtime.destroy();
  });

  it("chains receipt signatures across approved requests", async () => {
    const vault = new MemoryVaultProvider();
    await vault.unlock("password");
    await vault.setField("person.email.primary", "user@example.test");

    const runtime = createSelfFillRuntime({
      requester: "https://example.test",
      vaultProvider: vault,
      consentMode: "implicit"
    });

    await runtime.requestFields({
      purpose: "first_request",
      fields: [{ field: "person.email.primary" }]
    });
    await runtime.requestFields({
      purpose: "second_request",
      fields: [{ field: "person.email.primary" }]
    });

    const receipts = await vault.getReceipts();
    expect(receipts).toHaveLength(2);
    expect(receipts[1].signature.previous).toBe(receipts[0].signature.value);

    runtime.destroy();
  });

  it("collects serialized semantic form fields", async () => {
    const form = document.createElement("sf-form");
    form.setAttribute("purpose", "school_registration");
    form.innerHTML = `
      <sf-field semantic="student.guardian.phone.primary" required value="+1 555 0100"></sf-field>
      <section data-sf-context="native-contact" data-sf-purpose="guardian_contact">
        <input type="email" name="email" value="guardian@example.test" />
      </section>
    `;
    document.body.append(form);

    const runtime = createSelfFillRuntime({ consentMode: "implicit" });
    const payload = runtime.collectForm(form);

    expect(payload.fields["student.guardian.phone.primary"].value).toBe("+1 555 0100");
    expect(payload.fields["person.email.primary"].value).toBe("guardian@example.test");
    expect(payload.fields["person.email.primary"].context?.at(-1)?.semantic).toBe("native-contact");
    expect(payload.fieldEntries?.map((entry) => entry.field)).toContain("person.email.primary");
    runtime.destroy();
    form.remove();
  });

  it("preserves repeated semantic controls in ordered fieldEntries", async () => {
    const form = document.createElement("sf-form");
    form.innerHTML = `
      <input type="checkbox" data-sf-field="form.preference" name="preference_email" checked />
      <input type="checkbox" data-sf-field="form.preference" name="preference_sms" />
    `;
    document.body.append(form);

    const runtime = createSelfFillRuntime({ consentMode: "implicit" });
    const payload = runtime.collectForm(form);

    expect(payload.fieldEntries?.filter((entry) => entry.field === "form.preference")).toHaveLength(2);
    expect(payload.fieldEntries?.map((entry) => entry.controlName)).toEqual(["preference_email", "preference_sms"]);

    runtime.destroy();
    form.remove();
  });

  it("uses configured submit adapters and dispatches submit results", async () => {
    const runtime = createSelfFillRuntime({
      consentMode: "implicit",
      submitter: async (payload) => ({
        ok: true,
        payload,
        submittedAt: "2026-06-01T00:00:00.000Z",
        destination: payload.submitTo,
        status: 202
      })
    });
    const form = document.createElement("sf-form");
    const payload = {
      protocolVersion: "0.1.0",
      formId: "form_1",
      requester: "https://example.test",
      purpose: "job_application",
      retention: "not_stored" as const,
      submitTo: "https://api.example.test/apply",
      fieldEntries: [],
      fields: {},
      createdAt: "2026-06-01T00:00:00.000Z"
    };

    const resultPromise = new Promise<number | undefined>((resolve) => {
      document.addEventListener(SELFFILL_SUBMIT_RESULT, (event) => {
        resolve((event as CustomEvent<{ result?: { status?: number } }>).detail.result?.status);
      }, { once: true });
    });

    document.body.append(form);
    form.dispatchEvent(
      new CustomEvent("selffill:submit", {
        bubbles: true,
        composed: true,
        detail: { payload }
      })
    );

    await expect(resultPromise).resolves.toBe(202);
    runtime.destroy();
    form.remove();
  });
});
