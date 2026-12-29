"use client";
import { useEffect } from "react";
export default function GlobalError({error,reset}:{error:Error&{digest?:string};reset:()=>void}){
 useEffect(()=>{console.error("BOUTIKä application error",error)},[error]);
 return <html lang="fr"><body style={{margin:0,minHeight:"100vh",background:"#10051d",color:"#f7efff",fontFamily:"Arial,sans-serif",display:"grid",placeItems:"center",padding:24}}>
 <main style={{width:"min(100%,520px)",padding:28,borderRadius:22,border:"1px solid #62457b",background:"#1c1029",boxShadow:"0 20px 60px #0008"}}>
 <p style={{color:"#c49aef",letterSpacing:2,fontSize:12,fontWeight:700}}>BOUTIKä · RÉCUPÉRATION</p><h1 style={{fontSize:25,margin:"12px 0"}}>Un chargement a été interrompu</h1>
 <p style={{color:"#c8b9d7",lineHeight:1.6}}>L’application a rencontré une erreur inattendue. Réessayez sans perdre vos données enregistrées.</p>
 {error.digest&&<small style={{color:"#a994ba"}}>Référence technique : {error.digest}</small>}
 <div style={{display:"flex",gap:12,marginTop:24}}><button onClick={()=>reset()} style={{padding:"12px 18px",border:0,borderRadius:10,color:"white",background:"#7132a6",fontWeight:700}}>Réessayer</button><button onClick={()=>window.location.reload()} style={{padding:"12px 18px",border:"1px solid #62457b",borderRadius:10,color:"#f7efff",background:"transparent"}}>Recharger l’application</button></div>
 </main></body></html>
}