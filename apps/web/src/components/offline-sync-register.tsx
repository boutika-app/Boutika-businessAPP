"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readOfflineOutbox, removeOfflineOperation } from "../server/offline/queue";

type QueuedOperation = Awaited<ReturnType<typeof readOfflineOutbox>>[number];

const BUSINESS_ENDPOINTS: Record<string, string> = {
  SALE: "/api/sales",
  PURCHASE: "/api/purchases",
  PAYMENT: "/api/payments",
  PURCHASE_PAYMENT: "/api/purchase-payments",
};

export function OfflineSyncRegister() {
  const running = useRef(false);
  const [conflicts,setConflicts] = useState(0);
  const [pending,setPending] = useState(0);
  const [message,setMessage] = useState("");
  const synchronize = useCallback(async () => {
    if (running.current || !navigator.onLine) return;
    const organizationId = localStorage.getItem("boutika_organization_id");
    const deviceKey = localStorage.getItem("boutika_device_key");
    if (!organizationId || !deviceKey) return;
    running.current = true;
    try {
      const queued = await readOfflineOutbox();
      const batch = queued.filter(item => item.organizationId === organizationId && item.deviceId === deviceKey).slice(0,50);
      if (!batch.length) { setPending(0); setConflicts(0); setMessage(""); return; }

      // Mutations use the same authenticated business APIs as online activity.
      // Their idempotency keys make retries safe after a lost connection.
      const stock = batch.filter(item => item.aggregateType === "STOCK");
      const business = batch.filter(item => Boolean(BUSINESS_ENDPOINTS[item.aggregateType]));
      let conflictCount = 0;
      let processed = 0;

      if (stock.length) {
        const response = await fetch("/api/sync", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({deviceKey,operations:stock.map(({operationId,aggregateType,aggregateId,operationType,payload,createdAt})=>({operationId,aggregateType,aggregateId,operationType,payload,createdAt}))}),
        });
        if (response.ok) {
          const result = await response.json();
          for (const outcome of (result.results || []) as {operationId:string;status:string}[]) {
            if (outcome.status === "APPLIED" || outcome.status === "REJECTED") {
              await removeOfflineOperation(outcome.operationId); processed++;
            } else if (outcome.status === "CONFLICT") conflictCount++;
          }
        }
      }

      for (const operation of business) {
        const endpoint = BUSINESS_ENDPOINTS[operation.aggregateType];
        if (!endpoint) continue;
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify(operation.payload),
        });
        if (response.ok) {
          await removeOfflineOperation(operation.operationId);
          processed++;
        } else if (response.status === 409) {
          conflictCount++;
        } else if (response.status >= 400 && response.status < 500) {
          // Keep rejected operations for an explicit user/admin resolution; never silently discard money or stock.
          conflictCount++;
        } else {
          break; // transient server failure: preserve this and all later operations.
        }
      }
      const remaining = (await readOfflineOutbox()).filter(item => item.organizationId === organizationId && item.deviceId === deviceKey);
      setPending(remaining.length);
      setConflicts(conflictCount);
      setMessage(conflictCount ? "Certaines opérations attendent une résolution. Elles n'ont pas été supprimées." : remaining.length ? "Synchronisation en attente : les opérations locales sont conservées." : processed ? "Toutes les opérations en attente ont été synchronisées." : "");
    } catch {
      // Keep every item until its server-side endpoint confirms successful processing.
    } finally {
      running.current = false;
    }
  },[]);
  useEffect(()=>{
    const onOnline=()=>{void synchronize()};
    window.addEventListener("online",onOnline);
    void synchronize();
    const interval=window.setInterval(()=>{if(navigator.onLine)void synchronize()},30_000);
    return()=>{window.removeEventListener("online",onOnline);window.clearInterval(interval)};
  },[synchronize]);
  if(!pending && !conflicts)return null;
  return <div role="status" aria-live="polite" style={{position:"fixed",zIndex:1000,bottom:"max(12px,env(safe-area-inset-bottom))",left:12,right:12,padding:"12px 16px",borderRadius:14,background:conflicts?"#4b3212":"#063d37",color:"#fff",boxShadow:"0 8px 28px #0005",fontSize:13}}>
    {pending} opération(s) hors ligne en attente. {message}
  </div>;
}
