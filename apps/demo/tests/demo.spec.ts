import { expect, test } from "@playwright/test";

test("unlocks, seeds, autofills, submits, and records a receipt", async ({ page }) => {
  await page.goto("/");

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
