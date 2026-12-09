import { Minus, Plus } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';

interface QuantitySelectorProps {
  quantity: number;
  min?: number;
  max?: number | null;
  onChange: (nextQuantity: number) => void;
  size?: 'sm' | 'md';
  productName?: string;
}

export function QuantitySelector({
  quantity,
  min = 1,
  max = null,
  onChange,
  size = 'sm',
  productName = 'cap',
}: QuantitySelectorProps) {
  const { t } = useLanguage();
  const canDecrease = quantity > min;
  const canIncrease = max === null || quantity < max;

  const btnClass = cn(
    'inline-flex items-center justify-center text-[var(--color-text-primary)] transition-colors hover:bg-white/[0.06] hover:text-[var(--color-primary)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer',
    size === 'sm' ? 'h-8 w-8' : 'h-10 w-10'
  );

  return (
    <div
      className="inline-flex items-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]"
      role="group"
      aria-label={t.product.qtyAria(productName)}
    >
      <button
        type="button"
        onClick={() => canDecrease && onChange(quantity - 1)}
        disabled={!canDecrease}
        aria-label={t.product.decreaseQtyAria(productName)}
        className={btnClass}
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={1.85} />
      </button>

      <span
        aria-live="polite"
        className={cn(
          'min-w-[2rem] text-center font-body font-semibold text-[var(--color-text-primary)] select-none',
          size === 'sm' ? 'text-xs' : 'text-sm'
        )}
      >
        {quantity}
      </span>

      <button
        type="button"
        onClick={() => canIncrease && onChange(quantity + 1)}
        disabled={!canIncrease}
        aria-label={t.product.increaseQtyAria(productName)}
        className={btnClass}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={1.85} />
      </button>
    </div>
  );
}
