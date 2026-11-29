import type { Product } from '@/types/product';
import { ProductCard } from '@/components/ecommerce/ProductCard';
import { LogoLockup } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface ProductGridProps {
  products: Product[];
  onQuickView: (product: Product) => void;
  onResetFilters: () => void;
}

export function ProductGrid({ products, onQuickView, onResetFilters }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] px-6 py-16 text-center sm:py-20">
        <LogoLockup size="md" />
        <h3 className="mt-6 font-display text-2xl tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
          PRÓXIMAMENTE — COLECCIÓN COLABORACIÓN
        </h3>
        <p className="mt-2.5 max-w-md font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
          Actualmente no hay piezas conjuntas publicadas en esta categoría. Explora las piezas
          disponibles de CHAVA HATS y AFE HATS.
        </p>
        <Button onClick={onResetFilters} variant="secondary" size="md" className="mt-6">
          VER TODAS LAS PIEZAS
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid gap-6 sm:gap-8',
        products.length <= 2
          ? 'mx-auto max-w-5xl grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
      )}
    >
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          index={index}
          onQuickView={onQuickView}
        />
      ))}
    </div>
  );
}
