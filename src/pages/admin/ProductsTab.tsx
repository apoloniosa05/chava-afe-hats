import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Archive, Edit2, Plus, RefreshCw, Upload } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { formatCents } from '@/lib/formatCurrency';
import { Button } from '@/components/ui/Button';

interface AdminVariant {
  id: string;
  sku: string;
  name: string;
  color_name: string;
  image_url: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  is_primary: boolean;
}

interface AdminProduct {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: 'chava' | 'afe' | 'collaboration';
  collection: string;
  model: string | null;
  category: string;
  description: string | null;
  price_cents: number;
  sale_price_cents: number | null;
  cost_cents: number | null;
  tax_code: string;
  taxable: boolean;
  low_stock_threshold: number;
  status: 'active' | 'out_of_stock' | 'hidden' | 'archived';
  featured: boolean;
  quantity_on_hand: number;
  quantity_reserved: number;
  product_variants: AdminVariant[];
  product_images: Array<{ id?: string; src: string; alt: string; view: 'front' | 'angle' }>;
}

export function ProductsTab() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [creating, setCreating] = useState(false);

  // Create/Edit form state
  const [form, setForm] = useState({
    name: '',
    slug: '',
    sku: '',
    brand: 'chava' as 'chava' | 'afe' | 'collaboration',
    collection: 'CHAVA HATS',
    model: '',
    category: 'Caps',
    description: '',
    priceDollars: '60.00',
    salePriceDollars: '',
    costDollars: '',
    taxCode: 'txcd_99999999',
    lowStockThreshold: '3',
    status: 'active' as AdminProduct['status'],
    featured: false,
    initialStock: '0',
    imageUrl: '',
  });

  // Stock adjustment modal
  const [stockTarget, setStockTarget] = useState<{
    productId: string;
    variantId: string | null;
    label: string;
    current: number;
  } | null>(null);
  const [newQty, setNewQty] = useState('0');
  const [stockReason, setStockReason] = useState('restock');
  const [stockNote, setStockNote] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ products: AdminProduct[] }>('/api/admin/products');
      setProducts(res.products);
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'LOAD FAILED',
        description: err instanceof Error ? err.message : 'Unable to load products.',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setForm({
      name: '',
      slug: '',
      sku: '',
      brand: 'chava',
      collection: 'CHAVA HATS',
      model: '',
      category: 'Caps',
      description: '',
      priceDollars: '60.00',
      salePriceDollars: '',
      costDollars: '',
      taxCode: 'txcd_99999999',
      lowStockThreshold: '3',
      status: 'active',
      featured: false,
      initialStock: '0',
      imageUrl: '',
    });
  };

  const openEdit = (p: AdminProduct) => {
    setCreating(false);
    setEditing(p);
    setForm({
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      brand: p.brand,
      collection: p.collection,
      model: p.model ?? '',
      category: p.category ?? 'Caps',
      description: p.description ?? '',
      priceDollars: (p.price_cents / 100).toFixed(2),
      salePriceDollars: p.sale_price_cents ? (p.sale_price_cents / 100).toFixed(2) : '',
      costDollars: p.cost_cents ? (p.cost_cents / 100).toFixed(2) : '',
      taxCode: p.tax_code ?? 'txcd_99999999',
      lowStockThreshold: String(p.low_stock_threshold ?? 3),
      status: p.status,
      featured: p.featured,
      initialStock: String(p.quantity_on_hand),
      imageUrl: p.product_images?.[0]?.src ?? '',
    });
  };

  const handlePhotoUpload = async (file: File) => {
    const slug = (form.slug || form.name || 'cap')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '');

    try {
      const uploadMeta = await adminFetch<{ signedUrl: string; publicUrl: string }>(
        '/api/admin/products?action=upload-url',
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            contentType: file.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif',
            productSlug: slug || 'cap',
          }),
        }
      );

      const putRes = await fetch(uploadMeta.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error('Failed to upload image to Supabase Storage');

      setForm((prev) => ({ ...prev, imageUrl: uploadMeta.publicUrl }));
      showToast({ type: 'success', title: 'IMAGE UPLOADED', description: 'Stored in Supabase.' });
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'UPLOAD FAILED',
        description: err instanceof Error ? err.message : 'Unable to upload image.',
      });
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const priceCents = Math.round(Number(form.priceDollars || 0) * 100);
    const salePriceCents = form.salePriceDollars
      ? Math.round(Number(form.salePriceDollars) * 100)
      : null;
    const costCents = form.costDollars ? Math.round(Number(form.costDollars) * 100) : null;

    try {
      if (editing) {
        await adminFetch('/api/admin/products', {
          method: 'PATCH',
          body: JSON.stringify({
            id: editing.id,
            name: form.name,
            sku: form.sku,
            brand: form.brand,
            collection: form.collection,
            model: form.model || null,
            category: form.category,
            description: form.description || null,
            priceCents,
            salePriceCents,
            costCents,
            taxCode: form.taxCode,
            lowStockThreshold: Number(form.lowStockThreshold || 3),
            status: form.status,
            featured: form.featured,
            ...(form.imageUrl
              ? {
                  images: [
                    { src: form.imageUrl, alt: form.name, view: 'front' },
                    ...editing.product_images.slice(1),
                  ],
                }
              : {}),
          }),
        });
        showToast({ type: 'success', title: 'PRODUCT UPDATED' });
      } else {
        await adminFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify({
            slug: form.slug.trim().toLowerCase(),
            sku: form.sku.trim(),
            name: form.name.trim(),
            brand: form.brand,
            collection: form.collection.trim(),
            model: form.model.trim() || null,
            category: form.category.trim() || 'Caps',
            description: form.description.trim() || null,
            priceCents,
            salePriceCents,
            costCents,
            taxCode: form.taxCode,
            lowStockThreshold: Number(form.lowStockThreshold || 3),
            status: form.status,
            featured: form.featured,
            initialStock: Number(form.initialStock || 0),
            images: form.imageUrl
              ? [{ src: form.imageUrl, alt: form.name, view: 'front' }]
              : [],
          }),
        });
        showToast({ type: 'success', title: 'PRODUCT CREATED' });
      }
      setEditing(null);
      setCreating(false);
      await loadProducts();
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'SAVE FAILED',
        description: err instanceof Error ? err.message : 'Unable to save product.',
      });
    }
  };

  const handleAdjustStock = async (e: FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    try {
      await adminFetch('/api/admin/products?action=adjust-stock', {
        method: 'PATCH',
        body: JSON.stringify({
          productId: stockTarget.productId,
          variantId: stockTarget.variantId,
          newQuantity: Number(newQty),
          reason: stockReason,
          note: stockNote,
        }),
      });
      showToast({ type: 'success', title: 'INVENTORY UPDATED' });
      setStockTarget(null);
      await loadProducts();
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'STOCK UPDATE FAILED',
        description: err instanceof Error ? err.message : 'Unable to adjust stock.',
      });
    }
  };

  const handleArchive = async (id: string) => {
    await adminFetch(`/api/admin/products?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    showToast({ type: 'info', title: 'PRODUCT ARCHIVED' });
    await loadProducts();
  };

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.collection.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl text-[var(--color-text-primary)]">
            CATALOG &amp; INVENTORY.
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Manage caps, prices, promo pricing, color variants, photos, and atomic inventory.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={loadProducts}
            className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)] hover:text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>REFRESH</span>
          </button>
          <Button type="button" variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>ADD CAP</span>
          </Button>
        </div>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter by name, SKU, or brand..."
        className="h-10 w-full max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm"
      />

      {(creating || editing) && (
        <form
          onSubmit={handleSaveProduct}
          className="space-y-4 rounded-[2px] border border-[var(--color-primary)] bg-[var(--color-surface)] p-6"
        >
          <h3 className="font-heading text-sm font-semibold tracking-[0.16em]">
            {editing ? `EDIT ${editing.name}` : 'NEW CAP PRODUCT'}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <input
              type="text"
              required
              disabled={Boolean(editing)}
              placeholder="Slug (e.g. chalino-calavera) *"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm disabled:opacity-50"
            />
            <input
              type="text"
              required
              placeholder="SKU *"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <select
              value={form.brand}
              onChange={(e) =>
                setForm({
                  ...form,
                  brand: e.target.value as 'chava' | 'afe' | 'collaboration',
                })
              }
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            >
              <option value="chava">CHAVA HATS</option>
              <option value="afe">AFE HATS</option>
              <option value="collaboration">Colaboración</option>
            </select>
            <input
              type="text"
              required
              placeholder="Collection label"
              value={form.collection}
              onChange={(e) => setForm({ ...form, collection: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Category (e.g. Caps)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <input
              type="number"
              step="0.01"
              required
              placeholder="Price USD *"
              value={form.priceDollars}
              onChange={(e) => setForm({ ...form, priceDollars: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Promo / Sale Price USD"
              value={form.salePriceDollars}
              onChange={(e) => setForm({ ...form, salePriceDollars: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Unit Cost USD (for profit calc)"
              value={form.costDollars}
              onChange={(e) => setForm({ ...form, costDollars: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as AdminProduct['status'] })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            >
              <option value="active">Active</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="hidden">Hidden</option>
              <option value="archived">Archived</option>
            </select>
            <input
              type="number"
              placeholder="Low Stock Threshold"
              value={form.lowStockThreshold}
              onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            {creating && (
              <input
                type="number"
                placeholder="Initial Stock"
                value={form.initialStock}
                onChange={(e) => setForm({ ...form, initialStock: e.target.value })}
                className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            )}
          </div>

          <textarea
            rows={2}
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-sm"
          />

          <div className="flex flex-wrap items-center gap-4">
            <input
              type="text"
              placeholder="Primary Image URL or upload below"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="h-10 flex-1 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <label className="inline-flex h-10 items-center gap-2 rounded-[2px] border border-[var(--color-border)] px-3 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)] hover:border-white cursor-pointer">
              <Upload className="h-4 w-4" />
              <span>UPLOAD PHOTO</span>
              <input
                type="file"
                accept="image/webp,image/jpeg,image/png,image/avif"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handlePhotoUpload(file);
                }}
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--color-metallic)]">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                className="accent-[var(--color-primary)]"
              />
              <span>Featured</span>
            </label>
          </div>

          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="sm">
              SAVE PRODUCT
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
            >
              CANCEL
            </Button>
          </div>
        </form>
      )}

      {stockTarget && (
        <form
          onSubmit={handleAdjustStock}
          className="space-y-3 rounded-[2px] border border-[var(--color-primary)] bg-[var(--color-surface)] p-5"
        >
          <p className="font-heading text-xs font-semibold tracking-[0.16em]">
            ADJUST STOCK: {stockTarget.label} (CURRENT: {stockTarget.current})
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="number"
              min={0}
              required
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <select
              value={stockReason}
              onChange={(e) => setStockReason(e.target.value)}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            >
              <option value="restock">Restock</option>
              <option value="manual_adjustment">Manual Count Adjustment</option>
              <option value="damaged">Damaged / Write-off</option>
            </select>
            <input
              type="text"
              placeholder="Audit note (optional)"
              value={stockNote}
              onChange={(e) => setStockNote(e.target.value)}
              className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="sm">
              APPLY STOCK
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setStockTarget(null)}>
              CANCEL
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[var(--color-text-secondary)]">Loading products...</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {p.product_images?.[0]?.src && (
                    <img
                      src={p.product_images[0].src}
                      alt={p.name}
                      className="h-14 w-12 rounded-[2px] border border-[var(--color-border)] object-cover"
                    />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-2xl">{p.name}</span>
                      <span className="rounded-[2px] border border-[var(--color-border)] px-2 py-0.5 font-heading text-[10px] tracking-[0.14em] text-[var(--color-metallic)]">
                        {p.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      SKU: {p.sku} · {p.collection} · {formatCents(p.price_cents)}
                      {p.sale_price_cents ? ` (Promo: ${formatCents(p.sale_price_cents)})` : ''}
                      {' · '}On hand: {p.quantity_on_hand} (Reserved: {p.quantity_reserved})
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {p.product_variants.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setStockTarget({
                          productId: p.id,
                          variantId: null,
                          label: p.name,
                          current: p.quantity_on_hand,
                        });
                        setNewQty(String(p.quantity_on_hand));
                      }}
                      className="rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] text-[var(--color-metallic)] hover:border-white cursor-pointer"
                    >
                      STOCK ({p.quantity_on_hand})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] text-[var(--color-metallic)] hover:border-[var(--color-primary)] hover:text-white cursor-pointer"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>EDIT</span>
                  </button>
                  {p.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleArchive(p.id)}
                      className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] text-[var(--color-text-secondary)] hover:border-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>ARCHIVE</span>
                    </button>
                  )}
                </div>
              </div>

              {p.product_variants.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--color-border)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                  {p.product_variants.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-[var(--color-text-primary)]">{v.color_name}</p>
                        <p className="text-[var(--color-text-secondary)]">
                          {v.sku} · On hand: {v.quantity_on_hand} (Res: {v.quantity_reserved})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStockTarget({
                            productId: p.id,
                            variantId: v.id,
                            label: `${p.name} — ${v.color_name}`,
                            current: v.quantity_on_hand,
                          });
                          setNewQty(String(v.quantity_on_hand));
                        }}
                        className="rounded-[2px] border border-[var(--color-border)] px-2 py-1 font-heading text-[10px] tracking-[0.12em] hover:border-[var(--color-primary)] cursor-pointer"
                      >
                        ADJUST
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
