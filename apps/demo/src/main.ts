import { applySelfFillStylePack, listSelfFillStylePacks } from "@selffill/elements";
import { listFieldDefinitions } from "@selffill/registry";
import { createSelfFillRuntime } from "@selffill/runtime";
import {
  SELFFILL_FIELD_RESPONSE,
  SELFFILL_SUBMIT_RESULT,
  type SelfFillReceipt,
  type SelfFillResponse,
  type RuntimeSubmitResult,
  type SemanticFieldId,
  type VaultBackup
} from "@selffill/spec";
import { registerDemoStylePacks } from "./style-packs";
import "./styles.css";

registerDemoStylePacks();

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

      <section class="panel" aria-labelledby="style-pack-title">
        <h2 id="style-pack-title">Style pack</h2>
        <label class="field-label">
          Attached pack
          <select data-testid="style-pack-select" id="style-pack-select"></select>
        </label>
        <div class="status">Core elements ship unstyled; this demo attaches responsive packs.</div>
      </section>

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

      <section class="panel" aria-labelledby="vault-field-title">
        <h2 id="vault-field-title">Vault fields</h2>
        <label class="field-label">
          Semantic field
          <select data-testid="vault-field-select" id="vault-field-select"></select>
        </label>
        <label class="field-label">
          Value
          <textarea data-testid="vault-field-value" id="vault-field-value" rows="3"></textarea>
        </label>
        <div class="button-row">
          <button class="button primary" data-testid="save-vault-field" id="save-vault-field" type="button">Save</button>
          <button class="button warning" data-testid="delete-vault-field" id="delete-vault-field" type="button">Delete</button>
        </div>
        <div class="vault-field-list" data-testid="vault-field-list" id="vault-field-list"></div>
      </section>

      <section class="panel" aria-labelledby="backup-title">
        <h2 id="backup-title">Backup</h2>
        <textarea data-testid="backup-json" id="backup-json" rows="5"></textarea>
        <div class="button-row">
          <button class="button" data-testid="export-backup" id="export-backup" type="button">Export</button>
          <button class="button" data-testid="import-backup" id="import-backup" type="button">Import</button>
        </div>
      </section>
    </aside>

    <main class="main">
      <div class="workspace-header">
        <h2>Reference flows</h2>
        <nav class="tabs" aria-label="Demo forms">
          <button class="tab" data-tab="job" aria-selected="true" type="button">Job</button>
          <button class="tab" data-tab="medical" aria-selected="false" type="button">Medical</button>
          <button class="tab" data-tab="school" aria-selected="false" type="button">School</button>
          <button class="tab" data-tab="native" aria-selected="false" type="button">Native HTML</button>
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

        <section data-panel="native" hidden>
          <sf-form id="native-form" purpose="native_html_profile_update" retention="session_only">
            <section class="native-block" data-sf-context="native-html-profile" data-sf-purpose="profile_update" aria-label="Native profile fields">
              <label>
                Full name
                <input data-testid="native-name" data-sf-field="person.name.full" name="full_name" required />
              </label>
              <label>
                Email
                <input data-testid="native-email" type="email" name="email" required />
              </label>
              <label>
                Phone
                <input data-testid="native-phone" type="tel" autocomplete="tel" name="phone" />
              </label>
              <label>
                Home address
                <textarea data-testid="native-address" data-sf-field="person.address.home" name="home_address"></textarea>
              </label>
              <label>
                Preferred contact
                <select data-testid="native-contact-method" name="preferred_contact">
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="mail">Mail</option>
                </select>
              </label>
              <label class="native-inline">
                <input data-testid="native-consent" data-sf-field="consent.user.approval" type="checkbox" checked required />
                Consent to share this profile update
              </label>
            </section>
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
const fieldSelect = document.querySelector<HTMLSelectElement>("#vault-field-select")!;
const fieldValue = document.querySelector<HTMLTextAreaElement>("#vault-field-value")!;
const fieldList = document.querySelector<HTMLDivElement>("#vault-field-list")!;
const backupJson = document.querySelector<HTMLTextAreaElement>("#backup-json")!;
const stylePackSelect = document.querySelector<HTMLSelectElement>("#style-pack-select")!;

populateStylePackSelect();
populateFieldSelect();
applySelfFillStylePack(stylePackSelect.value);

stylePackSelect.addEventListener("change", () => {
  applySelfFillStylePack(stylePackSelect.value);
});

