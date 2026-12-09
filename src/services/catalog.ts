import { PRODUCTS } from '@/data/products';
import type { BrandId, Product, ProductImage, ProductVariant } from '@/types/product';

interface DbVariantRow {
  id: string;
  sku: string;
  name: string;
  color_name: string;
  image_url: string;
  stock: number;
  in_stock: boolean;
  is_primary: boolean;
  sort_order: number;
}

interface DbImageRow {
  src: string;
  alt: string;
  view: 'front' | 'angle';
  sort_order: number;
}

interface DbProductRow {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: BrandId;
  collection: string;
  description: string | null;
  price: number | null;
  currency: 'MXN' | 'USD';
  stock: number | null;
  available: boolean | null;
  published: boolean;
  featured: boolean;
  product_variants?: DbVariantRow[];
  product_images?: DbImageRow[];
}

export interface CatalogPageResult {
  items: Product[];
  total: number;
  hasMore: boolean;
}

const PRODUCT_SELECT =
  'id,slug,sku,name,brand,collection,description,price,currency,stock,available,published,featured,' +
  'product_variants(id,sku,name,color_name,image_url,stock,in_stock,is_primary,sort_order),' +
  'product_images(src,alt,view,sort_order)';

const productCache = new Map<string, Product>();

function getSupabaseConfig(): { url: string; key: string } | null {
  const mode = import.meta.env.VITE_COMMERCE_MODE?.trim().toLowerCase();
  const url = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (mode !== 'live' || !url || !key) return null;
  return { url, key };
}

export function isSupabaseCatalogEnabled(): boolean {
  return getSupabaseConfig() !== null;
}

function cacheProducts(items: Product[]): Product[] {
  for (const item of items) {
    productCache.set(item.id, item);
  }
  return items;
}

function mapDbProduct(row: DbProductRow): Product {
  const sortedVariants = [...(row.product_variants ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return a.sort_order - b.sort_order;
  });

  const sortedImages = [...(row.product_images ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  const variants: ProductVariant[] = sortedVariants.map((v) => ({
    id: v.id,
    sku: v.sku,
    name: v.name,
    colorName: v.color_name,
    imageUrl: v.image_url,
    stock: v.stock,
    inStock: v.in_stock,
    isPrimary: v.is_primary,
  }));

  const images: ProductImage[] = sortedImages.map((img) => ({
    src: img.src,
    alt: img.alt,
    view: img.view === 'angle' ? 'angle' : 'front',
  }));

  const product: Product = {
    id: row.id,
    sku: row.sku,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    collection: row.collection,
    description: row.description,
    price: row.price !== null ? Number(row.price) : null,
    currency: row.currency,
    images,
    variants,
    stock: row.stock,
    available: row.available,
    published: row.published,
    featured: row.featured,
    isDemo: false,
  };

  productCache.set(product.id, product);
  return product;
}

function parseTotalFromContentRange(header: string | null, fallbackCount: number): number {
  if (!header) return fallbackCount;
  const slashIdx = header.indexOf('/');
  if (slashIdx === -1) return fallbackCount;
  const parsed = Number(header.slice(slashIdx + 1));
  return Number.isFinite(parsed) ? parsed : fallbackCount;
}

async function querySupabaseProducts(
  params: URLSearchParams,
  range?: { from: number; to: number },
  signal?: AbortSignal
): Promise<{ rows: DbProductRow[]; total: number }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Supabase catalog is not configured.');
  }

  const headers: Record<string, string> = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
  };
  if (range) {
    headers.Range = `${range.from}-${range.to}`;
    headers.Prefer = 'count=exact';
  }

  const res = await fetch(`${cfg.url}/rest/v1/products?${params.toString()}`, {
    headers,
    signal,
  });

  if (!res.ok) {
    throw new Error(`Supabase catalog error (${res.status})`);
  }

  const rows = (await res.json()) as DbProductRow[];
  const total = parseTotalFromContentRange(res.headers.get('content-range'), rows.length);
  return { rows, total };
}

