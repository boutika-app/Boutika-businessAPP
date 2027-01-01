export type OfflineOperation = {
  operationId: string;
  organizationId: string;
  deviceId: string;
  userId: string;
  aggregateType: string;
  aggregateId: string;
  operationType: string;
  payload: unknown;
  createdAt: string;
  baseUpdatedAt?: string;
  blocked?: boolean;
};

type OfflineLease = { licenseId: string; deviceKey: string; validatedAt: string; offlineUntil: string };
const DATABASE_NAME = "boutika-offline";
const DATABASE_VERSION = 2;
const STORE_NAME = "outbox";
const SNAPSHOT_STORE = "snapshots";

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
      if (!database.objectStoreNames.contains(SNAPSHOT_STORE)) {
        database.createObjectStore(SNAPSHOT_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ouverture de la base locale impossible."));
  });
}

function currentDeviceContext() {
  if (typeof localStorage === "undefined") throw new Error("Stockage local indisponible.");
  const organizationId = localStorage.getItem("boutika_organization_id");
  const deviceKey = localStorage.getItem("boutika_device_key");
  const userId = localStorage.getItem("boutika_user_id");
  if (!organizationId || !deviceKey || !userId) throw new Error("Cet appareil et cet utilisateur doivent être authentifiés et associés à l’entreprise avant de travailler hors connexion.");
  const rawLease = localStorage.getItem("boutika_offline_lease");
  let lease: OfflineLease | null = null;
  try { lease = rawLease ? JSON.parse(rawLease) as OfflineLease : null; } catch { lease = null; }
  if (!lease || lease.deviceKey !== deviceKey || lease.licenseId !== localStorage.getItem("boutika_license_id") || !Number.isFinite(Date.parse(lease.offlineUntil)) || Date.parse(lease.offlineUntil) <= Date.now()) {
    throw new Error("Le droit de fonctionnement hors connexion doit d’abord être validé en ligne. Reconnectez cet appareil à Internet.");
  }
  return { organizationId, deviceKey, userId };
}

export function storeOfflineLease(lease: OfflineLease): void {
  if (typeof localStorage === "undefined") return;
  const deviceKey = localStorage.getItem("boutika_device_key");
  const licenseId = localStorage.getItem("boutika_license_id");
  if (!deviceKey || deviceKey !== lease.deviceKey || !licenseId || licenseId !== lease.licenseId) return;
  localStorage.setItem("boutika_offline_lease", JSON.stringify(lease));
}

export function clearOfflineLease(): void {
  if (typeof localStorage !== "undefined") localStorage.removeItem("boutika_offline_lease");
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

export async function updateOfflineOperationBaseVersion(operationId: string, baseUpdatedAt: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(operationId);
    request.onsuccess = () => { if (request.result) store.put({ ...request.result, baseUpdatedAt }); };
    request.onerror = () => reject(request.error ?? new Error("Mise à jour de version locale impossible."));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Mise à jour de version locale impossible."));
  });
  database.close();
}

export async function markOfflineOperationBlocked(operationId: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(operationId);
    request.onsuccess = () => { if (request.result) store.put({ ...request.result, blocked: true }); };
    request.onerror = () => reject(request.error ?? new Error("Mise à jour de l’opération locale impossible."));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Mise à jour de l’opération locale impossible."));
  });
  database.close();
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

export async function cacheOfflineSnapshot<T>(key: string, value: T): Promise<void> {
  const { organizationId, userId } = currentDeviceContext();
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    transaction.objectStore(SNAPSHOT_STORE).put({ key: organizationId + ":" + userId + ":" + key, organizationId, userId, value, updatedAt: new Date().toISOString() });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Mise en cache locale impossible."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Mise en cache locale annulée."));
  });
  database.close();
}

export async function readOfflineSnapshot<T>(key: string): Promise<T | null> {
  const { organizationId, userId } = currentDeviceContext();
  const database = await openDatabase();
  const item = await new Promise<{ value: T } | undefined>((resolve, reject) => {
    const request = database.transaction(SNAPSHOT_STORE, "readonly").objectStore(SNAPSHOT_STORE).get(organizationId + ":" + userId + ":" + key);
    request.onsuccess = () => resolve(request.result as { value: T } | undefined);
    request.onerror = () => reject(request.error ?? new Error("Lecture du cache local impossible."));
  });
  database.close();
  return item?.value ?? null;
}

export async function enqueueOfflineBusinessOperation(
  aggregateType: "SALE" | "PURCHASE" | "PAYMENT" | "PURCHASE_PAYMENT",
  aggregateId: string,
  payload: unknown,
): Promise<string> {
  const { organizationId, deviceKey, userId } = currentDeviceContext();
  if (typeof crypto === "undefined" || !crypto.randomUUID) throw new Error("Générateur d’identifiant sécurisé indisponible.");
  const operationId = crypto.randomUUID();
  await enqueueOfflineOperation({
    operationId, organizationId, deviceId: deviceKey, userId, aggregateType, aggregateId,
    operationType: "CREATE", payload, createdAt: new Date().toISOString(),
  });
  return operationId;
}

export async function enqueueOfflineStockAdjustment(
  productId: string, quantity: number, note: string, baseUpdatedAt: string,
): Promise<string> {
  const { organizationId, deviceKey, userId } = currentDeviceContext();
  if (!Number.isFinite(quantity) || quantity === 0 || !baseUpdatedAt) throw new Error("Ajustement hors connexion invalide ou sans version de stock de référence.");
  if (typeof crypto === "undefined" || !crypto.randomUUID) throw new Error("Générateur d’identifiant sécurisé indisponible.");
  const pending = await readOfflineOutbox();
  const existing = pending.find(item =>
    !item.blocked && item.organizationId === organizationId && item.deviceId === deviceKey &&
    item.userId === userId && item.aggregateType === "STOCK" && item.aggregateId === productId &&
    item.operationType === "ADJUSTMENT" && item.baseUpdatedAt === baseUpdatedAt
  );
  if (existing) {
    const previousQuantity = Number((existing.payload as { quantity?: unknown }).quantity);
    const combinedQuantity = previousQuantity + quantity;
    if (!Number.isFinite(previousQuantity)) throw new Error("Ajustement local existant invalide.");
    if (Math.abs(combinedQuantity) < 0.0000001) await removeOfflineOperation(existing.operationId);
    else await enqueueOfflineOperation({ ...existing, payload: { quantity: combinedQuantity, note: [String((existing.payload as { note?: unknown }).note || ""), note].filter(Boolean).join(" · ").slice(0, 500) } });
    return existing.operationId;
  }
  const operationId = crypto.randomUUID();
  await enqueueOfflineOperation({
    operationId, organizationId, deviceId: deviceKey, userId, aggregateType: "STOCK",
    aggregateId: productId, operationType: "ADJUSTMENT",
    payload: { quantity, note }, createdAt: new Date().toISOString(), baseUpdatedAt,
  });
  return operationId;
}
