"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Category = { id: string; name: string; color: string; productsCount?: number };
type Product = {
  id: string; sku: string; name: string; description: string | null; categoryId: string | null;
  category: string; unit: string; purchasePrice: number; sellingPrice: number;
  stockQuantity: number; minimumStock: number; lowStock: boolean; imageUrl: string | null; isDemo: boolean;
};
const blank = { name: "", description: "", imageUrl: "", categoryId: "", unit: "pièce", purchasePrice: "0", sellingPrice: "0", minimumStock: "0", initialStock: "0" };
const demoProductImages: Record<string, string> = {
  "QNC-001": "https://media.falabella.com/sodimacCO/239052_1/public",
  "QNC-002": "https://www.madar.com/media/catalog/product/cache/f3020b7489dcfc4d1d147cf4dad07b7f/b/a/bahrain.png",
  "QNC-003": "https://media.hornbach.ch/hb/packshot/as.6395336.jpg?dvid=8",
  "QNC-004": "https://drillo.pl/img/1150370/gwozdzie-budowlane-1-6-x-30-5kg",
  "QNC-005": "https://www.bricopresto.com/cache/images/product/peinturemateblanche20kg-538.png",
  "QNC-006": "https://www.entrepot-du-bricolage.fr/mediaw/img/PHOTO1/3396040/121018.jpg",
  "QNC-007": "https://media.adeo.com/marketplace/LMES/83590653/1997041.jpeg",
  "QNC-008": "https://cdn.manomano.com/section-de-cable-electrique-unipolaire-fs17-15-mm2-couleur-noir-echeveau-de-50-m-P-31691406-125068916_1.jpg",
  "QNC-009": "https://cpc.farnell.com/productimages/large/en_GB/TL22808-40.jpg",
  "QNC-010": "https://www.cdiscount.com/pdt2/3/2/3/1/700x700/auc3585236589323/rw/cylindre-de-securite-pour-porte-barillet-30-x-60-m.jpg",
};