document.querySelector("#unlock-vault")?.addEventListener("click", async () => {
  const password = getPassword();
  try {
    await runtime.vaultProvider.unlock(password);
    setStatus("Vault unlocked.");
    await refreshReceipts();
    await refreshVaultFields();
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
    await refreshVaultFields();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to seed vault.");
  }
});

document.querySelector("#lock-vault")?.addEventListener("click", () => {
  runtime.vaultProvider.lock();
  setStatus("Vault locked.");
  fieldList.innerHTML = '<div class="receipt">Locked.</div>';
});

fieldSelect.addEventListener("change", async () => {
  await loadSelectedFieldValue();
});

document.querySelector("#save-vault-field")?.addEventListener("click", async () => {
  try {
    await ensureUnlocked();
    await runtime.vaultProvider.setField(fieldSelect.value, parseEditorValue(fieldSelect.value, fieldValue.value));
    setStatus("Vault field saved.");
    await refreshVaultFields();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to save field.");
  }
});

document.querySelector("#delete-vault-field")?.addEventListener("click", async () => {
  try {
    await ensureUnlocked();
    await runtime.vaultProvider.deleteField(fieldSelect.value);
    fieldValue.value = "";
    setStatus("Vault field deleted.");
    await refreshVaultFields();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to delete field.");
  }
});

document.querySelector("#export-backup")?.addEventListener("click", async () => {
  try {
    await ensureUnlocked();
    backupJson.value = JSON.stringify(await runtime.vaultProvider.exportBackup(), null, 2);
    setStatus("Backup exported.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to export backup.");
  }
});

document.querySelector("#import-backup")?.addEventListener("click", async () => {
  try {
    await ensureUnlocked();
    const backup = JSON.parse(backupJson.value) as VaultBackup;
    await runtime.vaultProvider.importBackup(backup);
    setStatus("Backup imported.");
    await refreshReceipts();
    await refreshVaultFields();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Unable to import backup.");
  }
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

document.addEventListener(SELFFILL_SUBMIT_RESULT, async (event) => {
  const result = (event as CustomEvent<{ result?: RuntimeSubmitResult }>).detail?.result;
  if (!result) {
    return;
  }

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

async function ensureUnlocked(): Promise<void> {
  if (!runtime.vaultProvider.isUnlocked()) {
    await runtime.vaultProvider.unlock(getPassword());
  }
}

function populateFieldSelect(): void {
  fieldSelect.innerHTML = listFieldDefinitions()
    .map((definition) => `<option value="${escapeHtml(definition.field)}">${escapeHtml(definition.field)}</option>`)
    .join("");
}

function populateStylePackSelect(): void {
  stylePackSelect.innerHTML = listSelfFillStylePacks()
    .filter((stylePack) => stylePack.name !== "unstyled")
    .map((stylePack) => `<option value="${escapeHtml(stylePack.name)}">${escapeHtml(stylePack.label)}</option>`)
    .join("");
  stylePackSelect.value = "workbench";
}

async function loadSelectedFieldValue(): Promise<void> {
  if (!runtime.vaultProvider.isUnlocked()) {
    fieldValue.value = "";
    return;
  }

  const value = await runtime.vaultProvider.getField(fieldSelect.value);
  fieldValue.value = value == null ? "" : String(value);
}

async function refreshVaultFields(): Promise<void> {
  if (!runtime.vaultProvider.isUnlocked()) {
    fieldList.innerHTML = '<div class="receipt">Locked.</div>';
    return;
  }

  const fields = await runtime.vaultProvider.listFields();
  if (fields.length === 0) {
    fieldList.innerHTML = '<div class="receipt">No vault fields.</div>';
    return;
  }

  fieldList.innerHTML = fields
    .map((field) => `<button type="button" class="vault-field-chip" data-field="${escapeHtml(field)}">${escapeHtml(field)}</button>`)
    .join("");

  for (const button of fieldList.querySelectorAll<HTMLButtonElement>("[data-field]")) {
    button.addEventListener("click", async () => {
      fieldSelect.value = button.dataset.field ?? fieldSelect.value;
      await loadSelectedFieldValue();
    });
  }

  await loadSelectedFieldValue();
}

function parseEditorValue(field: SemanticFieldId, value: string): unknown {
  if (field === "consent.user.approval") {
    return value === "true" || value === "on" || value === "yes";
  }

  return value;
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
