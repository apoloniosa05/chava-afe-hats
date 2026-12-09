import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Trash2, X } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { getCachedProductById } from '@/services/catalog';
import { getCartItemKey } from '@/lib/cartCalculations';
import { trapFocusOnKeyDown } from '@/lib/focusTrap';
import { CartEmptyState } from '@/components/ecommerce/CartEmptyState';
import { CartItem } from '@/components/ecommerce/CartItem';
import { CartSummary } from '@/components/ecommerce/CartSummary';

interface CartDrawerProps {
  onExploreProducts: () => void;
}

export function CartDrawer({ onExploreProducts }: CartDrawerProps) {
  const { items, isOpen, totalItems, subtotal, closeCart, updateQuantity, removeItem, clearCart } =
    useCart();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousActiveRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeCart();
        return;
      }
      trapFocusOnKeyDown(event, drawerRef.current);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousActiveRef.current?.focus();
    };
  }, [isOpen, closeCart]);

  const handleEmptyExplore = () => {
    closeCart();
    onExploreProducts();
  };

  const handleClear = () => {
    clearCart();
    showToast({
      type: 'info',
      title: t.cart.clearedTitle,
      description: t.cart.clearedDesc,
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t.cart.dialogAria}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={closeCart}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Slide-over Panel */}
          <motion.aside
            ref={drawerRef}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-full max-w-[460px] flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex items-baseline gap-3">
                <h2 className="font-display text-2xl tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
                  {t.cart.title}
                </h2>
                <span className="font-heading text-xs font-medium tracking-[0.16em] text-[var(--color-metallic)]">
                  {t.cart.itemCount(totalItems)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label={t.cart.clearAria}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-2.5 font-heading text-[11px] font-medium tracking-[0.14em] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span className="hidden sm:inline">{t.cart.clear}</span>
                  </button>
                )}

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeCart}
                  aria-label={t.cart.closeAria}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Body */}
            {items.length === 0 ? (
              <CartEmptyState onExplore={handleEmptyExplore} />
            ) : (
              <>
                <div className="flex-1 overflow-y-auto px-5 py-3 sm:px-6">
                  <ul aria-label={t.cart.itemsAria}>
                    <AnimatePresence initial={false}>
                      {items.map((item) => {
                        const catalogProduct = getCachedProductById(item.productId);
                        const variant = item.variantId
                          ? catalogProduct?.variants.find((v) => v.id === item.variantId)
                          : undefined;
                        const maxStock = variant?.stock ?? catalogProduct?.stock ?? null;

                        return (
                          <CartItem
                            key={getCartItemKey(item.productId, item.variantId)}
                            item={item}
                            maxStock={maxStock}
                            onUpdateQuantity={(qty) => {
                              updateQuantity(item.productId, qty, item.variantId);
                              showToast({
                                type: 'info',
                                title: t.cart.qtyUpdatedTitle,
                                description: t.cart.qtyUpdatedDesc(item.name, qty),
                                durationMs: 2400,
                              });
                            }}
                            onRemove={() => {
                              removeItem(item.productId, item.variantId);
                              showToast({
                                type: 'info',
                                title: t.cart.removedTitle,
                                description: t.cart.removedDesc(item.name),
                              });
                            }}
                          />
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                </div>

                <CartSummary subtotal={subtotal} onContinueExploring={closeCart} />
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
