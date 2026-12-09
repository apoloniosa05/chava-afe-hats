import { ArrowUpRight } from 'lucide-react';
import type { Product } from '@/types/product';
import { formatPrice } from '@/lib/formatCurrency';
import { useLanguage } from '@/context/LanguageContext';

interface SearchResultProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function SearchResult({ product, onSelect }: SearchResultProps) {
  const { language, t } = useLanguage();
  const thumb = product.images.find((img) => img.view === 'front') ?? product.images[0];

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="group flex w-full items-center gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] p-3 text-left transition-colors hover:border-[var(--color-primary)]/70 hover:bg-[var(--color-surface-elevated)] cursor-pointer"
      >
        <div className="h-16 w-14 shrink-0 overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]">
          {thumb && (
            <img
              src={thumb.src}
              alt={thumb.alt}
              width={1122}
              height={1402}
              className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-heading text-[10px] font-medium tracking-[0.18em] text-[var(--color-metallic)]">
            {product.collection}
          </p>
          <p className="mt-0.5 truncate font-display text-xl tracking-tight text-[var(--color-text-primary)] group-hover:text-[var(--color-primary)]">
            {product.name}
          </p>
          <p className="mt-0.5 font-body text-xs text-[var(--color-text-secondary)]">
            {formatPrice(product.salePrice ?? product.price, product.currency, language)}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 font-heading text-[11px] font-semibold tracking-[0.14em] text-[var(--color-metallic)] transition-colors group-hover:text-[var(--color-primary)]">
          <span>{t.search.viewBtn}</span>
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.85} />
        </span>
      </button>
    </li>
  );
}
