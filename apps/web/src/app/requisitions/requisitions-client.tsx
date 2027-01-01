"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Product = { id: string; sku: string; name: string; unit: string; stockQuantity: number; purchasePrice: number };
type Item = { productId: string; sku: string; name: string; unit: string; stockQuantity: number; requestedQuantity: number; approvedQuantity: number; receivedQuantity: number; unitCostEstimate: number };
type Requisition = { id: string; reference: string; status: string; reason: string; notes: string | null; createdAt: string; approvedAt: string | null; receivedAt: string | null; requestedBy: { id: string; fullName: string }; approvedBy: { id: string; fullName: string } | null; items: Item[] };
const statusLabel: Record<string,string> = { DRAFT:"Brouillon", SUBMITTED:"À approuver", APPROVED:"Approuvée", PARTIALLY_RECEIVED:"Partiellement réceptionnée", REJECTED:"Refusée", RECEIVED:"Réceptionnée", CANCELLED:"Annulée" };

export default function RequisitionsClient({ canWrite, canApprove, currency }: { canWrite:boolean; canApprove:boolean; currency:string }) {
  const [products,setProducts]=useState<Product[]>([]);
  const [items,setItems]=useState<Requisition[]>([]);
  const [reason,setReason]=useState("");
  const [notes,setNotes]=useState("");
  const [productId,setProductId]=useState("");
  const [quantity,setQuantity]=useState("1");
  const [cart,setCart]=useState<{product:Product;quantity:number}[]>([]);
  const [filter,setFilter]=useState("ALL");
  const [search,setSearch]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const money=(value:number)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(value)+" "+currency;
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{const r=await fetch("/api/requisitions",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Chargement impossible.");setItems(d.requisitions);setProducts(d.products);}
    catch(e){setError(e instanceof Error?e.message:"Réquisitions indisponibles.");}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  const visible=useMemo(()=>items.filter(i=>(filter==="ALL"||i.status===filter)&&(!search.trim()||i.reference.toLowerCase().includes(search.toLowerCase())||i.reason.toLowerCase().includes(search.toLowerCase())||i.requestedBy.fullName.toLowerCase().includes(search.toLowerCase()))),[items,filter,search]);
  const totalAmount=items.reduce((sum,item)=>sum+item.items.reduce((subtotal,line)=>subtotal+line.requestedQuantity*line.unitCostEstimate,0),0);
  const approvedCount=items.filter(i=>["APPROVED","PARTIALLY_RECEIVED","RECEIVED"].includes(i.status)).length;
  const pendingCount=items.filter(i=>i.status==="SUBMITTED").length;
  const rejectedCount=items.filter(i=>i.status==="REJECTED").length;
  function addItem(){
    const product=products.find(p=>p.id===productId),amount=Number(quantity);
    if(!product||!Number.isFinite(amount)||amount<=0){setError("Choisissez un produit et une quantité valide.");return;}
    setCart(current=>{const found=current.find(i=>i.product.id===product.id);return found?current.map(i=>i.product.id===product.id?{...i,quantity:i.quantity+amount}:i):[...current,{product,quantity:amount}];});
    setProductId("");setQuantity("1");setError("");
  }
  async function create(){
    if(!reason.trim()||!cart.length){setError("Indiquez le motif et ajoutez au moins un article.");return;}
    setBusy(true);setError("");setNotice("");
    try{const r=await fetch("/api/requisitions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason,notes,items:cart.map(i=>({productId:i.product.id,quantity:i.quantity,unitCostEstimate:i.product.purchasePrice}))})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Création impossible.");setNotice("Réquisition "+d.requisition.reference+" envoyée pour approbation.");setReason("");setNotes("");setCart([]);await load();}
    catch(e){setError(e instanceof Error?e.message:"Création impossible.");}
    finally{setBusy(false);}
  }
  async function act(item:Requisition,action:string){
    setBusy(true);setError("");setNotice("");
    try{
      const body:Record<string,unknown>={requisitionId:item.id,action};
      if(action==="receive")body.items=item.items.map(i=>({productId:i.productId,quantity:Math.max(0,i.approvedQuantity-i.receivedQuantity)}));
      if(action==="reject")body.reason="Demande non approuvée";
      const r=await fetch("/api/requisitions",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const d=await r.json();if(!r.ok)throw new Error(d.error||"Action impossible.");
      setNotice("Réquisition "+item.reference+" : "+(statusLabel[d.requisition.status]||d.requisition.status)+".");await load();
    }catch(e){setError(e instanceof Error?e.message:"Action impossible.");}
    finally{setBusy(false);}
  }
  return <section className="purchases-workspace requisitions-reference-workspace">
    {error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}
    {notice&&<p className="catalog-feedback" role="status">{notice}</p>}
    <div className="requisition-reference-search"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une réquisition…"/><button type="button" onClick={()=>void load()}>↻</button></div>
    <div className="requisition-reference-kpis"><article><span>▤</span><small>Total réquisitions</small><strong>{items.length}</strong></article><article className="is-approved"><span>✓</span><small>Approuvées</small><strong>{approvedCount}</strong></article><article className="is-pending"><span>◷</span><small>En attente</small><strong>{pendingCount}</strong></article><article className="is-rejected"><span>×</span><small>Refusées</small><strong>{rejectedCount}</strong></article></div>
    {canWrite&&<section className="sales-cart-panel requisition-create-panel">
      <div className="sales-panel-heading"><div><span>NOUVELLE DEMANDE</span><h2>Créer une réquisition</h2></div><strong>{cart.length} article(s)</strong></div>
      <label className="purchase-supplier-field">Motif de la demande<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={180} placeholder="Ex. Réapprovisionnement du rayon plomberie"/></label>
      <div className="purchase-cart-line">
        <label style={{flex:2}}>Produit<select value={productId} onChange={e=>setProductId(e.target.value)}><option value="">Sélectionner un produit</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.sku} · stock {p.stockQuantity}</option>)}</select></label>
        <label>Quantité<input type="number" min="0.001" step="0.001" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
        <button type="button" onClick={addItem}>Ajouter</button>
      </div>
      {cart.map(i=><div className="purchase-cart-line" key={i.product.id}><strong>{i.product.name}</strong><span>{i.quantity} {i.product.unit}</span><button type="button" onClick={()=>setCart(c=>c.filter(x=>x.product.id!==i.product.id))}>Retirer</button></div>)}
      <label className="purchase-supplier-field">Commentaire (facultatif)<textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={1000} rows={2}/></label>
      <button className="sales-confirm-button" type="button" disabled={busy||!cart.length||!reason.trim()} onClick={()=>void create()}>{busy?"Enregistrement…":"Soumettre la réquisition"}</button>
      <small className="sales-hint">La demande ne modifie pas le stock. Les quantités ne sont ajoutées qu’après validation et réception.</small>
    </section>}
    <section className="sales-history-panel requisition-list-panel">
      <div className="sales-panel-heading"><div><span>TRAÇABILITÉ DES DEMANDES</span><h2>Suivi des réquisitions</h2></div><button type="button" onClick={()=>void load()}>Actualiser</button></div>
      <div className="sales-view-tabs requisition-filter-tabs">{[["ALL","Toutes"],["SUBMITTED","En attente"],["APPROVED","Approuvées"],["RECEIVED","Réceptionnées"],["REJECTED","Refusées"]].map(([key,label])=><button key={key} type="button" className={filter===key?"is-active":""} onClick={()=>setFilter(key)}>{label}</button>)}</div>
      {loading?<p className="catalog-empty">Chargement…</p>:visible.length===0?<p className="catalog-empty">Aucune réquisition pour ce filtre.</p>:visible.map(item=><article key={item.id} className="sales-history-panel requisition-reference-card">
        <div className="requisition-card-heading"><span className="requisition-document-icon">▤</span><div><strong>Réquisition N° {item.reference}</strong><small>Demandée le : {new Date(item.createdAt).toLocaleDateString("fr-FR")} · Par : {item.requestedBy.fullName}</small><b>{item.reason}</b></div><span className={"requisition-status status-"+item.status.toLowerCase()}>{statusLabel[item.status]||item.status}</span></div>
        <div className="requisition-items-strip">{item.items.map(i=><div key={i.productId}><strong>{i.name}</strong><small>Demandé : {i.requestedQuantity} {i.unit}</small><small>Reçu : {i.receivedQuantity} {i.unit}</small></div>)}<b>{item.items.length} article(s)</b><strong className="requisition-card-total">{money(item.items.reduce((sum,i)=>sum+i.requestedQuantity*i.unitCostEstimate,0))}</strong></div>
        {item.notes&&<p>{item.notes}</p>}
        <div className="sales-view-tabs requisition-card-actions">
          {canApprove&&item.status==="SUBMITTED"&&<><button type="button" disabled={busy} onClick={()=>void act(item,"approve")}>Approuver les quantités demandées</button><button type="button" disabled={busy} onClick={()=>void act(item,"reject")}>Refuser</button></>}
          {canWrite&&(item.status==="APPROVED"||item.status==="PARTIALLY_RECEIVED")&&<button type="button" disabled={busy} onClick={()=>void act(item,"receive")}>Confirmer la réception complète</button>}
          {canWrite&&["DRAFT","SUBMITTED"].includes(item.status)&&<button type="button" disabled={busy} onClick={()=>void act(item,"cancel")}>Annuler la demande</button>}
        </div>
      </article>)}
    </section>
    <div className="requisition-reference-total"><span>▥</span><div><small>Total des réquisitions</small><strong>{money(totalAmount)}</strong></div><button type="button" onClick={()=>window.print()}>▣ Imprimer la liste</button></div>
  </section>;
}
