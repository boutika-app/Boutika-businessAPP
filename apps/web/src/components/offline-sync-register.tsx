"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readOfflineOutbox, removeOfflineOperation } from "../server/offline/queue";

export function OfflineSyncRegister() {
  const running = useRef(false);
  const [conflicts,setConflicts] = useState(0);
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
      if (!batch.length) return;
      const response = await fetch("/api/sync", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({deviceKey,operations:batch.map(({operationId,aggregateType,aggregateId,operationType,payload,createdAt})=>({operationId,aggregateType,aggregateId,operationType,payload,createdAt}))}),
      });
      if (!response.ok) return;
      const result = await response.json();
      const resolved = (result.results||[]) as {operationId:string;status:string}[];
      let conflictCount = 0;
      for (const outcome of resolved) {
        if (outcome.status === "APPLIED" || outcome.status === "REJECTED") await removeOfflineOperation(outcome.operationId);
        if (outcome.status === "CONFLICT") conflictCount++;
      }
      setConflicts(conflictCount);
      setMessage(conflictCount ? "Certaines opérations hors ligne nécessitent une vérification avant application." : "");
    } catch {
      // La file locale est conservée tant que le serveur n'a pas confirmé le traitement.
    } finally {
      running.current = false;
    }
  },[]);
  useEffect(()=>{
    const onOnline=()=>{void synchronize()};
    window.addEventListener("online",onOnline);
    void synchronize();
    const interval=window.setInterval(()=>{if(navigator.onLine)void synchronize()},60_000);
    return()=>{window.removeEventListener("online",onOnline);window.clearInterval(interval)};
  },[synchronize]);
  if(!conflicts||!message)return null;
  return <div role="status" aria-live="polite" style={{position:"fixed",zIndex:1000,bottom:"max(12px,env(safe-area-inset-bottom))",left:12,right:12,padding:"12px 16px",borderRadius:14,background:"#4b3212",color:"#fff",boxShadow:"0 8px 28px #0005",fontSize:13}}>
    {conflicts} opération(s) hors ligne en conflit. {message}
  </div>;
}
