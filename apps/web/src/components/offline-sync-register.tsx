"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { shouldPauseOfflineSync } from "../server/offline/sync-policy";
import {
  clearOfflineLease,
  markOfflineOperationBlocked,
  readOfflineOutbox,
  removeOfflineOperation,
  storeOfflineLease,
  updateOfflineOperationBaseVersion,
} from "../server/offline/queue";

const BUSINESS_ENDPOINTS: Record<string, string> = {
  SALE: "/api/sales",
  PURCHASE: "/api/purchases",
  PAYMENT: "/api/payments",
  PURCHASE_PAYMENT: "/api/purchase-payments",
};
type SyncOutcome = { operationId: string; status: string; reason?: string };
type Lease = { offlineUntil?: string };

export function OfflineSyncRegister() {
  const running = useRef(false);
  const lastLicenseCheck = useRef(0);
  const [conflicts, setConflicts] = useState(0);
  const [pending, setPending] = useState(0);
  const [message, setMessage] = useState("");
  const [isOnline, setIsOnline] = useState(true);

  const cachedLeaseValid = useCallback(() => {
    const raw = localStorage.getItem("boutika_offline_lease");
    try { return Boolean(raw && Date.parse((JSON.parse(raw) as Lease).offlineUntil || "") > Date.now()); }
    catch { return false; }
  }, []);

  const validateLicense = useCallback(async (force = false): Promise<boolean> => {
    if (!navigator.onLine) return cachedLeaseValid();
    if (!force && Date.now() - lastLicenseCheck.current < 15_000) return cachedLeaseValid();
    const licenseId = localStorage.getItem("boutika_license_id");
    const deviceKey = localStorage.getItem("boutika_device_key");
    if (!licenseId || !deviceKey) return false;
    try {
      const response = await fetch("/api/licences/validate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", cache: "no-store",
        body: JSON.stringify({ licenseId, deviceKey }),
      });
      lastLicenseCheck.current = Date.now();
      const result = await response.json() as { valid?: boolean; licenseId?: string; validatedAt?: string; offlineUntil?: string };
      if (!response.ok || result.valid !== true || !result.licenseId || !result.validatedAt || !result.offlineUntil) {
        clearOfflineLease();
        return false;
      }
      storeOfflineLease({ licenseId: result.licenseId, deviceKey, validatedAt: result.validatedAt, offlineUntil: result.offlineUntil });
      return cachedLeaseValid();
    } catch {
      return cachedLeaseValid();
    }
  }, [cachedLeaseValid]);

  const refreshQueueStatus = useCallback(async () => {
    const organizationId = localStorage.getItem("boutika_organization_id");
    const deviceKey = localStorage.getItem("boutika_device_key");
    const userId = localStorage.getItem("boutika_user_id");
    if (!organizationId || !deviceKey || !userId) return;
    const queued = await readOfflineOutbox().catch(() => []);
    const deviceQueue = queued.filter(item => item.organizationId === organizationId && item.deviceId === deviceKey);
    setPending(deviceQueue.length);
    setConflicts(deviceQueue.filter(item => item.blocked || item.userId !== userId).length);
    if (!navigator.onLine && deviceQueue.length) setMessage("Mode hors connexion actif. Les opérations restent enregistrées sur cet appareil.");
  }, []);

  const synchronize = useCallback(async () => {
    if (running.current || !navigator.onLine) return;
    const organizationId = localStorage.getItem("boutika_organization_id");
    const deviceKey = localStorage.getItem("boutika_device_key");
    const userId = localStorage.getItem("boutika_user_id");
    if (!organizationId || !deviceKey || !userId) return;
    running.current = true;
    try {
      if (!await validateLicense()) {
        setMessage("Licence à vérifier en ligne. Les opérations locales restent conservées.");
        return;
      }
      const queued = await readOfflineOutbox();
      const deviceQueue = queued.filter(item => item.organizationId === organizationId && item.deviceId === deviceKey);
      const blockedCount = deviceQueue.filter(item => item.blocked || item.userId !== userId).length;
      const batch = deviceQueue.filter(item => !item.blocked && item.userId === userId).slice(0, 50);
      if (!batch.length) {
        setPending(deviceQueue.length);
        setConflicts(blockedCount);
        setMessage(blockedCount ? "Des opérations sont en conflit et restent conservées pour résolution." : "");
        return;
      }
      let conflictCount = 0;
      let processed = 0;
      const touchedProducts = new Set<string>();
      for (const operation of batch) {
        if (operation.aggregateType === "STOCK") {
          let baseUpdatedAt = operation.baseUpdatedAt;
          if (touchedProducts.has(operation.aggregateId)) {
            const productsResponse = await fetch("/api/products", { cache: "no-store", credentials: "same-origin" });
            if (!productsResponse.ok) break;
            const productsData = await productsResponse.json() as { products?: { id: string; updatedAt?: string }[] };
            const latest = productsData.products?.find(product => product.id === operation.aggregateId)?.updatedAt;
            if (!latest) { await markOfflineOperationBlocked(operation.operationId); conflictCount++; continue; }
            baseUpdatedAt = latest;
            await updateOfflineOperationBaseVersion(operation.operationId, latest);
          }
          const response = await fetch("/api/sync", {
            method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
            body: JSON.stringify({
              deviceKey,
              operations: [{ operationId: operation.operationId, aggregateType: operation.aggregateType,
                aggregateId: operation.aggregateId, operationType: operation.operationType,
                payload: operation.payload, createdAt: operation.createdAt, baseUpdatedAt }],
            }),
          });
          if (!response.ok) {
            if (shouldPauseOfflineSync(response.status)) break;
            await markOfflineOperationBlocked(operation.operationId);
            conflictCount++;
            break;
          }
          const result = await response.json() as { results?: SyncOutcome[] };
          const outcome = result.results?.[0];
          if (outcome?.status === "APPLIED") { await removeOfflineOperation(operation.operationId); processed++; }
          else { await markOfflineOperationBlocked(operation.operationId); conflictCount++; }
          continue;
        }

        const endpoint = BUSINESS_ENDPOINTS[operation.aggregateType];
        if (!endpoint) {
          await markOfflineOperationBlocked(operation.operationId);
          conflictCount++;
          break;
        }
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: JSON.stringify(operation.payload),
        });
        if (response.ok) {
          await removeOfflineOperation(operation.operationId);
          processed++;
          if (operation.aggregateType === "SALE" || operation.aggregateType === "PURCHASE") {
            const payload = operation.payload as { items?: { productId?: string }[] };
            for (const item of payload.items || []) if (item.productId) touchedProducts.add(item.productId);
          }
        } else if ([401, 403, 408, 425, 429].includes(response.status) || response.status >= 500) {
          break;
        } else {
          await markOfflineOperationBlocked(operation.operationId);
          conflictCount++;
          break;
        }
      }
      const remaining = (await readOfflineOutbox()).filter(item => item.organizationId === organizationId && item.deviceId === deviceKey);
      setPending(remaining.length);
      setConflicts(Math.max(conflictCount, remaining.filter(item => item.blocked || item.userId !== userId).length));
      if (processed > 0) window.dispatchEvent(new Event("boutika:offline-sync-complete"));
      setMessage(conflictCount || remaining.some(item => item.blocked || item.userId !== userId)
        ? "Certaines opérations nécessitent une résolution. Elles n'ont pas été supprimées."
        : remaining.length
          ? "Synchronisation en attente : les opérations locales sont conservées."
          : processed ? "Toutes les opérations en attente ont été synchronisées." : "");
    } catch {
      // Preserve all local operations when the server is unavailable.
    } finally {
      running.current = false;
    }
  }, [validateLicense]);

  useEffect(() => {
    const onOnline = () => { setIsOnline(true); lastLicenseCheck.current = 0; void synchronize(); };
    const onOffline = () => { setIsOnline(false); void refreshQueueStatus(); };
    const onVisibility = () => { if (document.visibilityState === "visible" && navigator.onLine) void synchronize(); };
    setIsOnline(navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);
    void refreshQueueStatus();
    void synchronize();
    const syncTimer = window.setInterval(() => {
      if (navigator.onLine) void synchronize();
      else void refreshQueueStatus();
    }, 5_000);
    const licenseTimer = window.setInterval(() => { if (navigator.onLine) void validateLicense(true); }, 15_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(syncTimer);
      window.clearInterval(licenseTimer);
    };
  }, [refreshQueueStatus, synchronize, validateLicense]);

  if (isOnline && !pending && !conflicts && !message) return null;
  return (
    <div role="status" aria-live="polite" style={{ position: "fixed", zIndex: 1000, bottom: "max(12px,env(safe-area-inset-bottom))", left: 12, right: 12, padding: "12px 16px", borderRadius: 14, background: conflicts ? "#4b3212" : "#063d37", color: "#fff", boxShadow: "0 8px 28px #0005", fontSize: 13 }}>
      {!isOnline ? "Mode hors connexion actif. " : ""}{pending} opération(s) en attente. {message}
    </div>
  );
}
