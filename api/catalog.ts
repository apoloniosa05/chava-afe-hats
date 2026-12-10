import { getServerEnv, getShippoMode, getStripeMode, isShippoConfigured, isSupabaseAdminConfigured } from '../server/lib/env.js';
import { errorResponse, jsonResponse } from '../server/lib/http.js';
import { hasValidShippoOrigin, normalizeShippoConfig } from '../server/lib/shippo.js';
import { getSupabaseAdmin } from '../server/lib/supabase.js';

interface CatalogVariantRow {
  id: string;
  sku: string;
  name: string;
  color_name: string;
  size_label?: string | null;
  image_url: string;
  stock: number;
  in_stock: boolean;
  is_primary: boolean;
  sort_order: number;
  price_override_cents?: number | null;
}

interface CatalogImageRow {
  src: string;
  alt: string;
  view: 'front' | 'angle';
  sort_order: number;
}

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const include = url.searchParams.get('include');

    if (!isSupabaseAdminConfigured()) {
      return jsonResponse({
        configured: false,
        items: [],
        total: 0,
        hasMore: false,
        settings: null,
      });
    }

    const supabase = getSupabaseAdmin();
    await supabase.rpc('release_expired_reservations');

    if (include === 'settings') {
      const env = getServerEnv();
      const { data: settingsRow, error: setErr } = await supabase
        .from('store_settings')
        .select('*')
        .eq('id', 'default')
        .single();

      if (setErr || !settingsRow) {
        console.error('[api/catalog] Failed to load settings:', setErr);
        return errorResponse('Unable to load store settings', 500);
      }

      const rawSettings = settingsRow as Record<string, unknown>;
      const shippingMode = rawSettings.shipping_mode === 'shippo' ? 'shippo' : 'manual';
      const shippoConfig = normalizeShippoConfig(rawSettings.shippo_config);
      const shippoReady =
        shippingMode === 'shippo' && isShippoConfigured(env) && hasValidShippoOrigin(shippoConfig);

      const { count: shippingRulesCount } = await supabase
        .from('shipping_rules')
        .select('id', { count: 'exact', head: true })
        .eq('active', true);

      return jsonResponse({
        configured: true,
        stripeConfigured: getStripeMode(env) !== 'unconfigured',
        stripeMode: getStripeMode(env),
        shippoMode: getShippoMode(env),
        shippingMode,
        shippingConfigured: (shippingRulesCount ?? 0) > 0 || shippoReady,
        settings: {
          store_name: rawSettings.store_name,
          logo_url: rawSettings.logo_url,
          contact_email: rawSettings.contact_email,
          support_phone: rawSettings.support_phone,
          business_address: rawSettings.business_address,
          currency: rawSettings.currency,
          commerce_live_enabled: rawSettings.commerce_live_enabled,
          enabled_zones: rawSettings.enabled_zones,
          stripe_tax_enabled: rawSettings.stripe_tax_enabled,
          policies: rawSettings.policies,
          shipping_mode: shippingMode,
        },
      });
    }

    const brand = url.searchParams.get('brand') ?? 'all';
    const category = url.searchParams.get('category');
    const featured = url.searchParams.get('featured');
    const slug = url.searchParams.get('slug');
    const id = url.searchParams.get('id');
    const q = (url.searchParams.get('q') ?? '').trim().replace(/[%(),*]/g, '');
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 24) || 24, 1), 100);
    const offset = Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0);

    let query = supabase
      .from('products')
      .select(
        'id, slug, sku, name, brand, collection, model, category, description, price_cents, sale_price_cents, currency, tax_code, taxable, low_stock_threshold, status, stock, available, published, featured, product_variants(id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order, price_override_cents), product_images(src, alt, view, sort_order)',
        { count: 'exact' }
      )
      .eq('published', true)
      .in('status', ['active', 'out_of_stock'])
      .order('featured', { ascending: false })
      .order('sku', { ascending: true });

    if (brand !== 'all' && ['chava', 'afe', 'collaboration'].includes(brand)) {
      query = query.eq('brand', brand);
    }
    if (category) {
      query = query.eq('category', category);
    }
    if (featured === 'true') {
      query = query.eq('featured', true);
    }
    if (slug) {
      query = query.eq('slug', slug);
    }
    if (id) {
      query = query.eq('id', id);
    }
    if (q) {
      query = query.or(
        `name.ilike.%${q}%,sku.ilike.%${q}%,collection.ilike.%${q}%,model.ilike.%${q}%`
      );
    }

    query = query.range(offset, offset + limit - 1);

    const { data: rows, count, error } = await query;
    if (error) {
      console.error('[api/catalog] Query failed:', error);
      return errorResponse('Failed to load catalog', 500);
    }

    const productIds = (rows ?? []).map((r) => String(r.id));
    const invMap = new Map<string, { available: number; threshold: number }>();

    if (productIds.length > 0) {
      const { data: invRows } = await supabase
        .from('inventory')
        .select('product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold')
        .in('product_id', productIds);

      for (const inv of invRows ?? []) {
        const key = `${inv.product_id}::${inv.variant_id ?? 'none'}`;
        invMap.set(key, {
          available: Math.max(Number(inv.quantity_on_hand) - Number(inv.quantity_reserved), 0),
          threshold: Number(inv.low_stock_threshold ?? 3),
        });
      }
    }

    const items = (rows ?? []).map((row) => {
      const variants = [...((row.product_variants as CatalogVariantRow[] | undefined) ?? [])]
        .sort((a, b) => {
          if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
          return a.sort_order - b.sort_order;
        })
        .map((v) => {
          const inv = invMap.get(`${row.id}::${v.id}`);
          const availableStock = inv ? inv.available : Math.max(Number(v.stock ?? 0), 0);
          return {
            id: v.id,
            sku: v.sku,
            name: v.name,
            colorName: v.color_name,
            sizeLabel: v.size_label ?? 'One Size',
            imageUrl: v.image_url,
            stock: availableStock,
            inStock: availableStock > 0 && row.status !== 'out_of_stock',
            isPrimary: v.is_primary,
            priceOverride:
              typeof v.price_override_cents === 'number' ? v.price_override_cents / 100 : null,
          };
        });

      const images = [...((row.product_images as CatalogImageRow[] | undefined) ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((img) => ({
          src: img.src,
          alt: img.alt,
          view: img.view === 'angle' ? ('angle' as const) : ('front' as const),
        }));

      const totalAvailable =
        variants.length > 0
          ? variants.reduce((sum, v) => sum + (v.stock ?? 0), 0)
          : invMap.get(`${row.id}::none`)?.available ?? Math.max(Number(row.stock ?? 0), 0);

      const priceCents = Number(row.price_cents ?? 0);
      const salePriceCents =
        typeof row.sale_price_cents === 'number' && row.sale_price_cents > 0
          ? row.sale_price_cents
          : null;

      return {
        id: row.id,
        sku: row.sku,
        slug: row.slug,
        name: row.name,
        brand: row.brand,
        collection: row.collection,
        model: row.model ?? null,
        category: row.category ?? 'Caps',
        description: row.description,
        price: priceCents > 0 ? priceCents / 100 : null,
        salePrice: salePriceCents !== null ? salePriceCents / 100 : null,
        currency: 'USD' as const,
        images,
        variants,
        stock: totalAvailable,
        available: totalAvailable > 0 && row.status === 'active',
        status: row.status,
        lowStockThreshold: Number(row.low_stock_threshold ?? 3),
        taxCode: String(row.tax_code ?? 'txcd_99999999'),
        taxable: row.taxable !== false,
        published: Boolean(row.published),
        featured: Boolean(row.featured),
        isDemo: false,
      };
    });

    const total = count ?? items.length;
    return jsonResponse({
      configured: true,
      items,
      total,
      hasMore: offset + items.length < total,
    });
  } catch (err) {
    console.error('[api/catalog] Unexpected error:', err);
    return errorResponse('Unexpected catalog error', 500);
  }
}
