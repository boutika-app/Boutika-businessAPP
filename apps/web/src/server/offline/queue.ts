export type OfflineOperation = {
  operationId: string;
  organizationId: string;
  deviceId: string;
  aggregateType: string;
  aggregateId: string;
  operationType: string;
  payload: unknown;
  createdAt: string;
  /** Server Product.updatedAt observed before this offline mutation. */
  baseUpdatedAt?: string;
};

const DATABASE_NAME = "boutika-offline";
const DATABASE_VERSION = 1;
const STORE_NAME = "outbox";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB indisponible."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "operationId" });
        store.createIndex("createdAt", "createdAt");
        store.createIndex("organizationId", "organizationId");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ouverture de la base locale impossible."));
  });
}

export async function enqueueOfflineOperation(operation: OfflineOperation): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(operation);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Enregistrement local impossible."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Enregistrement local annulé."));
  });
  database.close();
}

export async function readOfflineOutbox(): Promise<OfflineOperation[]> {
  const database = await openDatabase();
  const items = await new Promise<OfflineOperation[]>((resolve, reject) => {
    const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result as OfflineOperation[]);
    request.onerror = () => reject(request.error ?? new Error("Lecture de la file locale impossible."));
  });
  database.close();
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeOfflineOperation(operationId: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(operationId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Suppression locale impossible."));
  });
  database.close();
}


/** Add a business mutation to the durable browser outbox. The device must already be registered by the authenticated app. */
export async function enqueueOfflineBusinessOperation(
  aggregateType: "SALE" | "PURCHASE" | "PAYMENT" | "PURCHASE_PAYMENT",
  aggregateId: string,
  payload: unknown,
  baseUpdatedAt?: string,
): Promise<string> {
  if (typeof localStorage === "undefined" || typeof crypto === "undefined" || !crypto.randomUUID) {
    throw new Error("Stockage local sécurisé indisponible.");
  }
  const organizationId = localStorage.getItem("boutika_organization_id");
  const deviceId = localStorage.getItem("boutika_device_key");
  if (!organizationId || !deviceId) {
    throw new Error("Cet appareil doit être associé à l'entreprise avant de travailler hors connexion.");
  }
  const operationId = crypto.randomUUID();
  await enqueueOfflineOperation({
    operationId,
    organizationId,
    deviceId,
    aggregateType,
    aggregateId,
    operationType: "CREATE",
    payload,
    createdAt: new Date().toISOString(),
    baseUpdatedAt,
  });
  return operationId;
}