async function tryApiCatalog(
  params: URLSearchParams,
  signal?: AbortSignal
): Promise<{ configured: boolean; items: Product[]; total: number; hasMore: boolean } | null> {
  try {
    const res = await fetch(`/api/catalog?${params.toString()}`, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      configured?: boolean;
      items?: Product[];
      total?: number;
      hasMore?: boolean;
    };
    if (!data.configured || !Array.isArray(data.items)) return null;
    return {
      configured: true,
      items: cacheProducts(data.items),
      total: Number(data.total ?? data.items.length),
      hasMore: Boolean(data.hasMore),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return null;
  }
}

export async function fetchCatalogPage(options: {
  brand?: BrandId | 'all';
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
}): Promise<CatalogPageResult> {
  const { brand = 'all', limit = 12, offset = 0, signal } = options;

  const apiParams = new URLSearchParams({
    brand,
    limit: String(limit),
    offset: String(offset),
  });
  const apiRes = await tryApiCatalog(apiParams, signal);
  if (apiRes) {
    return {
      items: apiRes.items,
      total: apiRes.total,
      hasMore: apiRes.hasMore,
    };
  }

  if (!isSupabaseCatalogEnabled()) {
    const local = PRODUCTS.filter((p) => p.published && (brand === 'all' || p.brand === brand));
    const slice = local.slice(offset, offset + limit);
    return {
      items: slice,
      total: local.length,
      hasMore: offset + slice.length < local.length,
    };
  }

  const params = new URLSearchParams({
    select: PRODUCT_SELECT,
    published: 'eq.true',
    order: 'sku.asc',
  });
  if (brand !== 'all') {
    params.set('brand', `eq.${brand}`);
  }

  const { rows, total } = await querySupabaseProducts(
    params,
    { from: offset, to: offset + limit - 1 },
    signal
  );

  const items = rows.map(mapDbProduct);
  return {
    items,
    total,
    hasMore: offset + items.length < total,
  };
}

export async function searchCatalog(
  query: string,
  limit = 16,
  signal?: AbortSignal
): Promise<Product[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const apiParams = new URLSearchParams({ q: trimmed, limit: String(limit) });
  const apiRes = await tryApiCatalog(apiParams, signal);
  if (apiRes) return apiRes.items;

  if (!isSupabaseCatalogEnabled()) {
    const q = trimmed.toLowerCase();
    return PRODUCTS.filter(
      (p) =>
        p.published &&
        (p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.collection.toLowerCase().includes(q))
    ).slice(0, limit);
  }

  const safePattern = trimmed.replace(/[%(),*]/g, '').trim();
  if (!safePattern) return [];

  const params = new URLSearchParams({
    select: PRODUCT_SELECT,
    published: 'eq.true',
    or: `(name.ilike.*${safePattern}*,sku.ilike.*${safePattern}*,collection.ilike.*${safePattern}*)`,
    order: 'sku.asc',
  });

  const { rows } = await querySupabaseProducts(params, { from: 0, to: limit - 1 }, signal);
  return rows.map(mapDbProduct);
}

export async function fetchFeaturedCatalog(limit = 4, signal?: AbortSignal): Promise<Product[]> {
  const apiParams = new URLSearchParams({ featured: 'true', limit: String(limit) });
  const apiRes = await tryApiCatalog(apiParams, signal);
  if (apiRes && apiRes.items.length > 0) return apiRes.items;

  if (!isSupabaseCatalogEnabled()) {
    return PRODUCTS.filter((p) => p.published && p.featured).slice(0, limit);
  }

  const params = new URLSearchParams({
    select: PRODUCT_SELECT,
    published: 'eq.true',
    order: 'sku.asc',
  });

  const { rows } = await querySupabaseProducts(params, { from: 0, to: limit - 1 }, signal);
  return rows.map(mapDbProduct);
}

export function getCachedProductById(id: string): Product | undefined {
  return productCache.get(id) ?? PRODUCTS.find((p) => p.id === id && p.published);
}
