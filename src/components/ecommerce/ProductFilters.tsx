import type { BrandId } from '@/types/product';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';

export type BrandFilter = 'all' | BrandId;

interface ProductFiltersProps {
  activeFilter: BrandFilter;
  onChange: (filter: BrandFilter) => void;
}

export function ProductFilters({ activeFilter, onChange }: ProductFiltersProps) {
  const { t } = useLanguage();

  const filterOptions: Array<{ id: BrandFilter; label: string }> = [
    { id: 'all', label: t.featured.filterAll },
    { id: 'chava', label: t.featured.filterChava },
    { id: 'afe', label: t.featured.filterAfe },
    { id: 'collaboration', label: t.featured.filterCollab },
  ];

  return (
    <div
      role="group"
      aria-label={t.featured.filtersAria}
      className="flex flex-wrap items-center gap-2"
    >
      {filterOptions.map((option) => {
        const isActive = activeFilter === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.id)}
            className={cn(
              'rounded-[2px] border px-4 py-2 font-heading text-xs font-medium uppercase tracking-[0.14em] transition-all duration-200 cursor-pointer select-none sm:px-5 sm:py-2.5',
              isActive
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-text-primary)] shadow-[var(--glow-cobalt)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-metallic)] hover:border-[var(--color-metallic)]/50 hover:text-[var(--color-text-primary)]'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
