"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type ReportData = {
  period: { from: string; to: string };
  currency: string;
  metrics: { salesCount: number; salesTotal: number; paidTotal: number; dueTotal: number; purchasesCount: number; purchaseTotal: number; costOfGoods: number; grossMargin: number; inventoryValue: number; lowStockCount: number };
  sales: { id: string; reference: string; customer: string; createdAt: string; total: number; cost: number; margin: number; paid: number; paidInPeriod: number; due: number }[];
  topProducts: { id: string; name: string; quantity: number; revenue: number }[];
  paymentMethods: { method: string; amount: number }[];
  movements: { id: string; product: string; sku: string; type: string; quantity: number; createdAt: string; note: string | null }[];
};

const dateValue = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
const money = (value: number, currency: string) => new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(value)+" "+currency;

export default function ReportsClient() {
  const today = new Date();
  const first = new Date(today.getFullYear(),today.getMonth(),1);
  const [from,setFrom] = useState(dateValue(first));
  const [to,setTo] = useState(dateValue(today));
  const [data,setData] = useState<ReportData|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);setError("");
    try {
      const response=await fetch("/api/reports?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to),{cache:"no-store"});
      const body=await response.json();
      if(!response.ok) throw new Error(body.error||"Chargement des rapports impossible.");
      setData(body);
    } catch(e) { setError(e instanceof Error?e.message:"Erreur de chargement."); }
    finally { setLoading(false); }
  },[from,to]);
  useEffect(()=>{void load();},[load]);
  const maxProduct = useMemo(()=>Math.max(1,...(data?.topProducts.map(p=>p.revenue)||[])),[data]);
  const maxMethod = useMemo(()=>Math.max(1,...(data?.paymentMethods.map(p=>p.amount)||[])),[data]);
  const label=(value:string)=>new Date(value).toLocaleDateString("fr-FR");
  return <main className="reports-page">
    <header className="reports-header"><div><p className="reports-eyebrow">PILOTAGE COMMERCIAL</p><h1>Rapports & statistiques</h1><p>Analyse des ventes, encaissements, achats et stocks à partir des opérations enregistrées.</p></div><button type="button" onClick={()=>void load()} disabled={loading}>↻ Actualiser</button></header>
    <section className="reports-filter"><label>Du <input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label><label>Au <input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label><button type="button" onClick={()=>{const n=new Date();setFrom(dateValue(new Date(n.getFullYear(),n.getMonth(),1)));setTo(dateValue(n));}}>Ce mois</button></section>
    {error&&<div className="reports-error" role="alert">{error}</div>}
    {loading&&!data?<div className="reports-loading">Calcul des indicateurs réels…</div>:data&&<>
      <section className="reports-kpis">
        <article><span>Chiffre d’affaires</span><strong>{money(data.metrics.salesTotal,data.currency)}</strong><small>{data.metrics.salesCount} ventes validées</small></article>
        <article><span>Encaissements</span><strong>{money(data.metrics.paidTotal,data.currency)}</strong><small>Sommes reçues sur la période</small></article>
        <article><span>Reste à encaisser</span><strong>{money(data.metrics.dueTotal,data.currency)}</strong><small>Solde des ventes de la période</small></article>
        <article><span>Marge brute estimée</span><strong>{money(data.metrics.grossMargin,data.currency)}</strong><small>Ventes moins coût d’achat des articles</small></article>
        <article><span>Achats enregistrés</span><strong>{money(data.metrics.purchaseTotal,data.currency)}</strong><small>{data.metrics.purchasesCount} opérations</small></article>
        <article><span>Valeur du stock</span><strong>{money(data.metrics.inventoryValue,data.currency)}</strong><small>{data.metrics.lowStockCount} produits au seuil d’alerte</small></article>
      </section>
      <section className="reports-grid">
        <article className="reports-panel"><h2>Meilleurs produits</h2>{data.topProducts.length===0?<p className="reports-empty">Aucune vente sur cette période.</p>:data.topProducts.map(p=><div className="reports-bar-row" key={p.id}><div><strong>{p.name}</strong><span>{p.quantity} vendu(s) · {money(p.revenue,data.currency)}</span></div><div className="reports-bar-track"><i style={{width:(p.revenue/maxProduct*100)+"%"}}/></div></div>)}</article>
        <article className="reports-panel"><h2>Encaissements par mode</h2>{data.paymentMethods.length===0?<p className="reports-empty">Aucun encaissement sur cette période.</p>:data.paymentMethods.map(p=><div className="reports-bar-row" key={p.method}><div><strong>{p.method}</strong><span>{money(p.amount,data.currency)}</span></div><div className="reports-bar-track"><i style={{width:(p.amount/maxMethod*100)+"%"}}/></div></div>)}</article>
      </section>
      <section className="reports-panel reports-table-panel"><h2>Ventes de la période</h2><div className="reports-table-wrap"><table><thead><tr><th>Référence</th><th>Date</th><th>Client</th><th>Total</th><th>Encaissé période</th><th>Solde actuel</th></tr></thead><tbody>{data.sales.map(s=><tr key={s.id}><td>{s.reference}</td><td>{label(s.createdAt)}</td><td>{s.customer}</td><td>{money(s.total,data.currency)}</td><td>{money(s.paidInPeriod,data.currency)}</td><td>{money(s.due,data.currency)}</td></tr>)}</tbody></table></div>{data.sales.length===0&&<p className="reports-empty">Aucune vente enregistrée sur la période.</p>}</section>
      <section className="reports-panel reports-table-panel"><h2>Derniers mouvements de stock</h2><div className="reports-table-wrap"><table><thead><tr><th>Date</th><th>Produit</th><th>Type</th><th>Quantité</th><th>Note</th></tr></thead><tbody>{data.movements.map(m=><tr key={m.id}><td>{label(m.createdAt)}</td><td>{m.product}<small>{m.sku}</small></td><td>{m.type}</td><td>{m.quantity>0?"+":""}{m.quantity}</td><td>{m.note||"—"}</td></tr>)}</tbody></table></div>{data.movements.length===0&&<p className="reports-empty">Aucun mouvement sur la période.</p>}</section>
    </>}
  </main>;
}
