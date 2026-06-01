import {
  createSalt,
  decryptJson,
  deriveVaultKey,
  encryptJson,
  type EncryptedPayload
} from "@selffill/crypto";
import type { SelfFillReceipt, SemanticFieldId, VaultBackup, VaultProvider } from "@selffill/spec";

interface FieldRecord {
  field: SemanticFieldId;
  encrypted: EncryptedPayload;
  updatedAt: string;
}

interface MetaRecord {
  key: string;
  value: unknown;
}

export interface LocalVaultOptions {
  databaseName?: string;
}

const DB_VERSION = 1;
const DEFAULT_DB_NAME = "selffill-vault-v1";
const VERIFY_KEY = "verification";
const SALT_KEY = "salt";

export function createLocalVaultProvider(options: LocalVaultOptions = {}): VaultProvider {
  if (typeof indexedDB === "undefined") {
    return new MemoryVaultProvider();
  }

  return new IndexedDbVaultProvider(options.databaseName ?? DEFAULT_DB_NAME);
}

export class MemoryVaultProvider implements VaultProvider {
  private unlocked = false;
  private password = "";
  private fields = new Map<SemanticFieldId, unknown>();
  private receipts: SelfFillReceipt[] = [];

  async unlock(password: string): Promise<void> {
    if (this.password && this.password !== password) {
      throw new Error("Invalid vault password.");
    }

    this.password = password;
    this.unlocked = true;
  }

  lock(): void {
    this.unlocked = false;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  async getField(field: SemanticFieldId): Promise<unknown | undefined> {
    this.assertUnlocked();
    return this.fields.get(field);
  }

  async setField(field: SemanticFieldId, value: unknown): Promise<void> {
    this.assertUnlocked();
    this.fields.set(field, value);
  }

  async deleteField(field: SemanticFieldId): Promise<void> {
    this.assertUnlocked();
    this.fields.delete(field);
  }

  async listFields(): Promise<SemanticFieldId[]> {
    this.assertUnlocked();
    return Array.from(this.fields.keys()).sort();
  }

  async appendReceipt(receipt: SelfFillReceipt): Promise<void> {
    this.assertUnlocked();
    this.receipts.push(receipt);
  }

  async getReceipts(): Promise<SelfFillReceipt[]> {
    this.assertUnlocked();
    return [...this.receipts];
  }

  async exportBackup(): Promise<VaultBackup> {
    this.assertUnlocked();
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      fields: Array.from(this.fields.entries()).map(([field, value]) => ({ field, value })),
      receipts: [...this.receipts]
    };
  }

  async importBackup(backup: VaultBackup): Promise<void> {
    this.assertUnlocked();
    for (const entry of backup.fields as Array<{ field: SemanticFieldId; value: unknown }>) {
      this.fields.set(entry.field, entry.value);
    }
    this.receipts = [...backup.receipts];
  }

  private assertUnlocked(): void {
    if (!this.unlocked) {
      throw new Error("Vault is locked.");
    }
  }
}

export class IndexedDbVaultProvider implements VaultProvider {
  private key: CryptoKey | undefined;
  private salt = "";

  constructor(private readonly databaseName: string) {}

  async unlock(password: string): Promise<void> {
    const db = await this.open();
    const existingSalt = await getFromStore<MetaRecord>(db, "meta", SALT_KEY);
    this.salt = typeof existingSalt?.value === "string" ? existingSalt.value : createSalt();

    if (!existingSalt) {
      await putInStore(db, "meta", { key: SALT_KEY, value: this.salt });
    }

    const key = await deriveVaultKey(password, this.salt);
    const verification = await getFromStore<MetaRecord>(db, "meta", VERIFY_KEY);

    if (verification) {
      try {
        const result = await decryptJson<{ marker: string }>(verification.value as EncryptedPayload, key);
        if (result.marker !== "selffill-vault") {
          throw new Error("Invalid vault verification marker.");
        }
      } catch (error) {
        throw new Error("Invalid vault password.", { cause: error });
      }
    } else {
      const encrypted = await encryptJson({ marker: "selffill-vault" }, key, this.salt);
      await putInStore(db, "meta", { key: VERIFY_KEY, value: encrypted });
    }

    this.key = key;
  }

