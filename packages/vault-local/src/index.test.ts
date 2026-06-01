import { describe, expect, it } from "vitest";
import { MemoryVaultProvider } from "./index";

describe("@selffill/vault-local", () => {
  it("stores fields only after unlock", async () => {
    const vault = new MemoryVaultProvider();

    await expect(vault.setField("person.email.primary", "user@example.com")).rejects.toThrow("Vault is locked");

    await vault.unlock("password");
    await vault.setField("person.email.primary", "user@example.com");

    await expect(vault.getField("person.email.primary")).resolves.toBe("user@example.com");
  });

  it("exports and imports local backups", async () => {
    const vault = new MemoryVaultProvider();
    await vault.unlock("password");
    await vault.setField("person.name.full", "Ada Lovelace");

    const backup = await vault.exportBackup();
    const restored = new MemoryVaultProvider();
    await restored.unlock("password");
    await restored.importBackup(backup);

    await expect(restored.getField("person.name.full")).resolves.toBe("Ada Lovelace");
  });
});
