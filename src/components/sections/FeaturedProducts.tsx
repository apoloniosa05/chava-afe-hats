import { useEffect, useState } from 'react';
import { fetchCatalogPage } from '@/services/catalog';
import { useLanguage } from '@/context/LanguageContext';
import type { Product } from '@/types/product';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Button } from '@/components/ui/Button';
import { ProductFilters, type BrandFilter } from '@/components/ecommerce/ProductFilters';
import { ProductGrid } from '@/components/ecommerce/ProductGrid';

interface FeaturedProductsProps {
  activeFilter: BrandFilter;
  onFilterChange: (filter: BrandFilter) => void;
  onQuickView: (product: Product) => void;
}

const PAGE_SIZE = 12;

export function FeaturedProducts({
  activeFilter,
  onFilterChange,
  onQuickView,
}: FeaturedProductsProps) {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchCatalogPage({
      brand: activeFilter,
      limit: PAGE_SIZE,
      offset: 0,
      signal: controller.signal,
    })
      .then((res) => {
        setProducts(res.items);
        setTotal(res.total);
        setHasMore(res.hasMore);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(t.featured.loadError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [activeFilter, t.featured.loadError]);

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetchCatalogPage({
        brand: activeFilter,
        limit: PAGE_SIZE,
        offset: products.length,
      });
      setProducts((prev) => [...prev, ...res.items]);
      setTotal(res.total);
      setHasMore(res.hasMore);
    } catch {
      setError(t.featured.loadMoreError);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <section
      id="productos"
      aria-label={t.featured.sectionAria}
      className="relative bg-[var(--color-background)] py-16 sm:py-20 lg:py-28"
    >
      <Container>
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-[var(--color-border)] pb-8 lg:mb-14 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow={t.featured.eyebrow}
            title={t.featured.title}
            accentWord={t.featured.accentWord}
          />

          <ProductFilters activeFilter={activeFilter} onChange={onFilterChange} />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[4/5] animate-pulse rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] p-8 text-center">
            <p className="font-body text-sm text-[var(--color-text-secondary)]">{error}</p>
            <Button
              onClick={() => onFilterChange(activeFilter)}
              variant="secondary"
              size="md"
              className="mt-4"
            >
              {t.featured.retry}
            </Button>
          </div>
        ) : (
          <>
            <ProductGrid
              products={products}
              onQuickView={onQuickView}
              onResetFilters={() => onFilterChange('all')}
            />

            {hasMore && (
              <div className="mt-12 flex flex-col items-center gap-3">
                <p className="font-heading text-xs tracking-[0.16em] text-[var(--color-metallic)]">
                  {t.featured.showing(products.length, total)}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore ? t.featured.loading : t.featured.loadMore}
                </Button>
              </div>
            )}
          </>
        )}
      </Container>
    </section>
  );
}
