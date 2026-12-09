import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';
import { SITE_CONFIG } from '@/config/site';
import { getPublishedProducts } from '@/data/products';
import { getCachedProductById, isSupabaseCatalogEnabled } from '@/services/catalog';
import { useLanguage } from '@/context/LanguageContext';
import {
  calculateCartSubtotal,
  calculateTotalItems,
  getCartItemKey,
  sanitizeStoredCart,
  type CartSubtotalSummary,
} from '@/lib/cartCalculations';
import { readSafeLocalStorage, writeSafeLocalStorage } from '@/hooks/useLocalStorage';
import type { CartItem, CartState } from '@/types/cart';
import type { Product } from '@/types/product';

type CartAction =
  | { type: 'ADD_ITEM'; item: CartItem; maxStock: number | null }
  | { type: 'REMOVE_ITEM'; productId: string; variantId?: string }
  | {
      type: 'UPDATE_QUANTITY';
      productId: string;
      variantId?: string;
      quantity: number;
      maxStock: number | null;
    }
  | { type: 'SET_DISCOUNT_CODE'; code: string }
  | { type: 'CLEAR_CART' }
  | { type: 'OPEN_CART' }
  | { type: 'CLOSE_CART' };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const targetKey = getCartItemKey(action.item.productId, action.item.variantId);
      const existingIdx = state.items.findIndex(
        (item) => getCartItemKey(item.productId, item.variantId) === targetKey
      );

      if (existingIdx >= 0) {
        const nextItems = [...state.items];
        const current = nextItems[existingIdx];
        const nextQty = current.quantity + action.item.quantity;
        const clampedQty =
          typeof action.maxStock === 'number' ? Math.min(nextQty, action.maxStock) : nextQty;
        nextItems[existingIdx] = { ...current, quantity: clampedQty };
        return { ...state, items: nextItems };
      }

      return { ...state, items: [...state.items, action.item] };
    }

    case 'REMOVE_ITEM': {
      const targetKey = getCartItemKey(action.productId, action.variantId);
      return {
        ...state,
        items: state.items.filter(
          (item) => getCartItemKey(item.productId, item.variantId) !== targetKey
        ),
      };
    }

    case 'UPDATE_QUANTITY': {
      if (!Number.isInteger(action.quantity) || action.quantity < 1) {
        return state;
      }

      const targetKey = getCartItemKey(action.productId, action.variantId);
      const clampedQty =
        typeof action.maxStock === 'number'
          ? Math.min(action.quantity, action.maxStock)
          : action.quantity;

      return {
        ...state,
        items: state.items.map((item) =>
          getCartItemKey(item.productId, item.variantId) === targetKey
            ? { ...item, quantity: clampedQty }
            : item
        ),
      };
    }

    case 'SET_DISCOUNT_CODE':
      return { ...state, discountCode: action.code.trim().toUpperCase() };

    case 'CLEAR_CART':
      return { ...state, items: [], discountCode: '' };

    case 'OPEN_CART':
      return { ...state, isOpen: true };

    case 'CLOSE_CART':
      return { ...state, isOpen: false };

    default:
      return state;
  }
}

export interface AddToCartResult {
  ok: boolean;
  reason?: string;
}

export interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  discountCode: string;
  totalItems: number;
  subtotal: CartSubtotalSummary;
  addItem: (product: Product, quantity?: number, variantId?: string) => AddToCartResult;
  removeItem: (productId: string, variantId?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantId?: string) => void;
  setDiscountCode: (code: string) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCartState(): CartState {
  const discountCode = readSafeLocalStorage<string>(
    SITE_CONFIG.commerce.discountStorageKey,
    '',
    (raw) => (typeof raw === 'string' ? raw.trim().toUpperCase() : '')
  );

  if (isSupabaseCatalogEnabled()) {
    const items = readSafeLocalStorage<CartItem[]>(SITE_CONFIG.commerce.cartStorageKey, [], (raw) =>
      Array.isArray(raw)
        ? (raw as CartItem[]).filter(
            (i) =>
              i &&
              typeof i.productId === 'string' &&
              typeof i.sku === 'string' &&
              typeof i.name === 'string' &&
              typeof i.brand === 'string' &&
              Number.isInteger(i.quantity) &&
              i.quantity > 0
          )
        : []
    );
    return { items, isOpen: false, discountCode };
  }

  const catalog = getPublishedProducts();
  const items = readSafeLocalStorage<CartItem[]>(SITE_CONFIG.commerce.cartStorageKey, [], (raw) =>
    sanitizeStoredCart(raw, catalog)
  );
  return { items, isOpen: false, discountCode };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, undefined, loadInitialCartState);
  const { language, t } = useLanguage();

  useEffect(() => {
    writeSafeLocalStorage(SITE_CONFIG.commerce.cartStorageKey, state.items);
  }, [state.items]);

  useEffect(() => {
    writeSafeLocalStorage(SITE_CONFIG.commerce.discountStorageKey, state.discountCode);
  }, [state.discountCode]);

  const addItem = useCallback(
    (product: Product, quantity = 1, variantId?: string): AddToCartResult => {
      if (!product.published || product.available === false || product.status === 'out_of_stock') {
        return { ok: false, reason: t.cart.unavailableItem };
      }

      if (!Number.isInteger(quantity) || quantity < 1) {
        return { ok: false, reason: t.cart.invalidQty };
      }

      if (typeof product.stock === 'number' && product.stock === 0) {
        return { ok: false, reason: t.cart.outOfStock };
      }

      const matchedVariant = variantId
        ? product.variants.find((variant) => variant.id === variantId)
        : product.variants.find((v) => v.isPrimary && (v.stock ?? 1) > 0) ??
          product.variants.find((v) => (v.stock ?? 1) > 0) ??
          product.variants[0];

      const effectiveStock = matchedVariant?.stock ?? product.stock ?? null;
      if (typeof effectiveStock === 'number' && effectiveStock === 0) {
        return { ok: false, reason: t.cart.variantOutOfStock };
      }

      const currentInCart =
        state.items.find(
          (i) => getCartItemKey(i.productId, i.variantId) === getCartItemKey(product.id, matchedVariant?.id)
        )?.quantity ?? 0;

      if (typeof effectiveStock === 'number' && currentInCart >= effectiveStock) {
        return { ok: false, reason: t.cart.maxStockInBag(effectiveStock) };
      }

      const primaryImage =
        product.images.find((img) => img.view === 'front') ?? product.images[0];

      const safeQty =
        typeof effectiveStock === 'number'
          ? Math.min(quantity, effectiveStock - currentInCart)
          : quantity;

      dispatch({
        type: 'ADD_ITEM',
        maxStock: effectiveStock,
        item: {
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
        },
      });

      return { ok: true };
    },
    [state.items, t.cart]
  );

  const removeItem = useCallback((productId: string, variantId?: string) => {
    dispatch({ type: 'REMOVE_ITEM', productId, variantId });
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number, variantId?: string) => {
    const product = getCachedProductById(productId);
    const variant = variantId
      ? product?.variants.find((v) => v.id === variantId)
      : undefined;
    dispatch({
      type: 'UPDATE_QUANTITY',
      productId,
      variantId,
      quantity,
      maxStock: variant?.stock ?? product?.stock ?? null,
    });
  }, []);

  const setDiscountCode = useCallback((code: string) => {
    dispatch({ type: 'SET_DISCOUNT_CODE', code });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
  }, []);

  const openCart = useCallback(() => {
    dispatch({ type: 'OPEN_CART' });
  }, []);

  const closeCart = useCallback(() => {
    dispatch({ type: 'CLOSE_CART' });
  }, []);

  const totalItems = useMemo(() => calculateTotalItems(state.items), [state.items]);
  const subtotal = useMemo(
    () => calculateCartSubtotal(state.items, state.items[0]?.currency ?? SITE_CONFIG.currency, language),
    [state.items, language]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items: state.items,
      isOpen: state.isOpen,
      discountCode: state.discountCode,
      totalItems,
      subtotal,
      addItem,
      removeItem,
      updateQuantity,
      setDiscountCode,
      clearCart,
      openCart,
      closeCart,
    }),
    [
      state.items,
      state.isOpen,
      state.discountCode,
      totalItems,
      subtotal,
      addItem,
      removeItem,
      updateQuantity,
      setDiscountCode,
      clearCart,
      openCart,
      closeCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
