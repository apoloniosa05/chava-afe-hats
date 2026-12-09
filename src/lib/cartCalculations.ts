import { formatPrice } from '@/lib/formatCurrency';
import type { Language } from '@/i18n/translations';
import type { CartItem } from '@/types/cart';
import type { Product } from '@/types/product';

export function getCartItemKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId;
}

export function calculateTotalItems(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export interface CartSubtotalSummary {
  hasUnconfirmedPrices: boolean;
  subtotalCents: number | null;
  formattedSubtotal: string;
}

export function getEffectiveUnitPrice(item: {
  price: number | null;
  salePrice?: number | null;
}): number | null {
  if (item.price === null) return null;
  if (
    typeof item.salePrice === 'number' &&
    item.salePrice > 0 &&
    item.salePrice < item.price
  ) {
    return item.salePrice;
  }
  return item.price;
}

export function calculateCartSubtotal(
  items: CartItem[],
  currency: 'MXN' | 'USD' = 'USD',
  language: Language = 'en'
): CartSubtotalSummary {
  if (items.length === 0) {
    return {
      hasUnconfirmedPrices: false,
      subtotalCents: 0,
      formattedSubtotal: formatPrice(0, currency, language),
    };
  }

  const hasUnconfirmedPrices = items.some((item) => getEffectiveUnitPrice(item) === null);
  if (hasUnconfirmedPrices) {
    return {
      hasUnconfirmedPrices: true,
      subtotalCents: null,
      formattedSubtotal: language === 'es' ? 'Pendiente de confirmación' : 'Pending confirmation',
    };
  }

  const subtotalCents = items.reduce((total, item) => {
    const unit = getEffectiveUnitPrice(item) ?? 0;
    const unitCents = Math.round(unit * 100);
    return total + unitCents * item.quantity;
  }, 0);

  return {
    hasUnconfirmedPrices: false,
    subtotalCents,
    formattedSubtotal: formatPrice(subtotalCents / 100, currency, language),
  };
}

export function sanitizeStoredCart(raw: unknown, catalog: Product[]): CartItem[] {
  if (!Array.isArray(raw)) return [];

  const catalogMap = new Map(
    catalog.filter((p) => p.published).map((product) => [product.id, product])
  );
  const sanitized = new Map<string, CartItem>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;

    if (typeof record.productId !== 'string') continue;
    const product = catalogMap.get(record.productId);
    if (!product) continue;
    if (product.available === false) continue;

    const rawQty = record.quantity;
    if (typeof rawQty !== 'number' || !Number.isInteger(rawQty) || rawQty < 1) continue;

    const variantId = typeof record.variantId === 'string' ? record.variantId : undefined;
    const matchedVariant = variantId
      ? product.variants.find((variant) => variant.id === variantId)
      : undefined;

    if (variantId && !matchedVariant) continue;

    const effectiveStock = matchedVariant?.stock ?? product.stock;
    let safeQty = rawQty;
    if (typeof effectiveStock === 'number' && effectiveStock >= 0) {
      if (effectiveStock === 0) continue;
      safeQty = Math.min(safeQty, effectiveStock);
    }

    const key = getCartItemKey(product.id, matchedVariant?.id);
    const existing = sanitized.get(key);
    const primaryImage = product.images.find((img) => img.view === 'front') ?? product.images[0];

    if (existing) {
      const combined = existing.quantity + safeQty;
      existing.quantity =
        typeof effectiveStock === 'number' ? Math.min(combined, effectiveStock) : combined;
      continue;
    }

    sanitized.set(key, {
      productId: product.id,
      sku: matchedVariant?.sku ?? product.sku,
      name: product.name,
      brand: product.brand,
      collection: product.collection,
      image: matchedVariant?.imageUrl ?? primaryImage?.src ?? '',
      price: matchedVariant?.priceOverride ?? product.price,
      salePrice: product.salePrice ?? null,
      currency: product.currency,
      quantity: safeQty,
      variantId: matchedVariant?.id,
      variantLabel: matchedVariant?.colorName ?? matchedVariant?.name,
      isDemo: product.isDemo,
    });
  }

  return Array.from(sanitized.values());
}
