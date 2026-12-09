import { motion } from 'motion/react';
import { Trash2 } from 'lucide-react';
import type { CartItem as CartItemType } from '@/types/cart';
import { getEffectiveUnitPrice } from '@/lib/cartCalculations';
import { formatPrice } from '@/lib/formatCurrency';
import { useLanguage } from '@/context/LanguageContext';
import { QuantitySelector } from '@/components/ecommerce/QuantitySelector';

interface CartItemProps {
  item: CartItemType;
  maxStock?: number | null;
  onUpdateQuantity: (quantity: number) => void;
  onRemove: () => void;
}

export function CartItem({ item, maxStock = null, onUpdateQuantity, onRemove }: CartItemProps) {
  const { language, t } = useLanguage();
  const unitPrice = getEffectiveUnitPrice(item);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="flex gap-4 border-b border-[var(--color-border)] py-5 first:pt-2 last:border-b-0"
    >
      {/* Product Image */}
      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]">
        <img
          src={item.image}
          alt={item.name}
          width={1122}
          height={1402}
          className="h-full w-full object-cover object-center"
        />
      </div>

      {/* Details */}
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-heading text-[10px] font-medium tracking-[0.18em] text-[var(--color-text-secondary)]">
              {item.collection}
            </p>
            <h4 className="mt-0.5 truncate font-display text-xl tracking-tight text-[var(--color-text-primary)]">
              {item.name}
            </h4>
            {item.variantLabel && (
              <p className="mt-0.5 font-body text-xs text-[var(--color-text-secondary)]">
                {item.variantLabel}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onRemove}
            aria-label={t.cart.removeItemAria(item.name)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] text-[var(--color-text-secondary)] transition-colors hover:bg-white/[0.06] hover:text-[var(--color-primary)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <QuantitySelector
            quantity={item.quantity}
            max={maxStock}
            onChange={onUpdateQuantity}
            size="sm"
            productName={item.name}
          />

          <span className="font-body text-xs font-medium text-[var(--color-metallic)]">
            {formatPrice(unitPrice, item.currency, language)}
          </span>
        </div>
      </div>
    </motion.li>
  );
}
