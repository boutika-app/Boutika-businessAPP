"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type LedgerData = {
  accounts: { id:string; code:string; name:string; type:string; debit:number; credit:number }[];
  entries: { id:string; reference:string; description:string; entryDate:string; debit:number; credit:number; balanced:boolean; lines:{accountCode:string;accountName:string;label:string|null;debit:number;credit:number}[] }[];
  totals: { debit:number; credit:number; entryCount:number };
};
const money=(n:number,currency:string)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(n)+" "+currency;

export default function GeneralLedgerClient({currency,canWrite}:{currency:string;canWrite:boolean}) {
  const now=new Date(), first=new Date(now.getFullYear(),now.getMonth(),1);
  const [from,setFrom]=useState(first.toISOString().slice(0,10)),[to,setTo]=useState(now.toISOString().slice(0,10));
  const [data,setData]=useState<LedgerData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
  const [entryDate,setEntryDate]=useState(new Date().toISOString().slice(0,10)),[description,setDescription]=useState(""),[debitAccount,setDebitAccount]=useState("571"),[creditAccount,setCreditAccount]=useState("471"),[amount,setAmount]=useState(""),[saving,setSaving]=useState(false),[notice,setNotice]=useState("");
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try {
      const response=await fetch("/api/accounting/ledger?"+new URLSearchParams({from,to}),{cache:"no-store"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Grand livre indisponible.");
      setData(result);
    } catch(e) { setError(e instanceof Error?e.message:"Erreur de chargement."); }
    finally { setLoading(false); }
  },[from,to]);
  useEffect(()=>{void load();},[load]);
  async function postManualEntry(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setSaving(true);setError("");setNotice("");try{const value=Number(amount);const response=await fetch("/api/accounting/ledger/manual",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({entryDate:new Date(entryDate+"T12:00:00.000Z").toISOString(),description,lines:[{accountCode:debitAccount,debit:value,credit:0,label:description},{accountCode:creditAccount,debit:0,credit:value,label:description}]})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Écriture refusée.");setNotice("Écriture "+result.entry.reference+" validée et auditée.");setDescription("");setAmount("");await load();}catch(e){setError(e instanceof Error?e.message:"Écriture impossible.");}finally{setSaving(false);}}
  const standardAccounts=[["31","Stocks de marchandises"],["401","Fournisseurs"],["411","Clients"],["521","Banques"],["571","Caisse espèces"],["580","Mobile Money"],["601","Achats de marchandises"],["603","Variation des stocks"],["613","Locations et loyers"],["625","Transports et déplacements"],["626","Télécommunications"],["635","Impôts et taxes"],["661","Charges de personnel"],["701","Ventes de marchandises"],["445","Taxes sur le chiffre d’affaires"],["471","Compte d’attente et apports"],["658","Écarts de caisse"],["758","Écarts positifs"]] as const;
  return <main className="accounting-page">
    <header className="accounting-header"><div><p>COMPTABILITÉ GÉNÉRALE</p><h1>Grand livre</h1><span>Plan de comptes, mouvements débit/crédit et contrôle de l’équilibre des écritures validées.</span></div><Link href="/comptabilite">← Synthèse comptable</Link></header>
    <section className="accounting-filters"><label>Du<input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label><label>Au<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label><button onClick={()=>void load()} disabled={loading}>Actualiser</button></section>
    {error&&<p className="accounting-error" role="alert">{error}</p>}
    {notice&&<p className="accounting-notice" role="status">{notice}</p>}
    {canWrite&&<form className="accounting-filters" onSubmit={postManualEntry} style={{alignItems:"end",flexWrap:"wrap"}}><label>Date d’écriture<input type="date" value={entryDate} onChange={e=>setEntryDate(e.target.value)} required/></label><label>Libellé<input value={description} onChange={e=>setDescription(e.target.value)} minLength={3} maxLength={240} placeholder="Solde d’ouverture / régularisation" required/></label><label>Compte débité<select value={debitAccount} onChange={e=>setDebitAccount(e.target.value)}>{standardAccounts.map(([code,name])=><option key={code} value={code}>{code} · {name}</option>)}</select></label><label>Compte crédité<select value={creditAccount} onChange={e=>setCreditAccount(e.target.value)}>{standardAccounts.map(([code,name])=><option key={code} value={code}>{code} · {name}</option>)}</select></label><label>Montant ({currency})<input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></label><button type="submit" disabled={saving||!amount||debitAccount===creditAccount}>{saving?"Validation…":"Valider l’écriture équilibrée"}</button></form>}
    {loading&&!data?<p>Chargement du grand livre…</p>:data&&<>
      <section className="accounting-kpis"><article><small>Écritures validées affichées</small><strong>{data.totals.entryCount}</strong><span>Maximum 250 dans cette vue</span></article><article><small>Total débit</small><strong>{money(data.totals.debit,currency)}</strong><span>Somme des mouvements débiteurs</span></article><article><small>Total crédit</small><strong>{money(data.totals.credit,currency)}</strong><span>Somme des mouvements créditeurs</span></article></section>
      <section className="accounting-table-panel"><h2>Plan comptable</h2><div className="accounting-table-wrap"><table><thead><tr><th>Compte</th><th>Intitulé</th><th>Classe</th><th>Total débit</th><th>Total crédit</th><th>Solde net D-C</th></tr></thead><tbody>{data.accounts.map(a=><tr key={a.id}><td>{a.code}</td><td>{a.name}</td><td>{a.type}</td><td>{money(a.debit,currency)}</td><td>{money(a.credit,currency)}</td><td>{money(a.debit-a.credit,currency)}</td></tr>)}</tbody></table>{!data.accounts.length&&<p>Le plan comptable sera initialisé avec les comptes de l’entreprise lors de la prochaine étape de paramétrage.</p>}</div></section>
      <section className="accounting-table-panel"><h2>Journal des écritures validées</h2><div className="accounting-table-wrap"><table><thead><tr><th>Référence / Date</th><th>Libellé</th><th>Compte</th><th>Débit</th><th>Crédit</th><th>Contrôle</th></tr></thead><tbody>{data.entries.flatMap(entry=>entry.lines.map((line,index)=><tr key={entry.id+line.accountCode+index}><td>{index===0?<>{entry.reference}<br/>{new Date(entry.entryDate).toLocaleDateString("fr-FR")}</>:""}</td><td>{index===0?entry.description:line.label||"—"}</td><td>{line.accountCode} · {line.accountName}</td><td>{line.debit?money(line.debit,currency):"—"}</td><td>{line.credit?money(line.credit,currency):"—"}</td><td>{index===0?(entry.balanced?"Équilibrée":"À vérifier"):""}</td></tr>))}</tbody></table>{!data.entries.length&&<p>Aucune écriture validée pour cette période. Les opérations historiques ne seront pas artificiellement converties : elles devront être rapprochées avant leur reprise dans le journal officiel.</p>}</div></section>
    </>}
  </main>;
}
