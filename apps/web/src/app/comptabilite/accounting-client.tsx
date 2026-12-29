"use client";

import Link from "next/link";

import { useCallback, useEffect, useState } from "react";

type Summary = {
  period: { from: string; to: string };
  metrics: { turnover:number; estimatedCostOfSales:number; estimatedGrossMargin:number; collected:number; receivables:number; purchases:number; supplierPayments:number; supplierPayables:number; cashIn:number; cashOut:number; cashNetMovement:number; inventoryValue:number };
  paymentMethods: { method:string; amount:number }[];
  sales: { id:string; reference:string; createdAt:string; total:number; cost:number; margin:number; paid:number; due:number }[];
  cashTransactions: { id:string; type:string; amount:number; description:string|null; reference:string|null; createdAt:string }[];
};
const money=(value:number,currency:string)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(value)+" "+currency;
const labels:Record<string,string>={CASH:"Espèces",MOBILE_MONEY:"Mobile Money",CARD:"Carte",BANK_TRANSFER:"Virement",OTHER:"Autre",SALE_RECEIPT:"Encaissement vente",PAYMENT_RECEIPT:"Paiement client",EXPENSE:"Dépense",CASH_IN:"Entrée diverse",CASH_OUT:"Sortie diverse"};

export default function AccountingClient({currency}:{currency:string}) {
  const today=new Date(), first=new Date(today.getFullYear(),today.getMonth(),1);
  const [from,setFrom]=useState(first.toISOString().slice(0,10)),[to,setTo]=useState(today.toISOString().slice(0,10));
  const [data,setData]=useState<Summary|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{const params=new URLSearchParams({from,to});const response=await fetch("/api/accounting?"+params.toString(),{cache:"no-store"});const result=await response.json();if(!response.ok)throw new Error(result.error||"Comptabilité indisponible.");setData(result);}
    catch(e){setError(e instanceof Error?e.message:"Erreur de chargement.");}
    finally{setLoading(false);}
  },[from,to]);
  useEffect(()=>{void load();},[load]);
  const m=data?.metrics;
  return <main className="accounting-page">
    <header className="accounting-header"><div><p>GESTION FINANCIÈRE</p><h1>Comptabilité</h1><span>Vue financière basée sur les ventes, paiements, achats et mouvements de caisse réels.</span></div><div className="accounting-header-actions"><Link href="/comptabilite/grand-livre">Ouvrir le grand livre →</Link><button onClick={()=>void load()} disabled={loading}>↻ Actualiser</button></div></header>
    <section className="accounting-filters"><label>Du<input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label><label>Au<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label><button onClick={()=>void load()} disabled={loading}>Appliquer</button></section>
    {error&&<p className="accounting-error" role="alert">{error}</p>}
    {loading&&!data?<p>Chargement des écritures…</p>:m&&<>
      <section className="accounting-kpis">
        <article><small>Chiffre d’affaires</small><strong>{money(m.turnover,currency)}</strong><span>Ventes de la période, hors démonstration</span></article>
        <article><small>Encaissements</small><strong>{money(m.collected,currency)}</strong><span>Paiements clients effectivement reçus</span></article>
        <article><small>Créances clients</small><strong>{money(m.receivables,currency)}</strong><span>Solde actuel des ventes de la période</span></article>
        <article><small>Marge brute estimée</small><strong>{money(m.estimatedGrossMargin,currency)}</strong><span>Après coût d’achat mémorisé à la vente</span></article>
        <article><small>Achats enregistrés</small><strong>{money(m.purchases,currency)}</strong><span>Valeur des réceptions de marchandises</span></article><article><small>Dettes fournisseurs</small><strong>{money(m.supplierPayables,currency)}</strong><span>Reste à payer sur les achats</span></article>
        <article><small>Valeur du stock</small><strong>{money(m.inventoryValue,currency)}</strong><span>Évaluation au prix d’achat courant</span></article>
      </section>
      <section className="accounting-panels">
        <article><h2>Flux de caisse physique</h2><div className="accounting-line"><span>Entrées espèces</span><b>{money(m.cashIn,currency)}</b></div><div className="accounting-line"><span>Sorties et dépenses</span><b className="accounting-negative">{money(m.cashOut,currency)}</b></div><div className="accounting-line accounting-total"><span>Mouvement net</span><b>{money(m.cashNetMovement,currency)}</b></div><p>Ces montants couvrent les mouvements espèces enregistrés dans la caisse, pas les soldes bancaires ou Mobile Money.</p></article>
        <article><h2>Encaissements par mode</h2>{data.paymentMethods.length?data.paymentMethods.map(item=><div className="accounting-line" key={item.method}><span>{labels[item.method]||item.method}</span><b>{money(item.amount,currency)}</b></div>):<p>Aucun paiement sur cette période.</p>}</article>
      </section>
      <section className="accounting-table-panel"><h2>Journal financier des ventes</h2><div className="accounting-table-wrap"><table><thead><tr><th>Référence</th><th>Date</th><th>Vente</th><th>Coût estimé</th><th>Marge estimée</th><th>Encaissé</th><th>Reste dû</th></tr></thead><tbody>{data.sales.map(sale=><tr key={sale.id}><td>{sale.reference}</td><td>{new Date(sale.createdAt).toLocaleDateString("fr-FR")}</td><td>{money(sale.total,currency)}</td><td>{money(sale.cost,currency)}</td><td>{money(sale.margin,currency)}</td><td>{money(sale.paid,currency)}</td><td>{money(sale.due,currency)}</td></tr>)}</tbody></table>{!data.sales.length&&<p>Aucune vente réelle sur cette période.</p>}</div></section>
      <section className="accounting-table-panel"><h2>Journal de caisse</h2><div className="accounting-table-wrap"><table><thead><tr><th>Opération</th><th>Motif</th><th>Date</th><th>Montant</th></tr></thead><tbody>{data.cashTransactions.map(item=><tr key={item.id}><td>{labels[item.type]||item.type}</td><td>{item.description||item.reference||"—"}</td><td>{new Date(item.createdAt).toLocaleString("fr-FR")}</td><td className={["EXPENSE","CASH_OUT"].includes(item.type)?"accounting-negative":""}>{["EXPENSE","CASH_OUT"].includes(item.type)?"−":"+"}{money(item.amount,currency)}</td></tr>)}</tbody></table>{!data.cashTransactions.length&&<p>Aucun mouvement espèces sur cette période.</p>}</div></section>
      <p className="accounting-disclaimer">Cette synthèse est un suivi de gestion : les créances clients et dettes fournisseurs sont suivies à partir des ventes, achats et règlements enregistrés. Elle ne constitue pas encore un grand livre comptable en partie double ; les charges hors caisse, taxes et écritures de régularisation restent à intégrer.</p>
    </>}
  </main>;
}