  lock(): void {
    this.key = undefined;
  }

  isUnlocked(): boolean {
    return Boolean(this.key);
  }

  async getField(field: SemanticFieldId): Promise<unknown | undefined> {
    const key = this.requireKey();
    const db = await this.open();
    const record = await getFromStore<FieldRecord>(db, "fields", field);
    if (!record) {
      return undefined;
    }

    return decryptJson(record.encrypted, key);
  }

  async setField(field: SemanticFieldId, value: unknown): Promise<void> {
    const key = this.requireKey();
    const db = await this.open();
    const encrypted = await encryptJson(value, key, this.salt);

    await putInStore<FieldRecord>(db, "fields", {
      field,
      encrypted,
      updatedAt: new Date().toISOString()
    });
  }

  async deleteField(field: SemanticFieldId): Promise<void> {
    this.requireKey();
    const db = await this.open();
    await deleteFromStore(db, "fields", field);
  }

  async listFields(): Promise<SemanticFieldId[]> {
    this.requireKey();
    const db = await this.open();
    const records = await getAllFromStore<FieldRecord>(db, "fields");
    return records.map((record) => record.field).sort();
  }

  async appendReceipt(receipt: SelfFillReceipt): Promise<void> {
    this.requireKey();
    const db = await this.open();
    await putInStore(db, "receipts", receipt);
  }

  async getReceipts(): Promise<SelfFillReceipt[]> {
    this.requireKey();
    const db = await this.open();
    const receipts = await getAllFromStore<SelfFillReceipt>(db, "receipts");
    return receipts.sort((left, right) => left.timestamp.localeCompare(right.timestamp));
  }

  async exportBackup(): Promise<VaultBackup> {
    this.requireKey();
    const db = await this.open();
    const fields = await getAllFromStore<FieldRecord>(db, "fields");
    const receipts = await this.getReceipts();

    return {
      version: 1,
      createdAt: new Date().toISOString(),
      fields,
      receipts
    };
  }

  async importBackup(backup: VaultBackup): Promise<void> {
    this.requireKey();
    const db = await this.open();
    for (const field of backup.fields as FieldRecord[]) {
      await putInStore(db, "fields", field);
    }
    for (const receipt of backup.receipts) {
      await putInStore(db, "receipts", receipt);
    }
  }

  private requireKey(): CryptoKey {
    if (!this.key) {
      throw new Error("Vault is locked.");
    }

    return this.key;
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("fields")) {
          db.createObjectStore("fields", { keyPath: "field" });
        }
        if (!db.objectStoreNames.contains("receipts")) {
          db.createObjectStore("receipts", { keyPath: "receiptId" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Failed to open SelfFill vault."));
    });
  }
}

function getFromStore<T>(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return withStore<T | undefined>(db, storeName, "readonly", (store, resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error(`Failed to read ${storeName}.`));
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return withStore<T[]>(db, storeName, "readonly", (store, resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error ?? new Error(`Failed to read ${storeName}.`));
  });
}

function putInStore<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return withStore<void>(db, storeName, "readwrite", (store, resolve, reject) => {
    const request = store.put(value);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`Failed to write ${storeName}.`));
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<void> {
  return withStore<void>(db, storeName, "readwrite", (store, resolve, reject) => {
    const request = store.delete(key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`Failed to delete from ${storeName}.`));
  });
}

function withStore<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  callback: (
    store: IDBObjectStore,
    resolve: (value: T) => void,
    reject: (reason?: unknown) => void
  ) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);

    transaction.onerror = () => reject(transaction.error ?? new Error(`SelfFill transaction failed for ${storeName}.`));
    callback(store, resolve, reject);
  });
}
