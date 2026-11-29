import { useMemo } from 'react';
import { getPublishedProducts } from '@/data/products';
import type { Product } from '@/types/product';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ProductFilters, type BrandFilter } from '@/components/ecommerce/ProductFilters';
import { ProductGrid } from '@/components/ecommerce/ProductGrid';

interface FeaturedProductsProps {
  activeFilter: BrandFilter;
  onFilterChange: (filter: BrandFilter) => void;
  onQuickView: (product: Product) => void;
}

export function FeaturedProducts({
  activeFilter,
  onFilterChange,
  onQuickView,
}: FeaturedProductsProps) {
  const publishedProducts = useMemo(() => getPublishedProducts(), []);

  const filteredProducts = useMemo(() => {
    if (activeFilter === 'all') return publishedProducts;
    return publishedProducts.filter((product) => product.brand === activeFilter);
  }, [activeFilter, publishedProducts]);

  return (
    <section
      id="productos"
      aria-label="Piezas destacadas"
      className="relative bg-[var(--color-background)] py-16 sm:py-20 lg:py-28"
    >
      <Container>
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-[var(--color-border)] pb-8 lg:mb-14 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow="ENCUENTRA TU ESTILO"
            title="PIEZAS"
            accentWord="DESTACADAS."
          />

          <ProductFilters activeFilter={activeFilter} onChange={onFilterChange} />
        </div>

        <ProductGrid
          products={filteredProducts}
          onQuickView={onQuickView}
          onResetFilters={() => onFilterChange('all')}
        />
      </Container>
    </section>
  );
}
