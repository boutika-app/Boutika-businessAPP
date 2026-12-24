"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
type Company={id:string;name:string;logoUrl:string|null;currency:string};
type User={id:string;fullName:string;username:string};
type Summary={period:string;metrics:{productsCount:number;categoriesCount:number;lowStockCount:number;salesCount:number;revenue:number;revenueToday:number;revenueMonth:number;revenueYear:number;inventoryCost:number};lowStock:{id:string;name:string;sku:string;quantity:number;minimum:number}[];recentMovements:{id:string;type:string;quantity:number;product:string;sku:string;createdAt:string}[];recentSales:{id:string;reference:string;amount:number;createdAt:string}[]};
const modules=[
 {icon:"🛒",label:"Ventes",description:"Enregistrer les ventes",href:"",available:false,tone:"violet",count:"1"},
 {icon:"⬡",label:"Produits",description:"Catalogue et tarifs",href:"/produits",available:true,tone:"orange"},
 {icon:"▦",label:"Stock",description:"Entrées et sorties",href:"/stocks",available:true,tone:"violet"},
 {icon:"▤",label:"Comptabilité",description:"Suivi financier",href:"",available:false,tone:"orange"},
 {icon:"🧺",label:"Achat",description:"Gestion des achats",href:"",available:false,tone:"violet"},
 {icon:"☷",label:"Réquisition",description:"Demandes internes",href:"",available:false,tone:"orange"},
 {icon:"▤",label:"Facturation",description:"Factures clients",href:"",available:false,tone:"violet"},
 {icon:"▣",label:"Journal de ventes",description:"Historique des ventes",href:"",available:false,tone:"orange"},
 {icon:"▥",label:"Rapports",description:"Analyses et statistiques",href:"",available:false,tone:"violet"},
] as const;
const money=(n:number,currency:string)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(n)+" "+currency;
export default function DashboardClient({company,user,permissions}:{company:Company;user:User;permissions:string[]}){
 const router=useRouter(),[online,setOnline]=useState(true),[loggingOut,setLoggingOut]=useState(false),[summary,setSummary]=useState<Summary|null>(null),[summaryError,setSummaryError]=useState(""),[moreOpen,setMoreOpen]=useState(false),[notificationsOpen,setNotificationsOpen]=useState(false);
 const allowed=modules.map(m=>({...m,available:m.available&&(m.label==="Produits"?permissions.includes("products.read"):m.label==="Stock"?permissions.includes("stock.read"):true)}));
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);update();window.addEventListener("online",update);window.addEventListener("offline",update);return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update)}},[]);
 useEffect(()=>{if(!permissions.includes("reports.read")){setSummaryError("Les indicateurs ne sont pas autorisés pour votre rôle.");return}let active=true;fetch("/api/dashboard/summary",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Indicateurs indisponibles.");if(active)setSummary(d as Summary)}).catch(e=>{if(active)setSummaryError(e instanceof Error?e.message:"Indicateurs indisponibles.")});return()=>{active=false}},[permissions]);
 async function logout(){if(loggingOut)return;setLoggingOut(true);try{await fetch("/api/auth/logout",{method:"POST"})}finally{router.replace("/connexion");router.refresh()}}
 const recent=[...(summary?.recentSales||[]).map(s=>({id:s.id,kind:"sale",title:"Nouvelle vente enregistrée",detail:new Date(s.createdAt).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})+" · N° "+s.reference,value:money(s.amount,company.currency)})),...(summary?.recentMovements||[]).map(m=>({id:m.id,kind:"stock",title:m.quantity>0?"Produit ajouté en stock":"Sortie de stock",detail:new Date(m.createdAt).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})+" · "+m.product,value:(m.quantity>0?"+":"")+m.quantity+" pcs"}))].sort((a,b)=>b.id.localeCompare(a.id)).slice(0,4);
 return <main className="boutika-dashboard">
  <section className="dashboard-hero">
   <div className="dashboard-hero-art" aria-hidden="true"/>
   <div className="dashboard-hero-brand"><span className="dashboard-cart-mark">🛒</span><div><strong>BOUTIK<span>ä</span></strong><small>Gérez votre boutique,<br/>simplifiez votre quotidien !</small></div></div>
   <div className="dashboard-hero-store" aria-hidden="true"><img src="/assets/3d/boutika-store-3d(1).png" alt=""/></div>
   <div className="dashboard-profile"><div className="dashboard-profile-avatar"><span>{user.fullName.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</span><i/></div><div className="dashboard-profile-copy"><strong>{user.fullName}</strong><small>Bienvenue sur votre espace · {company.name}</small></div><button type="button" className="dashboard-profile-switch" onClick={()=>setMoreOpen(v=>!v)} aria-label="Afficher les options">⌄</button><div className="dashboard-profile-actions"><button type="button" onClick={()=>setNotificationsOpen(v=>!v)} aria-label="Notifications">♟<i>3</i></button><button type="button" onClick={()=>router.push("/administration")} aria-label="Paramètres">⚙</button><button type="button" onClick={logout} disabled={loggingOut} aria-label="Déconnexion">↪</button></div></div>
   {moreOpen&&<div className="dashboard-popover"><button onClick={()=>router.push("/administration")}>Administration</button><button onClick={logout}>Déconnexion</button></div>}
   {notificationsOpen&&<div className="dashboard-popover dashboard-notice"><strong>Notifications</strong><span>Aucune nouvelle notification système.</span><button onClick={()=>setNotificationsOpen(false)}>Fermer</button></div>}
  </section>
  <section className="dashboard-revenue" aria-label="Chiffre d'affaires">
   <article className="revenue-card revenue-purple"><span>▦</span><small>Ventes Journalières</small><strong>{summary?money(summary.metrics.revenueToday,company.currency):"—"}</strong><b>Activité du jour</b><i/></article>
   <article className="revenue-card revenue-orange"><span>▦</span><small>Ventes Mensuelles</small><strong>{summary?money(summary.metrics.revenueMonth,company.currency):"—"}</strong><b>Depuis le début du mois</b><i/></article>
   <article className="revenue-card revenue-green"><span>▦</span><small>Ventes Annuelles</small><strong>{summary?money(summary.metrics.revenueYear,company.currency):"—"}</strong><b>Depuis janvier</b><i/></article>
  </section>
  {summaryError&&<p className="dashboard-live-error">{summaryError}</p>}
  <section className="dashboard-module-grid" aria-label="Modules de gestion">
   {allowed.map(m=>m.available?<Link key={m.label} href={m.href} className={"dashboard-module dashboard-module--"+m.tone}><span>{m.icon}</span><strong>{m.label}</strong>{"count" in m && m.count && <i>{m.count}</i>}</Link>:<article key={m.label} className={"dashboard-module dashboard-module--"+m.tone+" dashboard-module--locked"} title="Module en cours de développement"><span>{m.icon}</span><strong>{m.label}</strong></article>)}
  </section>
  <section className="dashboard-activity"><header><div><span>◷</span><strong>Activités récentes</strong></div><button type="button" onClick={()=>router.push("/accueil")}>Voir tout →</button></header>{recent.length?recent.map(a=><article key={a.id} className="dashboard-activity-row"><span className={"activity-icon activity-icon--"+a.kind}>{a.kind==="sale"?"🛒":"⬡"}</span><div><strong>{a.title}</strong><small>{a.detail}</small></div><b className={a.kind==="sale"?"activity-value-sale":"activity-value-stock"}>{a.value}</b></article>):<p className="dashboard-activity-empty">{summary?"Aucune activité commerciale enregistrée pour le moment.":"Chargement des activités…"}</p>}</section>
  <section className="dashboard-extra-metrics"><span>{summary?.metrics.productsCount??"—"} produits</span><span>{summary?.metrics.lowStockCount??"—"} alertes de stock</span><span className={online?"online":"offline"}>{online?"En ligne":"Hors connexion"}</span></section>
  <nav className="dashboard-bottom-nav"><Link className="active" href="/accueil"><span>◆</span>Accueil</Link><button type="button" disabled><span>▥</span>Rapports</button><button type="button" className="dashboard-scan" disabled aria-label="Scanner">▣</button><button type="button" disabled><span>♟</span>Clients</button><button type="button" onClick={()=>setMoreOpen(v=>!v)}><span>•••</span>Plus</button></nav>
  <footer className="dashboard-footer">Built with DSQUARE Technologies _ DTECH by Musagara Daniel · Copyright © 2027</footer>
 </main>
}