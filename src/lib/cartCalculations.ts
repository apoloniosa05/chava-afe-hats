import { formatPrice } from '@/lib/formatCurrency';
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

/**
 * Calcula el subtotal en centavos enteros para evitar errores de coma flotante.
 * Si algún producto no tiene precio confirmado, evita mostrar "$0.00" engañoso.
 */
export function calculateCartSubtotal(
  items: CartItem[],
  currency: 'MXN' | 'USD' = 'MXN'
): CartSubtotalSummary {
  if (items.length === 0) {
    return {
      hasUnconfirmedPrices: false,
      subtotalCents: 0,
      formattedSubtotal: formatPrice(0, currency),
    };
  }

  const hasUnconfirmedPrices = items.some((item) => item.price === null);
  if (hasUnconfirmedPrices) {
    return {
      hasUnconfirmedPrices: true,
      subtotalCents: null,
      formattedSubtotal: 'Pendiente de confirmación',
    };
  }

  const subtotalCents = items.reduce((total, item) => {
    const unitCents = Math.round((item.price ?? 0) * 100);
    return total + unitCents * item.quantity;
  }, 0);

  return {
    hasUnconfirmedPrices: false,
    subtotalCents,
    formattedSubtotal: formatPrice(subtotalCents / 100, currency),
  };
}

/**
 * Valida y sanea los artículos recuperados desde LocalStorage contra el catálogo activo.
 */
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

    let safeQty = rawQty;
    if (typeof product.stock === 'number' && product.stock >= 0) {
      if (product.stock === 0) continue;
      safeQty = Math.min(safeQty, product.stock);
    }

    const variantId = typeof record.variantId === 'string' ? record.variantId : undefined;
    const matchedVariant = variantId
      ? product.variants.find((variant) => variant.id === variantId)
      : undefined;

    if (variantId && !matchedVariant) continue;

    const key = getCartItemKey(product.id, matchedVariant?.id);
    const existing = sanitized.get(key);
    const primaryImage = product.images.find((img) => img.view === 'front') ?? product.images[0];

    if (existing) {
      const combined = existing.quantity + safeQty;
      existing.quantity =
        typeof product.stock === 'number' ? Math.min(combined, product.stock) : combined;
      continue;
    }

    sanitized.set(key, {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      collection: product.collection,
      image: primaryImage?.src ?? '',
      price: product.price,
      currency: product.currency,
      quantity: safeQty,
      variantId: matchedVariant?.id,
      variantLabel: matchedVariant?.name,
      isDemo: product.isDemo,
    });
  }

  return Array.from(sanitized.values());
}
