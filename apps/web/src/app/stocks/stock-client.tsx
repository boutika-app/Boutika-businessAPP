"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { enqueueOfflineOperation } from "../../server/offline/queue";
type Product = { id: string; sku: string; name: string; unit: string; stockQuantity: number; minimumStock: number; isDemo: boolean };
type Movement = { id: string; type: string; quantity: number; note: string | null; createdAt: string; product: { name: string; sku: string } };
const labels: Record<string,string> = { PURCHASE:"Entrée / achat", SALE:"Sortie / vente", RETURN:"Retour", ADJUSTMENT:"Ajustement" };

export default function StockClient({ canWrite }: { canWrite: boolean }) {
  const [products,setProducts]=useState<Product[]>([]);
  const [movements,setMovements]=useState<Movement[]>([]);
  const [productId,setProductId]=useState("");
  const [type,setType]=useState("PURCHASE");
  const [quantity,setQuantity]=useState("1");
  const [note,setNote]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const response=await fetch("/api/stock",{cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Stocks indisponibles.");
      setProducts(data.products);setMovements(data.movements);
      if(!productId&&data.products[0])setProductId(data.products[0].id);
    }catch(cause){setError(cause instanceof Error?cause.message:"Stocks indisponibles.");}
    finally{setLoading(false);}
  },[productId]);
  useEffect(()=>{void load()},[load]);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/stock",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId,type,quantity:Number(quantity),note})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Mouvement refusé.");
      setNotice("Mouvement de stock enregistré.");setQuantity("1");setNote("");await load();
    }catch(cause){
      if(!navigator.onLine && type==="ADJUSTMENT"){
        const organizationId=localStorage.getItem("boutika_organization_id"),deviceKey=localStorage.getItem("boutika_device_key");
        if(organizationId&&deviceKey){
          try{
            await enqueueOfflineOperation({operationId:crypto.randomUUID(),organizationId,deviceId:deviceKey,aggregateType:"STOCK",aggregateId:productId,operationType:"ADJUSTMENT",payload:{quantity:Number(quantity),note},createdAt:new Date().toISOString()});
            setNotice("Ajustement conservé sur cet appareil. Il sera synchronisé au retour de la connexion.");
            setQuantity("1");setNote("");return;
          }catch{setError("Impossible de conserver cet ajustement hors ligne sur cet appareil.");return;}
        }
      }
      setError(cause instanceof Error?cause.message:"Mouvement refusé.");
    }
    finally{setBusy(false);}
  }

  return <div className="stock-page">
    {error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}
    {notice&&<p className="catalog-feedback" role="status">{notice}</p>}
    {canWrite&&<section className="catalog-panel stock-entry"><h2>Enregistrer un mouvement</h2><form onSubmit={submit}>
      <label>Produit<select value={productId} onChange={e=>setProductId(e.target.value)} required><option value="">Choisir un produit</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></label>
      <label>Type de mouvement<select value={type} onChange={e=>setType(e.target.value)}><option value="PURCHASE">Entrée / achat</option><option value="SALE">Sortie / vente</option><option value="RETURN">Retour</option><option value="ADJUSTMENT">Ajustement (+ ou −)</option></select></label>
      <label>Quantité{type==="ADJUSTMENT"?" (négative pour diminuer)":""}<input type="number" step="0.001" value={quantity} onChange={e=>setQuantity(e.target.value)} required/></label>
      <label>Note / motif<input value={note} onChange={e=>setNote(e.target.value)} maxLength={500} placeholder="Motif du mouvement"/></label>
      <button type="submit" disabled={busy||!productId}>{busy?"Enregistrement…":"Valider le mouvement"}</button>
    </form></section>}
    {!canWrite&&<p className="catalog-readonly">Votre rôle permet la consultation des stocks, mais pas l’enregistrement des mouvements.</p>}
    <section className="catalog-panel"><div className="catalog-list-heading"><div><h2>État des stocks</h2><p>Quantités calculées à partir des mouvements enregistrés.</p></div><button type="button" onClick={()=>void load()} disabled={loading}>Actualiser</button></div>
      {loading?<p className="catalog-empty">Chargement…</p>:<div className="catalog-table-wrap"><table><thead><tr><th>Produit</th><th>Stock actuel</th><th>Seuil minimum</th><th>État</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><strong>{p.name}{p.isDemo&&<span className="catalog-demo-pill">DÉMO</span>}</strong><small>{p.sku}</small></td><td>{p.stockQuantity} {p.unit}</td><td>{p.minimumStock} {p.unit}</td><td><span className={p.stockQuantity<=p.minimumStock?"catalog-stock-low":"catalog-stock-ok"}>{p.stockQuantity<=p.minimumStock?"Stock faible":"Disponible"}</span></td></tr>)}</tbody></table></div>}
    </section>
    <section className="catalog-panel"><h2>Historique des mouvements</h2>{loading?<p className="catalog-empty">Chargement…</p>:movements.length===0?<p className="catalog-empty">Aucun mouvement enregistré.</p>:<div className="catalog-table-wrap"><table><thead><tr><th>Date</th><th>Produit</th><th>Opération</th><th>Quantité</th><th>Note</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{new Date(m.createdAt).toLocaleString("fr-FR")}</td><td><strong>{m.product.name}</strong><small>{m.product.sku}</small></td><td>{labels[m.type]||m.type}</td><td className={m.quantity<0?"catalog-stock-low":"catalog-stock-ok"}>{m.quantity>0?"+":""}{m.quantity}</td><td>{m.note||"—"}</td></tr>)}</tbody></table></div>}</section>
  </div>;
}
