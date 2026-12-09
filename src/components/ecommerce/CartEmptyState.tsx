import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/Button';

interface CartEmptyStateProps {
  onExplore: () => void;
}

export function CartEmptyState({ onExplore }: CartEmptyStateProps) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]">
        <ShoppingBag className="h-7 w-7 text-[var(--color-metallic)]" strokeWidth={1.5} />
      </div>

      <h3 className="mt-6 font-display text-3xl leading-none tracking-tight text-[var(--color-text-primary)]">
        {t.cart.emptyTitle}
      </h3>

      <p className="mt-2.5 max-w-xs font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
        {t.cart.emptyQuote}
      </p>

      <Button onClick={onExplore} variant="primary" size="md" className="mt-7">
        <span>{t.cart.emptyExplore}</span>
        <ArrowRight
          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
          strokeWidth={2}
        />
      </Button>
    </div>
  );
}
