import { expect, test, type Page } from "@playwright/test";

async function openConsole(page: Page): Promise<void> {
  await page.getByTestId("page-console").click();
  await expect(page.locator('[data-page-panel="console"]')).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));

  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
}

test("does not overflow horizontally on narrow mobile screens", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.locator('[data-page-panel="home"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByTestId("page-documents").click();
  await expect(page.locator('[data-page-panel="documents"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await openConsole(page);
  await page.getByTestId("style-pack-select").selectOption("workbench");
  await page.locator('[data-tab="native"]').click();
  await expectNoHorizontalOverflow(page);
});

test("renders homepage and documents page", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Semantic forms for user-owned data" })).toBeVisible();
  await expect(page.getByText("SelfFill v0.1 combines framework-neutral Web Components")).toBeVisible();

  await page.getByTestId("page-documents").click();
  await expect(page.getByRole("heading", { name: "SelfFill documents" })).toBeVisible();
  await expect(page.getByText("docs/rfc-0001-selffill-v0.1.md")).toBeVisible();
  await expect(page.getByText("IPFS support")).toBeVisible();
  await expect(page.getByText("docs/ipfs.md")).toBeVisible();

  await page.getByRole("button", { name: "Open console" }).click();
  await expect(page.getByRole("heading", { name: "Reference flows" })).toBeVisible();
});

test("custom elements expose accessible labels, descriptions, warnings, and validation", async ({ page }) => {
  await page.goto("/");
  await openConsole(page);
  await page.evaluate(() => {
    const field = document.createElement("sf-email");
    field.setAttribute("label", "Accessible email");
    field.setAttribute("helptext", "Use the inbox where you can receive updates.");
    field.setAttribute("warning", "This value will be reviewed before sharing.");
    field.setAttribute("validation-message", "Enter a reachable email address.");
    field.setAttribute("required", "");
    document.querySelector("#job-form")?.append(field);
  });

  const details = await page.locator('sf-email[label="Accessible email"]').evaluate((element) => {
    const input = element.shadowRoot?.querySelector<HTMLInputElement>('[data-testid="sf-input"]');
    const error = element.shadowRoot?.querySelector<HTMLElement>('[part~="validation-message"]');
    const warning = element.shadowRoot?.querySelector<HTMLElement>('[part~="warning"]');
    return {
      describedBy: input?.getAttribute("aria-describedby"),
      errorMessage: input?.getAttribute("aria-errormessage"),
      invalid: input?.getAttribute("aria-invalid"),
      required: input?.getAttribute("aria-required"),
      errorText: error?.textContent,
      errorRole: error?.getAttribute("role"),
      warningText: warning?.textContent
    };
  });

  expect(details.required).toBe("true");
  expect(details.invalid).toBe("true");
  expect(details.describedBy).toContain("help");
  expect(details.describedBy).toContain("warning");
  expect(details.errorMessage).toContain("error");
  expect(details.errorRole).toBe("alert");
  expect(details.errorText).toBe("Enter a reachable email address.");
  expect(details.warningText).toContain("reviewed before sharing");
});

test("unlocks, seeds, autofills, submits, and records a receipt", async ({ page }) => {
  await page.goto("/");
  await openConsole(page);

  await page.getByTestId("unlock-vault").click();
  await expect(page.getByTestId("vault-status")).toContainText("Vault unlocked");

  await page.getByTestId("seed-vault").click();
  await expect(page.getByTestId("vault-status")).toContainText("Demo data encrypted");

  await page.locator("sf-form#job-form").locator('button[data-action="fill-form"]').click();
  await expect(page.getByTestId("sf-consent-modal")).toBeVisible();
  await page.getByTestId("sf-consent-modal").locator('[data-action="approve"]').click();

  await expect(page.locator("sf-person-name").first().locator('[data-testid="sf-input"]')).toHaveValue("Ada Lovelace");

  await page.locator("sf-form#job-form").locator('button[data-action="submit-form"]').click();

  await expect(page.getByTestId("protocol-output")).toContainText("person.name.full");
  await expect(page.getByTestId("receipt-list")).toContainText("job_application");
});

test("supports denying a sensitive field in the consent modal", async ({ page }) => {
  await page.goto("/");
  await openConsole(page);
  await page.getByTestId("unlock-vault").click();
  await page.getByTestId("seed-vault").click();
  await page.locator('[data-tab="medical"]').click();

  await page.locator("sf-form#medical-form").locator('button[data-action="fill-form"]').click();
  const modal = page.getByTestId("sf-consent-modal");
  await expect(modal).toBeVisible();

  await modal.locator('[data-field="person.birth.date"] [data-role="status"]').selectOption("denied");
  await modal.locator('[data-action="approve"]').click();

  await expect(page.locator("sf-date-of-birth").locator('[data-testid="sf-input"]')).toHaveValue("");
  await expect(page.getByTestId("protocol-output")).toContainText("denied");
});

test("edits vault fields and exports a backup", async ({ page }) => {
  await page.goto("/");
  await openConsole(page);
  await page.getByTestId("unlock-vault").click();

  await page.getByTestId("vault-field-select").selectOption("person.email.primary");
  await page.getByTestId("vault-field-value").fill("new@example.test");
  await page.getByTestId("save-vault-field").click();

  await expect(page.getByTestId("vault-field-list")).toContainText("person.email.primary");

  await page.getByTestId("export-backup").click();
  await expect(page.getByTestId("backup-json")).toHaveValue(/person\.email\.primary/);
});

test("autofills native html controls through adapters", async ({ page }) => {
  await page.goto("/");
  await openConsole(page);
  await page.getByTestId("unlock-vault").click();
  await page.getByTestId("seed-vault").click();
  await page.locator('[data-tab="native"]').click();

  await page.locator("sf-form#native-form").locator('button[data-action="fill-form"]').click();
  await expect(page.getByTestId("sf-consent-modal")).toBeVisible();
  await page.getByTestId("sf-consent-modal").locator('[data-action="approve"]').click();

  await expect(page.getByTestId("native-name")).toHaveValue("Ada Lovelace");
  await expect(page.getByTestId("native-email")).toHaveValue("ada@example.test");
  await expect(page.getByTestId("native-address")).toHaveValue("12 Analytical Engine Lane, London");

  await page.locator("sf-form#native-form").locator('button[data-action="submit-form"]').click();
  await expect(page.getByTestId("protocol-output")).toContainText("native-html-profile");
});

test("switches demo style packs without breaking forms", async ({ page }) => {
  await page.goto("/");
  await openConsole(page);

  await page.getByTestId("style-pack-select").selectOption("compact");
  await page.getByTestId("unlock-vault").click();
  await page.getByTestId("seed-vault").click();
  await expect(page.getByTestId("vault-status")).toContainText("Demo data encrypted");
  await page.locator("sf-form#job-form").locator('button[data-action="fill-form"]').click();
  await page.getByTestId("sf-consent-modal").locator('[data-action="approve"]').click();

  await expect(page.locator("sf-form#job-form").locator("sf-person-name").locator('[data-testid="sf-input"]')).toHaveValue("Ada Lovelace");
});
