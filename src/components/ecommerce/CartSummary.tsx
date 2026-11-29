import { useState } from 'react';
import { Lock } from 'lucide-react';
import type { CartSubtotalSummary } from '@/lib/cartCalculations';
import { initiateCheckout } from '@/services/checkout';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui/Button';

interface CartSummaryProps {
  subtotal: CartSubtotalSummary;
  onContinueExploring: () => void;
}

export function CartSummary({ subtotal, onContinueExploring }: CartSummaryProps) {
  const { items } = useCart();
  const { showToast } = useToast();
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const handleCheckout = () => {
    const result = initiateCheckout(items);
    if (!result.available) {
      setCheckoutNotice(result.message);
      showToast({
        type: 'info',
        title: 'CHECKOUT EN PREPARACIÓN',
        description: result.message,
      });
    }
  };

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-background-secondary)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-heading text-xs font-medium tracking-[0.18em] text-[var(--color-metallic)]">
          SUBTOTAL
        </span>
        <span className="font-body text-sm font-semibold text-[var(--color-text-primary)]">
          {subtotal.formattedSubtotal}
        </span>
      </div>

      {subtotal.hasUnconfirmedPrices && (
        <p className="mt-1.5 font-body text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
          Importe pendiente de confirmación hasta definir precios oficiales.
        </p>
      )}

      {checkoutNotice && (
        <p
          role="status"
          className="mt-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-body text-[11px] leading-relaxed text-[var(--color-metallic)]"
        >
          {checkoutNotice}
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2.5">
        <Button type="button" variant="primary" size="md" onClick={handleCheckout} className="w-full">
          <Lock className="h-3.5 w-3.5" strokeWidth={1.85} />
          <span>FINALIZAR COMPRA</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={onContinueExploring}
          className="w-full"
        >
          CONTINUAR EXPLORANDO
        </Button>
      </div>
    </div>
  );
}
