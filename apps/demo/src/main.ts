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
          <p>Semantic form protocol platform</p>
        </div>
      </div>

      <section class="panel" aria-labelledby="page-nav-title">
        <h2 id="page-nav-title">Pages</h2>
        <nav class="page-nav" aria-label="Primary pages">
          <button class="page-link" data-testid="page-home" data-page="home" type="button">Home</button>
          <button class="page-link" data-testid="page-console" data-page="console" type="button">Demo console</button>
          <button class="page-link" data-testid="page-documents" data-page="documents" type="button">Documents</button>
        </nav>
      </section>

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
      <section class="home-page" data-page-panel="home" aria-labelledby="home-title">
        <div class="home-hero">
          <div class="home-copy">
            <p class="eyebrow">Reference platform</p>
            <h2 id="home-title">Semantic forms for user-owned data</h2>
            <p>
              SelfFill v0.1 combines framework-neutral Web Components, native HTML adapters,
              explicit consent, an encrypted local vault, SSR-safe imports, and local audit receipts.
            </p>
            <div class="action-row">
              <button class="button primary" data-go-page="console" type="button">Open demo console</button>
              <button class="button" data-go-page="documents" type="button">Read documents</button>
            </div>
          </div>
          <div class="protocol-visual" aria-label="SelfFill protocol flow">
            <div class="protocol-node">Semantic markup</div>
            <div class="protocol-node">Adapter registry</div>
            <div class="protocol-node">Consent runtime</div>
            <div class="protocol-node">Encrypted vault</div>
            <div class="protocol-node">Audit receipt</div>
          </div>
        </div>

        <section class="home-section" aria-labelledby="platform-title">
          <h3 id="platform-title">Platform surface</h3>
          <div class="feature-grid">
            <article class="feature-card">
              <h4>Works in any framework</h4>
              <p>Use native Custom Elements in React, Vue, AstroJS, SSR, or basic HTML.</p>
            </article>
            <article class="feature-card">
              <h4>Handles native controls</h4>
              <p>Inputs, textareas, selects, checkboxes, radios, numbers, files, and semantic blocks participate through adapters.</p>
            </article>
            <article class="feature-card">
              <h4>Accessible by default</h4>
              <p>Labels, help text, warnings, validation state, focus, and consent review are part of the default contract.</p>
            </article>
            <article class="feature-card">
              <h4>Local-first trust model</h4>
              <p>Values stay in the local encrypted vault until explicit consent produces a response and receipt.</p>
            </article>
          </div>
        </section>

        <section class="home-section" aria-labelledby="snippet-title">
          <h3 id="snippet-title">Author semantic forms</h3>
          <pre class="code-sample"><code>&lt;sf-form purpose="job_application" retention="30_days"&gt;
  &lt;sf-person-name label="Full name" required&gt;&lt;/sf-person-name&gt;
  &lt;sf-email label="Email" validation-message="Enter a valid email." required&gt;&lt;/sf-email&gt;
  &lt;sf-consent required&gt;&lt;/sf-consent&gt;
