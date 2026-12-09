import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Tag, X } from 'lucide-react';
import type { CartSubtotalSummary } from '@/lib/cartCalculations';
import { formatCents } from '@/lib/formatCurrency';
import { validateCartQuote } from '@/services/checkout';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/Button';

interface CartSummaryProps {
  subtotal: CartSubtotalSummary;
  onContinueExploring: () => void;
}

export function CartSummary({ subtotal, onContinueExploring }: CartSummaryProps) {
  const { items, discountCode, setDiscountCode, closeCart } = useCart();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [promoInput, setPromoInput] = useState(discountCode);
  const [discountCents, setDiscountCents] = useState(0);
  const [promoNotice, setPromoNotice] = useState<string | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  const handleApplyPromo = async (e: FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;

    setIsValidatingPromo(true);
    setPromoNotice(null);
    try {
      const quote = await validateCartQuote({ items, discountCode: code });
      if (quote.discount.valid) {
        setDiscountCode(quote.discount.code);
        setDiscountCents(quote.discount.discountCents);
        setPromoNotice(
          quote.discount.freeShipping
            ? t.cart.promoFreeShip(quote.discount.code)
            : t.cart.promoApplied(quote.discount.code, formatCents(quote.discount.discountCents))
        );
      } else {
        setDiscountCode('');
        setDiscountCents(0);
        setPromoNotice(quote.discount.reason || t.cart.promoInvalid);
      }
    } catch (err) {
      setPromoNotice(err instanceof Error ? err.message : t.cart.promoError);
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setDiscountCode('');
    setPromoInput('');
    setDiscountCents(0);
    setPromoNotice(null);
  };

  const handleProceedToCheckout = () => {
    if (items.length === 0) {
      showToast({
        type: 'warning',
        title: t.cart.emptyBagToastTitle,
        description: t.cart.emptyBagToastDesc,
      });
      return;
    }
    closeCart();
    navigate('/checkout');
  };

  const estimatedTotalCents =
    subtotal.subtotalCents !== null ? Math.max(0, subtotal.subtotalCents - discountCents) : null;

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-background-secondary)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
      {/* Promo code form */}
      <form onSubmit={handleApplyPromo} className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Tag
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-secondary)]"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
            placeholder={t.cart.promoPlaceholder}
            aria-label={t.cart.promoAria}
            className="h-9 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] pl-8 pr-8 font-body text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)]/70 focus:border-[var(--color-primary)] focus:outline-none"
          />
          {discountCode && (
            <button
              type="button"
              onClick={handleRemovePromo}
              aria-label={t.cart.removePromoAria}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={isValidatingPromo || !promoInput.trim()}
          className="h-9 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 font-heading text-[11px] font-semibold tracking-[0.14em] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] disabled:opacity-40 cursor-pointer"
        >
          {isValidatingPromo ? '...' : t.cart.apply}
        </button>
      </form>

      {promoNotice && (
        <p className="mb-3 font-body text-[11px] text-[var(--color-metallic)]">{promoNotice}</p>
      )}

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-heading text-xs font-medium tracking-[0.18em] text-[var(--color-metallic)]">
            {t.cart.subtotal}
          </span>
          <span className="font-body text-sm font-semibold text-[var(--color-text-primary)]">
            {subtotal.formattedSubtotal}
          </span>
        </div>

        {discountCents > 0 && (
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-heading text-xs font-medium tracking-[0.14em] text-[var(--color-primary-hover)]">
              {t.cart.discount(discountCode)}
            </span>
            <span className="font-body text-xs font-semibold text-[var(--color-primary-hover)]">
              -{formatCents(discountCents)}
            </span>
          </div>
        )}

        <div className="flex items-baseline justify-between gap-3 text-[11px] text-[var(--color-text-secondary)]">
          <span>{t.cart.shippingTaxLabel}</span>
          <span>{t.cart.calculatedAtCheckout}</span>
        </div>

        {estimatedTotalCents !== null && (
          <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)]/70 pt-2">
            <span className="font-heading text-xs font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
              {t.cart.estimatedTotal}
            </span>
            <span className="font-body text-base font-semibold text-[var(--color-text-primary)]">
              {formatCents(estimatedTotalCents)}
            </span>
          </div>
        )}
      </div>

      {subtotal.hasUnconfirmedPrices && (
        <p className="mt-1.5 font-body text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
          {t.cart.unconfirmedNotice}
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2.5">
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={handleProceedToCheckout}
          className="w-full"
        >
          <Lock className="h-3.5 w-3.5" strokeWidth={1.85} />
          <span>{t.cart.checkoutBtn}</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={onContinueExploring}
          className="w-full"
        >
          {t.cart.continueBtn}
        </Button>
      </div>
    </div>
  );
}
