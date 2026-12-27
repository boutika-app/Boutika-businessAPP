"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Category = { id: string; name: string; color: string; productsCount?: number };
type Product = {
  id: string; sku: string; name: string; description: string | null; categoryId: string | null;
  category: string; unit: string; purchasePrice: number; sellingPrice: number;
  stockQuantity: number; minimumStock: number; lowStock: boolean; imageUrl: string | null; isDemo: boolean;
};
const blank = { sku: "", name: "", description: "", imageUrl: "", categoryId: "", unit: "pièce", purchasePrice: "0", sellingPrice: "0", minimumStock: "0", initialStock: "0" };

export default function ProductsClient({ canWrite, canManageDemo, currency }: { canWrite: boolean; canManageDemo: boolean; currency: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(blank);
  const [categoryName, setCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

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
      setForm(blank); setEditingId(null);
      setNotice(editingId ? "Produit mis à jour." : `Produit créé dans le catalogue · Référence ${data.product?.sku || "générée"}.`);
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
      setCategoryName(""); setNotice("Catégorie créée."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Création impossible."); }
    finally { setBusy(false); }
  }

  async function saveCategory(category: Category) {
    if (editCategoryName.trim().length < 2) { setError("Le nom de catégorie est trop court."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categoryId: category.id, name: editCategoryName.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Modification impossible.");
      setEditingCategory(null); setNotice("Catégorie renommée ; les produits associés ont été mis à jour."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Modification impossible."); }
    finally { setBusy(false); }
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm("Supprimer la catégorie « " + category.name + " » ? Les produits seront conservés dans Général.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/categories", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: category.id, delete: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Suppression impossible.");
      setNotice("Catégorie supprimée ; les produits ont été conservés."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Suppression impossible."); }
    finally { setBusy(false); }
  }

  async function removeDemoCatalog() {
    if (!window.confirm("Supprimer les produits de démonstration et leurs opérations fictives ? Les données réelles seront conservées.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/products", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ removeDemo: true }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Suppression impossible.");
      setNotice(data.count + " produit(s) de démonstration supprimé(s).");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Suppression impossible."); }
    finally { setBusy(false); }
  }

  async function archive(product: Product) {
    if (!window.confirm("Archiver « " + product.name + " » ? Le produit sera retiré du catalogue actif, sans effacer son historique.")) return;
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
      sku: product.sku, name: product.name, description: product.description || "", imageUrl: product.imageUrl || "",
      categoryId: product.categoryId || "", unit: product.unit,
      purchasePrice: String(product.purchasePrice), sellingPrice: String(product.sellingPrice),
      minimumStock: String(product.minimumStock), initialStock: "0",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filtered = products.filter(p => [p.name, p.sku, p.category].some(value => value.toLowerCase().includes(query.toLowerCase())));
  return (
    <div className="catalog-page">
      {error && <p className="catalog-feedback catalog-error" role="alert">{error}</p>}
      {notice && <p className="catalog-feedback" role="status">{notice}</p>}
      {canWrite && <div className="catalog-top-grid">
        <section className="catalog-panel">
          <h2>{editingId ? "Modifier le produit" : "Ajouter un produit"}</h2>
          <form className="catalog-form" onSubmit={saveProduct}>
            
            <label>Nom du produit<input value={form.name} onChange={e=>setField("name",e.target.value)} required minLength={2}/></label>
            <label>Catégorie<select value={form.categoryId} onChange={e=>setField("categoryId",e.target.value)}><option value="">Général</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Unité<input value={form.unit} onChange={e=>setField("unit",e.target.value)} required maxLength={24}/></label>
            <label>Prix d’achat<input type="number" min="0" step="0.01" value={form.purchasePrice} onChange={e=>setField("purchasePrice",e.target.value)} required/></label>
            <label>Prix de vente<input type="number" min="0" step="0.01" value={form.sellingPrice} onChange={e=>setField("sellingPrice",e.target.value)} required/></label>
            <label>Stock minimum<input type="number" min="0" step="0.001" value={form.minimumStock} onChange={e=>setField("minimumStock",e.target.value)} required/></label>
            {!editingId && <label>Stock initial<input type="number" min="0" step="0.001" value={form.initialStock} onChange={e=>setField("initialStock",e.target.value)} required/></label>}
            <label className="catalog-wide">Image du produit (URL)<input type="url" value={form.imageUrl} onChange={e=>setField("imageUrl",e.target.value)} placeholder="https://…"/></label>\n            <label className="catalog-wide">Description<textarea value={form.description} onChange={e=>setField("description",e.target.value)} rows={2}/></label>
            <div className="catalog-form-actions"><button type="submit" disabled={busy}>{busy?"Enregistrement…":editingId?"Enregistrer les modifications":"Créer le produit"}</button>{editingId&&<button type="button" className="catalog-secondary" onClick={()=>{setEditingId(null);setForm(blank)}}>Annuler</button>}</div>
          </form>
        </section>
        <section className="catalog-panel">
          <h2>Catégories</h2>
          <form className="category-create" onSubmit={createCategory}><input value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="Nom de la catégorie" minLength={2} maxLength={80} required/><button type="submit" disabled={busy}>Ajouter</button></form>
          <div className="category-list">{categories.map(category=><div key={category.id} className="category-row"><i style={{background:category.color}}/>{editingCategory===category.id?<><input className="category-edit-input" value={editCategoryName} onChange={e=>setEditCategoryName(e.target.value)} maxLength={80}/><button type="button" disabled={busy} onClick={()=>void saveCategory(category)}>OK</button><button type="button" onClick={()=>setEditingCategory(null)}>×</button></>:<><span>{category.name}<small>{category.productsCount ?? products.filter(p=>p.categoryId===category.id).length} produit(s)</small></span><button type="button" className="category-edit-button" disabled={busy} onClick={()=>{setEditingCategory(category.id);setEditCategoryName(category.name)}}>Modifier</button><button type="button" disabled={busy} onClick={()=>void deleteCategory(category)} aria-label={"Supprimer "+category.name}>×</button></>}</div>)}{categories.length===0&&<p className="catalog-empty">Aucune catégorie personnalisée.</p>}</div>
        </section>
      </div>}
      {!canWrite && <p className="catalog-readonly">Votre rôle permet la consultation du catalogue, mais pas sa modification.</p>}
      {canManageDemo && products.some(product => product.isDemo) && <section className="catalog-demo-banner"><div><strong>Catalogue de démonstration</strong><p>10 articles de quincaillerie avec images, prix, stocks initiaux et seuils d’alerte.</p></div><button type="button" disabled={busy} onClick={() => void removeDemoCatalog()}>Supprimer les données de démonstration</button></section>}
      <section className="catalog-panel">
        <div className="catalog-list-heading"><div><h2>Catalogue des produits</h2><p>{products.length} produit(s) actif(s)</p></div><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un produit…"/></div>
        {loading ? <p className="catalog-empty">Chargement du catalogue…</p> : filtered.length===0 ? <p className="catalog-empty">Aucun produit correspondant.</p> :
          <div className="catalog-table-wrap"><table><thead><tr><th>Produit</th><th>Catégorie</th><th>Prix achat</th><th>Prix vente</th><th>Stock / alerte</th>{canWrite&&<th>Actions</th>}</tr></thead><tbody>{filtered.map(product=><tr key={product.id}><td><div className="catalog-product-cell">{product.imageUrl && <img src={product.imageUrl} alt="" width="54" height="44" loading="lazy" />}<span><strong>{product.name}</strong><small>{product.sku}{product.isDemo ? " · Démonstration" : ""}</small></span></div></td><td>{product.category}</td><td>{product.purchasePrice.toLocaleString("fr-FR")} {currency}</td><td>{product.sellingPrice.toLocaleString("fr-FR")} {currency}</td><td><span className={product.lowStock?"catalog-stock-low":"catalog-stock-ok"}>{product.stockQuantity} {product.unit}</span><small>Seuil : {product.minimumStock} {product.unit}</small></td>{canWrite&&<td>{product.isDemo?<small>Produit de démonstration</small>:<div className="catalog-actions"><button type="button" onClick={()=>edit(product)} disabled={busy}>Modifier</button><button type="button" className="catalog-archive" onClick={()=>void archive(product)} disabled={busy}>Archiver</button></div>}</td>}</tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
