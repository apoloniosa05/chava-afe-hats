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
  | { type: 'UPDATE_QUANTITY'; productId: string; variantId?: string; quantity: number; maxStock: number | null }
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

    case 'CLEAR_CART':
      return { ...state, items: [] };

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
  totalItems: number;
  subtotal: CartSubtotalSummary;
  addItem: (product: Product, quantity?: number, variantId?: string) => AddToCartResult;
  removeItem: (productId: string, variantId?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantId?: string) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCartState(): CartState {
  const catalog = getPublishedProducts();
  const items = readSafeLocalStorage<CartItem[]>(SITE_CONFIG.commerce.cartStorageKey, [], (raw) =>
    sanitizeStoredCart(raw, catalog)
  );
  return { items, isOpen: false };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, undefined, loadInitialCartState);

  useEffect(() => {
    writeSafeLocalStorage(SITE_CONFIG.commerce.cartStorageKey, state.items);
  }, [state.items]);

  const addItem = useCallback(
    (product: Product, quantity = 1, variantId?: string): AddToCartResult => {
      if (!product.published || product.available === false) {
        return { ok: false, reason: 'Esta pieza no está disponible en este momento.' };
      }

      if (!Number.isInteger(quantity) || quantity < 1) {
        return { ok: false, reason: 'La cantidad debe ser un entero positivo.' };
      }

      if (typeof product.stock === 'number' && product.stock === 0) {
        return { ok: false, reason: 'Sin inventario disponible.' };
      }

      const matchedVariant = variantId
        ? product.variants.find((variant) => variant.id === variantId)
        : undefined;

      const primaryImage =
        product.images.find((img) => img.view === 'front') ?? product.images[0];

      const safeQty =
        typeof product.stock === 'number' ? Math.min(quantity, product.stock) : quantity;

      dispatch({
        type: 'ADD_ITEM',
        maxStock: product.stock,
        item: {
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
        },
      });

      return { ok: true };
    },
    []
  );

  const removeItem = useCallback((productId: string, variantId?: string) => {
    dispatch({ type: 'REMOVE_ITEM', productId, variantId });
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number, variantId?: string) => {
    const product = getPublishedProducts().find((p) => p.id === productId);
    dispatch({
      type: 'UPDATE_QUANTITY',
      productId,
      variantId,
      quantity,
      maxStock: product?.stock ?? null,
    });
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
    () => calculateCartSubtotal(state.items, SITE_CONFIG.currency),
    [state.items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items: state.items,
      isOpen: state.isOpen,
      totalItems,
      subtotal,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      openCart,
      closeCart,
    }),
    [
      state.items,
      state.isOpen,
      totalItems,
      subtotal,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      openCart,
      closeCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
