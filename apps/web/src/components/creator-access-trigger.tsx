"use client";
import { useRouter } from "next/navigation";
export function CreatorAccessTrigger({children}:{children:React.ReactNode}) {
 const router=useRouter();
 return <button type="button" className="creator-trigger" onClick={()=>router.push("/createur")} aria-label="Accéder à l’espace créateur">{children}</button>;
}