import { useState } from 'react';
import { motion } from 'motion/react';
import { Eye, RotateCw, ShoppingBag } from 'lucide-react';
import type { Product } from '@/types/product';
import { SITE_CONFIG } from '@/config/site';
import { formatPrice } from '@/lib/formatCurrency';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  index: number;
  onQuickView: (product: Product) => void;
}

export function ProductCard({ product, index, onQuickView }: ProductCardProps) {
  const [showAngleOnTouch, setShowAngleOnTouch] = useState(false);
  const { addItem, openCart } = useCart();
  const { showToast } = useToast();

  const frontImage = product.images.find((img) => img.view === 'front') ?? product.images[0];
  const angleImage = product.images.find((img) => img.view === 'angle');
  const hasAngle = Boolean(angleImage);

  const handleAddToBag = () => {
    const result = addItem(product, 1);
    if (!result.ok) {
      showToast({
        type: 'warning',
        title: 'NO DISPONIBLE',
        description: result.reason,
      });
      return;
    }

    if (SITE_CONFIG.commerce.autoOpenCartOnAdd) {
      openCart();
      return;
    }

    showToast({
      type: 'success',
      title: 'AGREGADO A TU BOLSA',
      description: `${product.name} (${product.collection})`,
      action: {
        label: 'VER BOLSA →',
        onClick: openCart,
      },
    });
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.45, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] transition-colors duration-300 hover:border-[var(--color-primary)]/60"
    >
      {/* Image Stage (4:5 native aspect ratio) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[var(--color-background)]">
        {frontImage && (
          <img
            src={frontImage.src}
            alt={frontImage.alt}
            width={1122}
            height={1402}
            loading="lazy"
            decoding="async"
            className={cn(
              'h-full w-full object-cover object-center transition-transform duration-500 ease-out',
              hasAngle && 'group-hover:scale-[1.03]'
            )}
          />
        )}

        {angleImage && (
          <img
            src={angleImage.src}
            alt={angleImage.alt}
            width={1122}
            height={1402}
            loading="lazy"
            decoding="async"
            className={cn(
              'pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-all duration-500 ease-out',
              showAngleOnTouch
                ? 'opacity-100 scale-[1.02]'
                : 'opacity-0 group-hover:scale-[1.03] group-hover:opacity-100'
            )}
          />
        )}

        {/* Top Bar: Brand Tag + Touch Angle Toggle */}
        <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
          <span className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]/85 px-2.5 py-1 font-heading text-[10px] font-medium tracking-[0.18em] text-[var(--color-metallic)] backdrop-blur-sm">
            {product.collection}
          </span>

          {hasAngle && (
            <button
              type="button"
              onClick={() => setShowAngleOnTouch((prev) => !prev)}
              aria-label={
                showAngleOnTouch
                  ? `Ver vista frontal de ${product.name}`
                  : `Ver vista en ángulo de ${product.name}`
              }
              aria-pressed={showAngleOnTouch}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]/85 text-[var(--color-text-primary)] backdrop-blur-sm transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
              title={showAngleOnTouch ? 'Vista frontal' : 'Vista en ángulo'}
            >
              <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Bottom Quick View Trigger */}
        <div className="absolute inset-x-3 bottom-3 z-10 flex justify-end lg:opacity-0 lg:translate-y-1.5 lg:transition-all lg:duration-200 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="inline-flex items-center gap-2 rounded-[2px] border border-[var(--color-metallic)]/40 bg-[var(--color-background)]/90 px-3.5 py-2 font-heading text-[11px] font-semibold tracking-[0.16em] text-[var(--color-text-primary)] backdrop-blur-sm transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>VISTA RÁPIDA</span>
          </button>
        </div>
      </div>

      {/* Product Info */}
      <div className="flex flex-1 flex-col justify-between border-t border-[var(--color-border)] p-5 sm:p-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[11px] font-medium tracking-[0.18em] text-[var(--color-text-secondary)]">
              {product.collection}
            </span>
            {product.isDemo && (
              <span className="font-body text-[11px] text-[var(--color-text-secondary)]/80">
                Referencia
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              <button
                type="button"
                onClick={() => onQuickView(product)}
                className="text-left transition-colors hover:text-[var(--color-primary)] cursor-pointer"
              >
                {product.name}
              </button>
            </h3>

            <span className="font-body text-xs font-medium text-[var(--color-metallic)] sm:text-sm">
              {formatPrice(product.price, product.currency)}
            </span>
          </div>
        </div>

        <div className="mt-5 border-t border-[var(--color-border)]/70 pt-4">
          <button
            type="button"
            onClick={handleAddToBag}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2.5 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-text-primary)] transition-all duration-200 hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.85} />
            <span>AGREGAR A LA BOLSA</span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}
