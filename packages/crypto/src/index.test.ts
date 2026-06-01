import { describe, expect, it } from "vitest";
import {
  createReceiptSignature,
  createSalt,
  decryptJson,
  deriveVaultKey,
  encryptJson
} from "./index";

describe("@selffill/crypto", () => {
  it("encrypts and decrypts JSON values", async () => {
    const salt = createSalt();
    const key = await deriveVaultKey("correct horse battery staple", salt);
    const payload = await encryptJson({ name: "Ada Lovelace" }, key, salt);

    await expect(decryptJson(payload, key)).resolves.toEqual({ name: "Ada Lovelace" });
  });

  it("rejects the wrong password", async () => {
    const salt = createSalt();
    const key = await deriveVaultKey("right", salt);
    const wrongKey = await deriveVaultKey("wrong", salt);
    const payload = await encryptJson("secret", key, salt);

    await expect(decryptJson(payload, wrongKey)).rejects.toThrow();
  });

  it("creates deterministic-shape receipt signatures", async () => {
    const signature = await createReceiptSignature({ receiptId: "receipt_1" });

    expect(signature.alg).toBe("sha256-chain");
    expect(signature.value.startsWith("sha256:")).toBe(true);
  });
});
