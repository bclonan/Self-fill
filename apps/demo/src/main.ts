import "@selffill/elements";
import { createSelfFillRuntime } from "@selffill/runtime";
import {
  SELFFILL_FIELD_RESPONSE,
  SELFFILL_SUBMIT,
  type SelfFillReceipt,
  type SelfFillResponse,
  type SemanticFormPayload
} from "@selffill/spec";
import "./styles.css";

const runtime = createSelfFillRuntime({
  requester: globalThis.location.origin,
  receipts: true
});

const app = document.querySelector<HTMLDivElement>("#app")!;

app.innerHTML = `
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">SF</div>
        <div>
          <h1>SelfFill v0.1</h1>
          <p>Semantic form protocol console</p>
        </div>
      </div>

      <section class="panel" aria-labelledby="vault-title">
        <h2 id="vault-title">Local encrypted vault</h2>
        <label class="field-label">
          Password
          <input data-testid="vault-password" id="vault-password" type="password" value="demo-password" autocomplete="current-password" />
        </label>
        <div class="button-row">
          <button class="button primary" data-testid="unlock-vault" id="unlock-vault" type="button">Unlock</button>
          <button class="button" data-testid="seed-vault" id="seed-vault" type="button">Seed demo data</button>
          <button class="button warning" id="lock-vault" type="button">Lock</button>
        </div>
        <div class="status" data-testid="vault-status" id="vault-status">Vault locked.</div>
      </section>

      <section class="panel" aria-labelledby="receipt-title">
        <h2 id="receipt-title">Receipts</h2>
        <div class="receipts" data-testid="receipt-list" id="receipt-list"></div>
      </section>
    </aside>

    <main class="main">
      <div class="workspace-header">
        <h2>Reference flows</h2>
        <nav class="tabs" aria-label="Demo forms">
          <button class="tab" data-tab="job" aria-selected="true" type="button">Job</button>
          <button class="tab" data-tab="medical" aria-selected="false" type="button">Medical</button>
          <button class="tab" data-tab="school" aria-selected="false" type="button">School</button>
        </nav>
      </div>

      <div class="grid">
        <section data-panel="job">
          <sf-form id="job-form" purpose="job_application" retention="not_stored">
            <sf-person-name required></sf-person-name>
            <sf-email required purpose="contact"></sf-email>
            <sf-phone purpose="recruiter_contact"></sf-phone>
            <sf-address type="home" purpose="tax_and_offer_documents"></sf-address>
            <sf-consent required checked></sf-consent>
          </sf-form>
        </section>

        <section data-panel="medical" hidden>
          <sf-form id="medical-form" purpose="doctor_intake" retention="session_only">
            <sf-person-name required></sf-person-name>
            <sf-date-of-birth required purpose="patient_identity"></sf-date-of-birth>
            <sf-email purpose="portal_invitation"></sf-email>
            <sf-phone purpose="appointment_updates"></sf-phone>
            <sf-field semantic="health.insurance.card" required></sf-field>
            <sf-consent required checked></sf-consent>
          </sf-form>
        </section>

        <section data-panel="school" hidden>
          <sf-form id="school-form" purpose="student_registration" retention="30_days">
            <sf-person-name label="Student name" required></sf-person-name>
            <sf-address type="current" required purpose="district_residency"></sf-address>
            <sf-email label="Guardian email" purpose="school_contact"></sf-email>
            <sf-field semantic="student.guardian.phone.primary" required></sf-field>
            <sf-consent required checked></sf-consent>
          </sf-form>
        </section>

        <aside class="output-panel" aria-labelledby="output-title">
          <h3 id="output-title">Protocol output</h3>
          <pre data-testid="protocol-output" id="protocol-output">{}</pre>
        </aside>
      </div>
    </main>
  </div>
`;

const statusElement = document.querySelector<HTMLDivElement>("#vault-status")!;
const outputElement = document.querySelector<HTMLPreElement>("#protocol-output")!;
const receiptList = document.querySelector<HTMLDivElement>("#receipt-list")!;

document.querySelector("#unlock-vault")?.addEventListener("click", async () => {
  const password = getPassword();
  try {
    await runtime.vaultProvider.unlock(password);
    setStatus("Vault unlocked.");
    await refreshReceipts();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to unlock vault.");
  }
});

document.querySelector("#seed-vault")?.addEventListener("click", async () => {
  try {
    if (!runtime.vaultProvider.isUnlocked()) {
      await runtime.vaultProvider.unlock(getPassword());
    }

    await seedVault();
    setStatus("Demo data encrypted in local vault.");
    await refreshReceipts();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to seed vault.");
  }
});

document.querySelector("#lock-vault")?.addEventListener("click", () => {
  runtime.vaultProvider.lock();
  setStatus("Vault locked.");
});

for (const tab of document.querySelectorAll<HTMLButtonElement>("[data-tab]")) {
  tab.addEventListener("click", () => {
    const target = tab.dataset.tab;
    for (const next of document.querySelectorAll<HTMLButtonElement>("[data-tab]")) {
      next.setAttribute("aria-selected", String(next === tab));
    }
    for (const panel of document.querySelectorAll<HTMLElement>("[data-panel]")) {
      panel.hidden = panel.dataset.panel !== target;
    }
  });
}

document.addEventListener(SELFFILL_FIELD_RESPONSE, async (event) => {
  const response = (event as CustomEvent<{ response?: SelfFillResponse }>).detail?.response;
  if (response) {
    writeOutput(response);
  }
  await refreshReceipts();
});

document.addEventListener(SELFFILL_SUBMIT, async (event) => {
  const payload = (event as CustomEvent<{ payload?: SemanticFormPayload }>).detail?.payload;
  if (!payload) {
    return;
  }

  const result = await runtime.submit(payload);
  writeOutput(result);
  await refreshReceipts();
});

function getPassword(): string {
  return document.querySelector<HTMLInputElement>("#vault-password")?.value || "demo-password";
}

async function seedVault(): Promise<void> {
  await runtime.vaultProvider.setField("person.name.full", "Ada Lovelace");
  await runtime.vaultProvider.setField("person.email.primary", "ada@example.test");
  await runtime.vaultProvider.setField("person.phone.primary", "+1 555 0100");
  await runtime.vaultProvider.setField("person.address.home", "12 Analytical Engine Lane, London");
  await runtime.vaultProvider.setField("person.address.current", "100 School District Road, London");
  await runtime.vaultProvider.setField("person.birth.date", "1815-12-10");
  await runtime.vaultProvider.setField("health.insurance.card", "SelfFill Health Plan #H-1843");
  await runtime.vaultProvider.setField("student.guardian.phone.primary", "+1 555 0101");
}

function setStatus(message: string): void {
  statusElement.textContent = message;
}

function writeOutput(value: unknown): void {
  outputElement.textContent = JSON.stringify(value, null, 2);
}

async function refreshReceipts(): Promise<void> {
  const receipts = await runtime.getReceipts();
  renderReceipts(receipts);
}

function renderReceipts(receipts: SelfFillReceipt[]): void {
  if (receipts.length === 0) {
    receiptList.innerHTML = '<div class="receipt">No receipts yet.</div>';
    return;
  }

  receiptList.innerHTML = receipts
    .slice()
    .reverse()
    .map(
      (receipt) => `
        <div class="receipt">
          <strong>${escapeHtml(receipt.purpose)}</strong>
          ${escapeHtml(new Date(receipt.timestamp).toLocaleString())}<br />
          Shared ${receipt.fieldsShared.length}; denied ${receipt.fieldsDenied.length}
        </div>
      `
    )
    .join("");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

void refreshReceipts();