&lt;/sf-form&gt;</code></pre>
        </section>
      </section>

      <section class="documents-page" data-page-panel="documents" aria-labelledby="documents-title" hidden>
        <div class="workspace-header">
          <div>
            <p class="eyebrow">Documentation</p>
            <h2 id="documents-title">SelfFill documents</h2>
          </div>
          <button class="button primary compact-action" data-go-page="console" type="button">Open console</button>
        </div>

        <div class="docs-grid">
          <article class="doc-card">
            <h3>RFC 0001</h3>
            <p>Protocol goals, terminology, event contracts, conformance rules, examples, and future RFCs.</p>
            <code>docs/rfc-0001-selffill-v0.1.md</code>
          </article>
          <article class="doc-card">
            <h3>Full specification</h3>
            <p>Normative package behavior, adapters, form payloads, receipts, responsive rules, SSR, and edge cases.</p>
            <code>docs/full-specification.md</code>
          </article>
          <article class="doc-card">
            <h3>Accessibility</h3>
            <p>Labels, help text, custom warnings, default warnings, validation messages, slots, props, and AAA-oriented guidance.</p>
            <code>docs/accessibility.md</code>
          </article>
          <article class="doc-card">
            <h3>SSR and reactivity</h3>
            <p>Server-safe imports, hydration behavior, client runtime setup, observed attributes, slots, and generic field types.</p>
            <code>docs/ssr-and-reactivity.md</code>
          </article>
          <article class="doc-card">
            <h3>Framework examples</h3>
            <p>Copy-paste examples for basic HTML, custom styles, React, Vue, and AstroJS.</p>
            <code>docs/framework-examples.md</code>
          </article>
          <article class="doc-card">
            <h3>HTML adapters</h3>
            <p>Native controls, semantic blocks, custom design-system adapters, radio groups, multi-select, files, and fallbacks.</p>
            <code>docs/html-adapters.md</code>
          </article>
          <article class="doc-card">
            <h3>Style packs</h3>
            <p>Styleless core behavior, shadow parts, attachable packs, responsive rules, focus states, and high-contrast demo packs.</p>
            <code>docs/style-packs.md</code>
          </article>
          <article class="doc-card">
            <h3>IPFS support</h3>
            <p>Secure read-only gateway adapter for public docs, manifests, schemas, or encrypted backup references.</p>
            <code>docs/ipfs.md</code>
          </article>
          <article class="doc-card">
            <h3>Security and deployment</h3>
            <p>Local-first privacy boundaries, encrypted backups, explicit submitters, verification commands, and deployment notes.</p>
            <code>docs/security-and-privacy.md</code>
          </article>
        </div>

        <section class="docs-reference" aria-labelledby="quickstart-title">
          <h3 id="quickstart-title">Install and verify</h3>
          <pre class="code-sample"><code>npm install
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit</code></pre>
        </section>
      </section>

      <section class="console-page" data-page-panel="console" aria-labelledby="console-title" hidden>
        <div class="workspace-header">
          <h2 id="console-title">Reference flows</h2>
          <nav class="tabs" aria-label="Demo forms">
            <button class="tab" data-tab="job" aria-selected="true" type="button">Job</button>
            <button class="tab" data-tab="medical" aria-selected="false" type="button">Medical</button>
            <button class="tab" data-tab="school" aria-selected="false" type="button">School</button>
            <button class="tab" data-tab="native" aria-selected="false" type="button">Native HTML</button>
          </nav>
        </div>

        <div class="grid">
          <section data-panel="job">
            <sf-form id="job-form" label="Job application" helptext="Review each field before sharing with the employer." purpose="job_application" retention="not_stored">
              <sf-person-name label="Full name" helptext="Use the name you want associated with this application." required></sf-person-name>
              <sf-email label="Email address" helptext="Use an inbox where recruiters can reach you." validation-message="Enter a valid email address." required purpose="contact"></sf-email>
              <sf-phone label="Phone number" helptext="Optional phone number for recruiter follow-up." purpose="recruiter_contact"></sf-phone>
              <sf-address type="home" label="Home address" warning="Home address is sensitive. Share it only if offer or tax paperwork requires it." purpose="tax_and_offer_documents"></sf-address>
              <sf-consent label="Consent" helptext="Approve only after reviewing the fields and retention policy." required checked></sf-consent>
            </sf-form>
          </section>

          <section data-panel="medical" hidden>
            <sf-form id="medical-form" label="Medical intake" helptext="Restricted fields require extra review before sharing." purpose="doctor_intake" retention="session_only">
              <sf-person-name label="Patient name" helptext="Use the name on the appointment." required></sf-person-name>
              <sf-date-of-birth label="Date of birth" warning="Birth date is sensitive identity data." required purpose="patient_identity"></sf-date-of-birth>
              <sf-email label="Portal email" helptext="Used for patient portal invitations." purpose="portal_invitation"></sf-email>
              <sf-phone label="Appointment phone" helptext="Used for appointment updates." purpose="appointment_updates"></sf-phone>
              <sf-field semantic="health.insurance.card" label="Insurance card" validation-message="Enter insurance details or deny this field." required></sf-field>
              <sf-consent label="Consent" helptext="Share only the medical fields you approve." required checked></sf-consent>
            </sf-form>
          </section>

          <section data-panel="school" hidden>
            <sf-form id="school-form" label="School registration" helptext="Student and guardian fields are shared for registration review." purpose="student_registration" retention="30_days">
              <sf-person-name label="Student name" helptext="Use the student's enrollment name." required></sf-person-name>
              <sf-address type="current" label="Current address" warning="Current address is used for district residency review." required purpose="district_residency"></sf-address>
              <sf-email label="Guardian email" helptext="Used for school contact." purpose="school_contact"></sf-email>
              <sf-field semantic="student.guardian.phone.primary" label="Guardian phone" helptext="Use the number the school should call first." required></sf-field>
              <sf-consent label="Consent" helptext="Approve only after reviewing all student and guardian fields." required checked></sf-consent>
            </sf-form>
          </section>

          <section data-panel="native" hidden>
            <sf-form id="native-form" purpose="native_html_profile_update" retention="session_only">
              <section class="native-block" data-sf-context="native-html-profile" data-sf-purpose="profile_update" aria-label="Native profile fields">
                <label>
                  Full name
                  <input data-testid="native-name" data-sf-field="person.name.full" name="full_name" aria-describedby="native-name-help" required />
                  <span id="native-name-help">Native controls use normal HTML labeling and descriptions.</span>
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
      </section>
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
const pageButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-page]"));
const pagePanels = Array.from(document.querySelectorAll<HTMLElement>("[data-page-panel]"));

populateStylePackSelect();
populateFieldSelect();
applySelfFillStylePack(stylePackSelect.value);
showPage(getPageFromHash());

window.addEventListener("hashchange", () => {
  showPage(getPageFromHash());
});

for (const button of pageButtons) {
  button.addEventListener("click", () => {
    const page = parsePage(button.dataset.page);
    if (page) {
      navigateToPage(page);
    }
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-go-page]")) {
  button.addEventListener("click", () => {
    const page = parsePage(button.dataset.goPage);
    if (page) {
      navigateToPage(page);
    }
  });
}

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

type AppPage = "home" | "console" | "documents";

function parsePage(value: string | undefined): AppPage | undefined {
  if (value === "home" || value === "console" || value === "documents") {
    return value;
  }

  return undefined;
}

function getPageFromHash(): AppPage {
  return parsePage(globalThis.location.hash.replace(/^#/, "")) ?? "home";
}

function navigateToPage(page: AppPage): void {
  if (getPageFromHash() === page) {
    showPage(page);
    return;
  }

  globalThis.location.hash = page;
}

function showPage(page: AppPage): void {
  for (const button of pageButtons) {
    const isCurrent = button.dataset.page === page;
    button.setAttribute("aria-current", isCurrent ? "page" : "false");
  }

  for (const panel of pagePanels) {
    panel.hidden = panel.dataset.pagePanel !== page;
  }
}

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
