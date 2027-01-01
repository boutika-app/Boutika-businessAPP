"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearOfflineLease,
  markOfflineOperationBlocked,
  readOfflineOutbox,
  removeOfflineOperation,
  storeOfflineLease,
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
      const stock = batch.filter(item => item.aggregateType === "STOCK");
      const business = batch.filter(item => Boolean(BUSINESS_ENDPOINTS[item.aggregateType]));
      let conflictCount = 0;
      let processed = 0;
      if (stock.length) {
        const response = await fetch("/api/sync", {
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: JSON.stringify({
            deviceKey,
            operations: stock.map(({ operationId, aggregateType, aggregateId, operationType, payload, createdAt, baseUpdatedAt }) => ({
              operationId, aggregateType, aggregateId, operationType, payload, createdAt, baseUpdatedAt,
            })),
          }),
        });
        if (response.ok) {
          const result = await response.json() as { results?: SyncOutcome[] };
          for (const outcome of result.results || []) {
            if (outcome.status === "APPLIED") { await removeOfflineOperation(outcome.operationId); processed++; }
            else { await markOfflineOperationBlocked(outcome.operationId); conflictCount++; }
          }
        }
      }
      for (const operation of business) {
        const endpoint = BUSINESS_ENDPOINTS[operation.aggregateType];
        if (!endpoint) continue;
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: JSON.stringify(operation.payload),
        });
        if (response.ok) { await removeOfflineOperation(operation.operationId); processed++; }
        else if (response.status === 409 || (response.status >= 400 && response.status < 500)) conflictCount++;
        else break;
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
    const onOnline = () => { lastLicenseCheck.current = 0; void synchronize(); };
    const onVisibility = () => { if (document.visibilityState === "visible" && navigator.onLine) void synchronize(); };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    void synchronize();
    const syncTimer = window.setInterval(() => { if (navigator.onLine) void synchronize(); }, 5_000);
    const licenseTimer = window.setInterval(() => { if (navigator.onLine) void validateLicense(true); }, 15_000);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(syncTimer);
      window.clearInterval(licenseTimer);
    };
  }, [synchronize, validateLicense]);

  if (!pending && !conflicts && !message) return null;
  return (
    <div role="status" aria-live="polite" style={{ position: "fixed", zIndex: 1000, bottom: "max(12px,env(safe-area-inset-bottom))", left: 12, right: 12, padding: "12px 16px", borderRadius: 14, background: conflicts ? "#4b3212" : "#063d37", color: "#fff", boxShadow: "0 8px 28px #0005", fontSize: 13 }}>
      {pending} opération(s) hors ligne en attente. {message}
    </div>
  );
}
