import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { fetchFeaturedCatalog } from '@/services/catalog';
import { useProductSearch } from '@/hooks/useProductSearch';
import { useLanguage } from '@/context/LanguageContext';
import { trapFocusOnKeyDown } from '@/lib/focusTrap';
import type { BrandId, Product } from '@/types/product';
import { SearchResult } from '@/components/ecommerce/SearchResult';
import { Button } from '@/components/ui/Button';

interface SearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onSelectBrandShortcut: (brand: BrandId) => void;
}

export function SearchDialog({
  isOpen,
  onClose,
  onSelectProduct,
  onSelectBrandShortcut,
}: SearchDialogProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const { results, hasQuery } = useProductSearch(query);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (!isOpen || featuredProducts.length > 0) return;
    const controller = new AbortController();
    fetchFeaturedCatalog(4, controller.signal)
      .then(setFeaturedProducts)
      .catch(() => {});
    return () => controller.abort();
  }, [isOpen, featuredProducts.length]);

  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const skipRestoreFocusRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;

    skipRestoreFocusRef.current = false;
    previousActiveRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      trapFocusOnKeyDown(event, panelRef.current);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (!skipRestoreFocusRef.current) {
        previousActiveRef.current?.focus();
      }
    };
  }, [isOpen, onClose]);

  const handleSelectResult = (product: Product) => {
    skipRestoreFocusRef.current = true;
    onClose();
    onSelectProduct(product);
  };

  const handleBrandShortcut = (brand: BrandId) => {
    onClose();
    onSelectBrandShortcut(brand);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-12 sm:p-6 sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label={t.search.dialogAria}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/85 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Search Panel */}
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[82svh] w-full max-w-2xl flex-col overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4 sm:px-6">
              <div>
                <span className="font-heading text-[10px] font-semibold tracking-[0.22em] text-[var(--color-primary)]">
                  {t.search.eyebrow}
                </span>
                <h2 className="mt-0.5 font-display text-2xl tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
                  {t.search.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.search.closeAria}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {/* Search Input */}
            <div className="border-b border-[var(--color-border)] bg-[var(--color-background-secondary)] px-5 py-4 sm:px-6">
              <label htmlFor="store-search-input" className="sr-only">
                {t.search.inputLabel}
              </label>
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--color-metallic)]"
                  strokeWidth={1.75}
                />
                <input
                  ref={inputRef}
                  id="store-search-input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.search.placeholder}
                  className="min-h-[46px] w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] py-2.5 pl-10 pr-10 font-body text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)]/70 transition-colors focus:border-[var(--color-primary)] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label={t.search.clearAria}
                    className="absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-[2px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>

            {/* Results Area */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {!hasQuery ? (
                <div className="space-y-6">
                  <div>
                    <p className="font-heading text-[11px] font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                      {t.search.quickAccess}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleBrandShortcut('chava')}
                        className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2 font-heading text-xs font-medium tracking-[0.14em] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
                      >
                        CHAVA HATS
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBrandShortcut('afe')}
                        className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2 font-heading text-xs font-medium tracking-[0.14em] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
                      >
                        AFE HATS
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="font-heading text-[11px] font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                      {t.search.featuredTitle}
                    </p>
                    <ul className="mt-3 space-y-2.5">
                      {featuredProducts.map((product) => (
                        <SearchResult
                          key={product.id}
                          product={product}
                          onSelect={handleSelectResult}
                        />
                      ))}
                    </ul>
                  </div>
                </div>
              ) : results.length > 0 ? (
                <div>
                  <p className="mb-3 font-heading text-[11px] font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                    {t.search.resultsCount(results.length)}
                  </p>
                  <ul className="space-y-2.5">
                    {results.map((product) => (
                      <SearchResult
                        key={product.id}
                        product={product}
                        onSelect={handleSelectResult}
                      />
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <h3 className="font-display text-2xl tracking-tight text-[var(--color-text-primary)]">
                    {t.search.noResultsTitle}
                  </h3>
                  <p className="mt-2 max-w-sm font-body text-sm text-[var(--color-text-secondary)]">
                    {t.search.noResultsDesc}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    className="mt-5"
                  >
                    {t.search.clearSearch}
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
