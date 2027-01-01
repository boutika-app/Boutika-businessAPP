"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { cacheOfflineSnapshot, enqueueOfflineBusinessOperation, readOfflineSnapshot } from "../../server/offline/queue";

type Product = { id: string; sku: string; name: string; category: string; unit: string; sellingPrice: number; stockQuantity: number; imageUrl: string | null; lowStock: boolean };
type CartLine = { product: Product; quantity: number };
type Customer = { id: string; name: string; phone: string | null; email: string | null };
type Sale = { id: string; reference: string; createdAt: string; total: number; paid?: number; due?: number; customer?: { id: string; name: string; phone: string | null } | null; items: { productId: string; name: string; sku: string; unit: string; quantity: number; unitPrice: number; lineTotal: number }[] };

export default function SalesClient({ canWrite, currency, initialView = "history" }: { canWrite: boolean; currency: string; initialView?: "pos" | "history" }) {
  const [products,setProducts]=useState<Product[]>([]);
  const [customers,setCustomers]=useState<Customer[]>([]);
  const [customerId,setCustomerId]=useState("");
  const [paymentAmount,setPaymentAmount]=useState("");
  const [paymentMethod,setPaymentMethod]=useState("CASH");
  const [balanceAmount,setBalanceAmount]=useState("");
  const [balanceMethod,setBalanceMethod]=useState("CASH");
  const [cart,setCart]=useState<CartLine[]>([]);
  const [sales,setSales]=useState<Sale[]>([]);
  const [query,setQuery]=useState("");
  const [categoryFilter,setCategoryFilter]=useState("Tous");
  const [showMoreCategories,setShowMoreCategories]=useState(false);
  const [historyQuery,setHistoryQuery]=useState("");
  const [historyStatus,setHistoryStatus]=useState("ALL");
  const [from,setFrom]=useState("");
  const [to,setTo]=useState("");
  const [view,setView]=useState<"pos"|"history">(initialView);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [lastSale,setLastSale]=useState<Sale|null>(null);
  const [pendingProductId,setPendingProductId]=useState("");

  const money=useCallback((amount:number)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(amount)+" "+currency,[currency]);
  const loadProducts=useCallback(async()=>{
    try{
      const response=await fetch("/api/products",{cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Impossible de charger les produits.");
      setProducts(data.products);
      void cacheOfflineSnapshot("sales-products",data.products).catch(()=>{});
    }catch(error){
      const cached=await readOfflineSnapshot<Product[]>("sales-products").catch(()=>null);
      if(cached){setProducts(cached);return;}
      throw error;
    }
  },[]);
  const loadCustomers=useCallback(async()=>{
    try{
      const response=await fetch("/api/clients",{cache:"no-store"});
      if(response.status===403){setCustomers([]);return;}
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Impossible de charger les clients.");
      setCustomers(data.customers);
      void cacheOfflineSnapshot("sales-customers",data.customers).catch(()=>{});
    }catch(error){
      const cached=await readOfflineSnapshot<Customer[]>("sales-customers").catch(()=>null);
      if(cached){setCustomers(cached);return;}
      throw error;
    }
  },[]);
  const loadSales=useCallback(async()=>{
    const params=new URLSearchParams();
    if(historyQuery.trim())params.set("q",historyQuery.trim());
    if(from)params.set("from",new Date(from+"T00:00:00").toISOString());
    if(to)params.set("to",new Date(to+"T23:59:59.999").toISOString());
    try{
      const response=await fetch("/api/sales?"+params.toString(),{cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Impossible de charger l’historique.");
      setSales(data.sales);
      void cacheOfflineSnapshot("sales-history",data.sales).catch(()=>{});
    }catch(error){
      const cached=await readOfflineSnapshot<Sale[]>("sales-history").catch(()=>null);
      if(cached){setSales(cached);return;}
      throw error;
    }
  },[historyQuery,from,to]);
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{await Promise.all([loadProducts(),loadSales(),loadCustomers()]);}
    catch(cause){setError(cause instanceof Error?cause.message:"Chargement impossible.");}
    finally{setLoading(false);}
  },[loadProducts,loadSales,loadCustomers]);
  useEffect(()=>{const onSync=()=>{void load()};void load();window.addEventListener("boutika:offline-sync-complete",onSync);return()=>window.removeEventListener("boutika:offline-sync-complete",onSync)},[load]);

  const salesCategories=useMemo(()=>["Tous",...Array.from(new Set(products.map(p=>p.category).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"fr"))],[products]);
  const visibleProducts=useMemo(()=>products.filter(p=>(p.name.toLowerCase().includes(query.toLowerCase())||p.sku.toLowerCase().includes(query.toLowerCase()))&&p.stockQuantity>0&&(categoryFilter==="Tous"||p.category===categoryFilter)),[products,query,categoryFilter]);
  const total=cart.reduce((sum,line)=>sum+line.quantity*line.product.sellingPrice,0);
  const visibleSales=sales.filter(s=>historyStatus==="ALL"||(historyStatus==="PAID"&&(s.due??Math.max(0,s.total-(s.paid??0)))<=0)||(historyStatus==="PENDING"&&(s.due??Math.max(0,s.total-(s.paid??0)))>0));
  const journalTotal=sales.reduce((sum,s)=>sum+s.total,0);
  function add(product:Product){setCart(current=>{const existing=current.find(line=>line.product.id===product.id);if(existing)return current.map(line=>line.product.id===product.id?{...line,quantity:Math.min(line.quantity+1,product.stockQuantity)}:line);return [...current,{product,quantity:1}]})}
  function setQuantity(id:string,value:number){setCart(current=>current.map(line=>line.product.id===id?{...line,quantity:Math.max(1,Math.min(Number.isFinite(value)?value:1,line.product.stockQuantity))}:line))}
  function remove(id:string){setCart(current=>current.filter(line=>line.product.id!==id))}

  async function generateInvoice(sale:Sale){
    setBusy(true);setError("");setNotice("");try{const response=await fetch("/api/invoices",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({saleId:sale.id})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Génération de facture impossible.");setNotice("Facture "+data.invoice.reference+" prête.");}catch(e){setError(e instanceof Error?e.message:"Génération de facture impossible.");}finally{setBusy(false);}
  }

  async function collectBalance(sale:Sale){
    const amount=Number(balanceAmount);if(!Number.isFinite(amount)||amount<=0||amount>(sale.due??0)){setError("Montant de règlement invalide.");return;}
    const payload={saleId:sale.id,idempotencyKey:crypto.randomUUID(),amount,method:balanceMethod};
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/payments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Règlement impossible.");
      const paid=(sale.paid??0)+amount;const updated={...sale,paid,due:Math.max(0,(sale.due??0)-amount)};setLastSale(updated);setSales(current=>current.map(item=>item.id===sale.id?updated:item));setBalanceAmount("");setNotice("Règlement enregistré pour "+sale.reference);await loadSales();
    }catch(e){
      if(!navigator.onLine || e instanceof TypeError){
        try{await enqueueOfflineBusinessOperation("PAYMENT",sale.id,payload);const updated={...sale,paid:(sale.paid??0)+amount,due:Math.max(0,(sale.due??0)-amount)};const updatedSales=sales.map(item=>item.id===sale.id?updated:item);setSales(updatedSales);void cacheOfflineSnapshot("sales-history",updatedSales).catch(()=>{});setLastSale(updated);setBalanceAmount("");setNotice("Paiement conservé sur cet appareil. Il sera envoyé dès le retour de la connexion.");}
        catch(queueError){setError(queueError instanceof Error?queueError.message:"Impossible de conserver le paiement hors connexion.");}
      }else setError(e instanceof Error?e.message:"Règlement impossible.");
    }finally{setBusy(false);}
  }

  async function validateSale(){
    if(!cart.length)return;
    const payload={idempotencyKey:crypto.randomUUID(),customerId:customerId||null,...(paymentAmount.trim()&&Number(paymentAmount)>0?{payment:{amount:Number(paymentAmount),method:paymentMethod}}:{}),items:cart.map(line=>({productId:line.product.id,quantity:line.quantity}))};
    setBusy(true);setError("");setNotice("");setLastSale(null);
    try{
      const response=await fetch("/api/sales",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"La vente n’a pas pu être enregistrée.");
      setLastSale(data.sale);setNotice("Vente enregistrée : "+data.sale.reference);setCart([]);setPaymentAmount("");setCustomerId("");
      await Promise.all([loadProducts(),loadSales()]);
    }catch(cause){
      if(!navigator.onLine || cause instanceof TypeError){
        try{await enqueueOfflineBusinessOperation("SALE",payload.idempotencyKey,payload);const updatedProducts=products.map(product=>{const line=cart.find(item=>item.product.id===product.id);return line?{...product,stockQuantity:Math.max(0,product.stockQuantity-line.quantity)}:product});setProducts(updatedProducts);void cacheOfflineSnapshot("sales-products",updatedProducts).catch(()=>{});setNotice("Vente conservée sur cet appareil. Le stock local est réservé et la vente sera synchronisée au retour du réseau.");setCart([]);setPaymentAmount("");setCustomerId("");}
        catch(queueError){setError(queueError instanceof Error?queueError.message:"Impossible de conserver la vente hors connexion.");}
      }else setError(cause instanceof Error?cause.message:"Échec de la vente.");
    }finally{setBusy(false);}
  }

  async function printSale(sale:Sale,documentType:"ticket"|"invoice"="ticket"){
    const popup=window.open("","_blank","width=760,height=800");
    if(!popup){setError("Autorisez les fenêtres contextuelles pour imprimer.");return;}
    try{
      const qr=await QRCode.toDataURL("BOUTIKA:SALE:"+sale.reference,{errorCorrectionLevel:"M",margin:1,width:180});
      const rows=sale.items.map(item=>"<tr><td>"+escapeHtml(item.name)+"</td><td>"+item.quantity+" "+escapeHtml(item.unit)+"</td><td>"+money(item.unitPrice)+"</td><td>"+money(item.lineTotal)+"</td></tr>").join("");
      const heading=documentType==="invoice"?"Facture":"Ticket de vente";
      const html="<!doctype html><html lang='fr'><meta charset='utf-8'><title>"+heading+" "+escapeHtml(sale.reference)+"</title><style>body{font:14px Arial;padding:24px;color:#123;max-width:900px;margin:auto}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:9px;border-bottom:1px solid #ddd;text-align:left}.doc-title{font-size:18px;font-weight:bold;margin-top:25px}.doc-meta{color:#456}.doc-qr{display:flex;align-items:center;gap:14px;margin-top:22px;font-size:11px}.doc-qr img{width:110px;height:110px}</style><h1>BOUTIKä</h1><p class='doc-title'>"+heading+" · "+escapeHtml(sale.reference)+"</p><p class='doc-meta'>"+new Date(sale.createdAt).toLocaleString("fr-FR")+" · Client : "+escapeHtml(sale.customer?.name||"Client de passage")+"</p><table><thead><tr><th>Article</th><th>Qté</th><th>Prix</th><th>Total</th></tr></thead><tbody>"+rows+"</tbody></table><h2>Total : "+money(sale.total)+"</h2><p>Encaissé : "+money(sale.paid??0)+" · Reste dû : "+money(sale.due??0)+"</p><div class='doc-qr'><img src='"+qr+"' alt='QR code de vérification'><span>Scanner pour vérifier cette vente<br>"+escapeHtml(sale.reference)+"</span></div><script>window.onload=()=>window.print()</script></html>";
      popup.document.write(html);popup.document.close();
    }catch{popup.close();setError("Impossible de générer le QR code du document.");}
  }
  function escapeHtml(value:string){return value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]||char));}

  return <div className="sales-workspace">
    {error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}
    {notice&&<p className="catalog-feedback" role="status">{notice}</p>}
    <div className="sales-view-tabs"><button className={view==="pos"?"is-active":""} onClick={()=>setView("pos")} type="button">＋ Nouvelle vente</button><button className={view==="history"?"is-active":""} onClick={()=>setView("history")} type="button">Historique des ventes</button></div>
    {view==="pos"&&<div className="sales-pos-layout sales-pos-reference-layout">
      <section className="sales-products-panel sales-products-reference-panel">
        <div className="sales-search-row"><label className="sales-search-wrap"><span aria-hidden="true">⌕</span><input className="sales-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un produit…"/></label><Link className="sales-scan-shortcut" href="/scanner" aria-label="Scanner un produit">▣</Link></div>
        <nav className="sales-category-chips" aria-label="Catégories de produits">
          {(showMoreCategories?salesCategories:salesCategories.slice(0,4)).map(category=><button key={category} type="button" className={categoryFilter===category?"is-active":""} onClick={()=>setCategoryFilter(category)}><span>{category==="Tous"?"▦":"•"}</span>{category}</button>)}
          <button type="button" className={showMoreCategories?"is-active":""} onClick={()=>setShowMoreCategories(value=>!value)}><span>•••</span>Plus</button>
        </nav>
        {loading?<p className="catalog-empty">Chargement des produits…</p>:visibleProducts.length===0?<p className="catalog-empty">Aucun produit disponible en stock.</p>:<div className="sales-product-grid sales-product-grid-reference" aria-label="Catalogue produits défilant horizontalement">{visibleProducts.map(product=><button type="button" className="sales-product-tile" key={product.id} onClick={()=>add(product)} disabled={!canWrite}>
          <span className="sales-product-image">{product.imageUrl?<img src={product.imageUrl} alt=""/>:<b>▧</b>}</span><strong>{product.name}</strong><span className="sales-product-price-row"><b className="sales-product-price">{money(product.sellingPrice)}</b><span className="sales-product-add" aria-hidden="true">＋</span></span>
        </button>)}</div>}
      </section>
      <aside className="sales-cart-panel sales-cart-reference-panel">
        <div className="sales-cart-heading"><strong>🛒 Articles en vente ({cart.length})</strong><button type="button" onClick={()=>setCart([])} disabled={!cart.length}>Vider</button></div>
        <div className="sales-cart-lines">{cart.length===0?<p className="catalog-empty">Ajoutez des produits au panier.</p>:cart.map(line=><div className="sales-cart-line" key={line.product.id}>
          <span className="sales-cart-thumb">{line.product.imageUrl?<img src={line.product.imageUrl} alt=""/>:"▧"}</span>
          <div><strong>{line.product.name}</strong><small>{money(line.product.sellingPrice)} × {line.quantity}</small></div>
          <b>{money(line.quantity*line.product.sellingPrice)}</b><button type="button" aria-label={"Retirer "+line.product.name} onClick={()=>remove(line.product.id)}>×</button>
        </div>)}</div>
        <details className="sales-checkout-options"><summary>Client et options de paiement</summary><div className="sales-checkout-fields sales-checkout-reference-fields"><label>Client<select value={customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">Client de passage</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}{customer.phone?" · "+customer.phone:""}</option>)}</select></label><label>Montant encaissé<input type="number" min="0" max={total} step="0.01" value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)} placeholder="Montant reçu"/></label><label>Mode de paiement<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="CASH">Espèces</option><option value="MOBILE_MONEY">Mobile money</option><option value="CARD">Carte</option><option value="BANK_TRANSFER">Virement</option><option value="OTHER">Autre</option></select></label></div></details>
        <div className="sales-reference-totals"><div><span>Total HT</span><strong>{money(total/1.16)}</strong></div><div><span>TVA (16%)</span><strong>{money(total-total/1.16)}</strong></div><div className="sales-reference-ttc"><span>Total TTC</span><strong>{money(total)}</strong></div></div>
        <div className="sales-reference-actions"><button type="button" onClick={()=>lastSale?printSale(lastSale,"ticket"):setNotice("Validez la vente pour imprimer le ticket.")}>▣ Imprimer</button><button type="button" onClick={()=>lastSale?void generateInvoice(lastSale):setNotice("Encaissez d’abord la vente pour générer sa facture.")}>▤ Facturer</button>{canWrite?<button className="sales-confirm-button" type="button" onClick={()=>void validateSale()} disabled={busy||cart.length===0}>{busy?"Encaissement…":"✓ Encaisser ›"}</button>:<p className="catalog-readonly">Consultation uniquement.</p>}</div>
        {lastSale&&<div className="sales-last-sale"><strong>Vente confirmée · {lastSale.reference}</strong><button type="button" onClick={()=>printSale(lastSale,"invoice")}>Imprimer la facture</button></div>}
      </aside>
    </div>}
    {view==="history"&&<section className="sales-history-panel sales-journal-reference">
      <div className="sales-panel-heading"><div><span>JOURNAL COMMERCIAL</span><h2>Journal des ventes</h2><small>Historique détaillé de toutes vos ventes</small></div><button type="button" onClick={()=>void loadSales()}>↻ Actualiser</button></div>
      <div className="sales-journal-search"><span>⌕</span><input value={historyQuery} onChange={e=>setHistoryQuery(e.target.value)} placeholder="Rechercher une vente…"/><Link href="/scanner" aria-label="Scanner ticket ou facture">▣</Link></div>
      <div className="sales-journal-status-tabs">{[["ALL","Tous"],["PAID","Payées"],["PENDING","En attente"]].map(([key,label])=><button key={key} type="button" className={historyStatus===key?"is-active":""} onClick={()=>setHistoryStatus(key)}>{label}</button>)}</div>
      <div className="sales-journal-kpis"><article><span>🛒</span><strong>{sales.length}</strong><small>Ventes</small></article><article><span>●</span><strong>{money(journalTotal)}</strong><small>Chiffre d’affaires</small></article><article><span>▥</span><strong>{money(sales.reduce((sum,s)=>sum+(s.paid??Math.max(0,s.total-(s.due??0))),0))}</strong><small>Encaissé</small></article><article><span>▤</span><strong>{sales.length?money(journalTotal/sales.length):money(0)}</strong><small>Moyenne vente</small></article></div>
      <div className="sales-history-filters"><input value={historyQuery} onChange={e=>setHistoryQuery(e.target.value)} placeholder="Référence ou produit…"/><label>Du<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Au<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button type="button" onClick={()=>void loadSales()}>Filtrer</button></div>
      {loading?<p className="catalog-empty">Chargement…</p>:visibleSales.length===0?<p className="catalog-empty">Aucune vente pour ce filtre.</p>:<div className="sales-journal-list">{visibleSales.map(sale=><article className="sales-journal-row" key={sale.id}><span className="sales-journal-doc">▤</span><div className="sales-journal-main"><strong>Vente N° {sale.reference}</strong><small>♟ Client : {sale.customer?.name||"Client de passage"}</small><small>◷ {new Date(sale.createdAt).toLocaleString("fr-FR")}</small></div><div className="sales-journal-amount"><strong>{money(sale.total)}</strong><span className={(sale.due??Math.max(0,sale.total-(sale.paid??0)))>0?"pending":"paid"}>{(sale.due??Math.max(0,sale.total-(sale.paid??0)))>0?"◷ En attente":"✓ Payée"}</span></div><button type="button" aria-label={"Détails "+sale.reference} onClick={()=>setLastSale(sale)}>›</button></article>)}</div>}\n      <div className="sales-journal-actions"><button type="button" onClick={()=>{if(visibleSales[0])printSale(visibleSales[0]);else setNotice("Aucune vente à imprimer.")}}>▣ Imprimer</button><button type="button" onClick={()=>{if(visibleSales[0])printSale(visibleSales[0],"invoice");else setNotice("Aucune vente à exporter.")}}>▤ Exporter PDF</button><button type="button" onClick={()=>{const summary=visibleSales.map(s=>s.reference+" · "+money(s.total)).join("\\n");if(navigator.share)void navigator.share({title:"Journal des ventes BOUTIKä",text:summary});else if(navigator.clipboard)void navigator.clipboard.writeText(summary).then(()=>setNotice("Résumé copié."));}}>↗ Partager</button></div>\n      <div className="sales-journal-total"><span>▥</span><div><small>Total des ventes</small><strong>{money(journalTotal)}</strong></div><button type="button" onClick={()=>setHistoryStatus("ALL")}>Voir rapports ›</button></div>
      {lastSale&&<div className="sales-detail-panel"><div className="sales-panel-heading"><div><span>FICHE DE VENTE</span><h2>{lastSale.reference}</h2></div><button type="button" onClick={()=>setLastSale(null)}>Fermer</button></div><p>{new Date(lastSale.createdAt).toLocaleString("fr-FR")} · Client : {lastSale.customer?.name||"Client de passage"}</p>{canWrite&&<button type="button" className="sales-confirm-button" disabled={busy} onClick={()=>void generateInvoice(lastSale)}>Générer la facture</button>}<div className="sales-balance-summary"><span>Total <strong>{money(lastSale.total)}</strong></span><span>Encaissé <strong>{money(lastSale.paid??0)}</strong></span><span>Reste dû <strong>{money(lastSale.due??Math.max(0,lastSale.total-(lastSale.paid??0)))}</strong></span></div><div className="catalog-table-wrap"><table><thead><tr><th>Produit</th><th>Quantité</th><th>Prix unitaire</th><th>Sous-total</th></tr></thead><tbody>{lastSale.items.map((item,index)=><tr key={item.productId+"-"+index}><td>{item.name}</td><td>{item.quantity} {item.unit}</td><td>{money(item.unitPrice)}</td><td>{money(item.lineTotal)}</td></tr>)}</tbody></table></div><h3>Total : {money(lastSale.total)}</h3>{(lastSale.due??0)>0&&canWrite&&<div className="sales-balance-form"><strong>Encaisser le solde</strong><input type="number" min="0.01" max={lastSale.due} step="0.01" value={balanceAmount} onChange={e=>setBalanceAmount(e.target.value)} placeholder="Montant reçu"/><select value={balanceMethod} onChange={e=>setBalanceMethod(e.target.value)}><option value="CASH">Espèces</option><option value="MOBILE_MONEY">Mobile money</option><option value="CARD">Carte</option><option value="BANK_TRANSFER">Virement</option><option value="OTHER">Autre</option></select><button type="button" className="sales-confirm-button" disabled={busy||!balanceAmount} onClick={()=>void collectBalance(lastSale)}>Enregistrer le règlement</button></div>}<div className="sales-document-actions"><button type="button" className="sales-confirm-button" onClick={()=>printSale(lastSale,"invoice")}>Imprimer facture / PDF</button><button type="button" className="sales-confirm-button" onClick={()=>printSale(lastSale,"ticket")}>Imprimer le ticket</button></div></div>}
    </section>}
  </div>;
}