export default function ProductsClient({ canWrite, canManageDemo, canSell, currency }: { canWrite: boolean; canManageDemo: boolean; canSell: boolean; currency: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(blank);
  const [categoryName, setCategoryName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Catalogue indisponible.");
      setProducts(data.products);
      setCategories(data.categories);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Catalogue indisponible.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  function setField<K extends keyof typeof blank>(key: K, value: string) {
    setForm(current => ({ ...current, [key]: value }));
  }

  async function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choisissez une image PNG, JPEG ou WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > 1_800_000) {
      setError("L’image doit peser moins de 1,8 Mo.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setField("imageUrl", String(reader.result || ""));
    reader.onerror = () => setError("Lecture de l’image impossible.");
    reader.readAsDataURL(file);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const body = {
      ...form,
      categoryId: form.categoryId || null,
      purchasePrice: Number(form.purchasePrice),
      sellingPrice: Number(form.sellingPrice),
      minimumStock: Number(form.minimumStock),
      ...(editingId ? {} : { initialStock: Number(form.initialStock) }),
    };
    try {
      const response = await fetch("/api/products", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...body, productId: editingId } : body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Enregistrement impossible.");
      setForm(blank); setEditingId(null); setShowProductForm(false);
      setNotice(editingId ? "Produit mis à jour." : "Produit créé · Référence technique générée automatiquement.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/categories", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryName, color: "#05635F" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Création impossible.");
      setCategoryName(""); setShowCategoryForm(false); setNotice("Catégorie créée."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Création impossible."); }
    finally { setBusy(false); }
  }

  async function removeDemoCatalog() {
    if (!window.confirm("Supprimer les produits de démonstration et leurs opérations fictives ? Les données réelles seront conservées.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/products", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ removeDemo: true }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Suppression impossible.");
      setNotice(data.count + " produit(s) de démonstration supprimé(s)."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Suppression impossible."); }
    finally { setBusy(false); }
  }

  async function archive(product: Product) {
    if (!window.confirm("Archiver « " + product.name + " » ? Son historique sera conservé.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/products", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: product.id, status: "ARCHIVED" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Archivage impossible.");
      setNotice("Produit archivé."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Archivage impossible."); }
    finally { setBusy(false); }
  }

  function edit(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name, description: product.description || "", imageUrl: product.imageUrl || "",
      categoryId: product.categoryId || "", unit: product.unit,
      purchasePrice: String(product.purchasePrice), sellingPrice: String(product.sellingPrice),
      minimumStock: String(product.minimumStock), initialStock: "0",
    });
    setShowProductForm(true);
  }

  const filtered = useMemo(() => products.filter(product => {
    const matchesQuery = [product.name, product.sku, product.category].some(value => value.toLowerCase().includes(query.toLowerCase()));
    const matchesCategory = categoryFilter === "all" || product.categoryId === categoryFilter;
    const matchesStock = stockFilter === "all" || (stockFilter === "low" ? product.lowStock : product.stockQuantity > 0);
    return matchesQuery && matchesCategory && matchesStock;
  }), [products, query, categoryFilter, stockFilter]);

  const money = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value) + " " + currency;

  return (
    <div className="catalog-page catalog-page--cards">
      {error && <p className="catalog-feedback catalog-error" role="alert">{error}</p>}
      {notice && <p className="catalog-feedback" role="status">{notice}</p>}

      <div className="catalog-toolbar-actions">
        {canWrite && <>
          <button type="button" onClick={() => { setEditingId(null); setForm(blank); setShowProductForm(true); }}>＋ Ajouter un produit</button>
          <button type="button" className="catalog-toolbar-secondary" onClick={() => setShowCategoryForm(true)}>＋ Ajouter une catégorie</button>
        </>}
      </div>

      {showProductForm && canWrite && <section className="catalog-modal-panel">
        <div className="catalog-modal-heading"><div><span>CATALOGUE</span><h2>{editingId ? "Modifier le produit" : "Nouveau produit"}</h2></div><button type="button" onClick={() => { setShowProductForm(false); setEditingId(null); setForm(blank); }} aria-label="Fermer">×</button></div>
        <form className="catalog-form" onSubmit={saveProduct}>
          <label className="catalog-image-upload">
            {form.imageUrl ? <img src={form.imageUrl} alt="Aperçu du produit"/> : <span>＋<small>Ajouter une image</small></span>}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseImage}/>
          </label>
          <label>Nom du produit<input value={form.name} onChange={e=>setField("name",e.target.value)} required minLength={2} maxLength={160}/></label>
          <label>Catégorie<select value={form.categoryId} onChange={e=>setField("categoryId",e.target.value)}><option value="">Général</option>{categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Prix d’achat<input type="number" min="0" step="0.01" value={form.purchasePrice} onChange={e=>setField("purchasePrice",e.target.value)} required/></label>
          <label>Prix de vente<input type="number" min="0" step="0.01" value={form.sellingPrice} onChange={e=>setField("sellingPrice",e.target.value)} required/></label>
          {!editingId && <label>Quantité initiale<input type="number" min="0" step="0.001" value={form.initialStock} onChange={e=>setField("initialStock",e.target.value)} required/></label>}
          <label>Seuil d’alerte stock<input type="number" min="0" step="0.001" value={form.minimumStock} onChange={e=>setField("minimumStock",e.target.value)} required/></label>
          <label>Unité<input value={form.unit} onChange={e=>setField("unit",e.target.value)} required maxLength={24}/></label>
          <label className="catalog-wide">Description<textarea value={form.description} onChange={e=>setField("description",e.target.value)} rows={2}/></label>
          <div className="catalog-form-actions"><button type="submit" disabled={busy}>{busy ? "Enregistrement…" : editingId ? "Enregistrer les modifications" : "Créer le produit"}</button><button type="button" className="catalog-secondary" onClick={() => { setShowProductForm(false); setEditingId(null); setForm(blank); }}>Annuler</button></div>
        </form>
      </section>}

      {showCategoryForm && canWrite && <section className="catalog-modal-panel catalog-category-modal">
        <div className="catalog-modal-heading"><div><span>ORGANISATION DU CATALOGUE</span><h2>Ajouter une catégorie</h2></div><button type="button" onClick={() => setShowCategoryForm(false)} aria-label="Fermer">×</button></div>
        <form className="category-create" onSubmit={createCategory}><input value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="Ex. : Électricité" minLength={2} maxLength={80} required/><button type="submit" disabled={busy}>{busy ? "Ajout…" : "Créer la catégorie"}</button></form>
      </section>}

      <nav className="catalog-category-chips" aria-label="Catégories du catalogue">
        <button type="button" className={categoryFilter==="all"?"is-active":""} onClick={()=>setCategoryFilter("all")}>▦ <span>Tous</span></button>
        {categories.map(category=><button type="button" key={category.id} className={categoryFilter===category.id?"is-active":""} onClick={()=>setCategoryFilter(category.id)}><span>{category.name}</span></button>)}
      </nav>

      <div className="catalog-quick-filters">
        <button type="button" className="catalog-search-toggle" aria-label="Rechercher un produit" aria-expanded={showSearch} onClick={() => { setShowSearch(value => !value); if (showSearch) setQuery(""); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
        </button>
        {showSearch && <label className="catalog-search catalog-search--open"><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nom du produit ou référence…"/><button type="button" aria-label="Fermer la recherche" onClick={() => {setQuery("");setShowSearch(false);}}>×</button></label>}
        <label className="catalog-stock-filter"><span>Stock</span><select value={stockFilter} onChange={e=>setStockFilter(e.target.value)}><option value="all">Tous</option><option value="available">En stock</option><option value="low">Stock bas</option></select></label>
        <span className="catalog-result-count">{filtered.length} produit(s)</span>
      </div>

      {loading ? <p className="catalog-empty">Chargement du catalogue…</p> : filtered.length === 0 ? <p className="catalog-empty">{products.length ? "Aucun produit ne correspond à ces filtres." : "Aucun produit enregistré pour le moment."}</p> :
        <div className="catalog-product-grid">{filtered.map(product => <article className="catalog-product-card" key={product.id}>
          <div className="catalog-product-visual">
            {(product.imageUrl || (product.isDemo ? demoProductImages[product.sku] : null)) ? <img src={product.imageUrl || demoProductImages[product.sku]} alt={product.name} loading="lazy" referrerPolicy="no-referrer"/> : <div className="catalog-product-placeholder"><span>▧</span><small>BOUTIKä</small></div>}
            <span className={product.lowStock ? "catalog-stock-pill catalog-stock-pill--low" : "catalog-stock-pill"}>{product.lowStock ? "Stock bas" : "Disponible"}</span>
            {product.isDemo && <span className="catalog-demo-pill">DÉMO</span>}
          </div>
          <div className="catalog-product-info">
            <span className="catalog-product-category">{product.category}</span>
            <h3>{product.name}</h3>
            <strong className="catalog-product-price">{money(product.sellingPrice)}</strong>
            <div className="catalog-product-stock"><span>Stock disponible</span><strong>{product.stockQuantity.toLocaleString("fr-FR")} <small>{product.unit}</small></strong></div>
            <div className="catalog-card-actions">
              {canWrite && <button type="button" aria-label={"Modifier "+product.name} title="Modifier" onClick={() => edit(product)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.8-.8 4 4-.8L19.5 7.7a2.1 2.1 0 0 0-3-3L4 16.8Z"/><path d="m14.8 6.4 2.8 2.8"/></svg></button>}
              {canSell && product.stockQuantity > 0 && <Link aria-label={"Ajouter "+product.name+" au panier"} title="Ajouter au panier" href={"/ventes/nouvelle?productId="+encodeURIComponent(product.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg></Link>}
              {canWrite && !product.isDemo && <button type="button" className="catalog-card-archive" aria-label={"Archiver "+product.name} title="Archiver" disabled={busy} onClick={() => void archive(product)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v4H4zM6 9v11h12V9M10 13h4"/></svg></button>}
            </div>
          </div>
        </article>)}</div>}
      {canManageDemo && products.some(product => product.isDemo) && <section className="catalog-demo-cleanup" aria-label="Nettoyage des données de test">
        <button type="button" disabled={busy} onClick={() => void removeDemoCatalog()}>Supprimer les produits de test</button>
      </section>}
    </div>
  );
}
