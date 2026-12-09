import { useEffect, useState } from 'react';
import { ArrowRight, Check, ShoppingBag } from 'lucide-react';
import type { Product } from '@/types/product';
import { formatPrice } from '@/lib/formatCurrency';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { QuantitySelector } from '@/components/ecommerce/QuantitySelector';
import { cn } from '@/lib/utils';

interface ProductQuickViewProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductQuickView({ product, onClose }: ProductQuickViewProps) {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const { addItem, openCart } = useCart();
  const { showToast } = useToast();
  const { language, t } = useLanguage();

  useEffect(() => {
    const defaultVariant =
      product?.variants.find((v) => v.isPrimary && (v.stock ?? 1) > 0) ??
      product?.variants.find((v) => (v.stock ?? 1) > 0) ??
      product?.variants.find((v) => v.isPrimary) ??
      product?.variants[0];
    setSelectedVariantId(defaultVariant?.id);
    const defaultImgIdx = defaultVariant?.imageUrl
      ? Math.max(
          0,
          product?.images.findIndex((img) => img.src === defaultVariant.imageUrl) ?? 0
        )
      : 0;
    setSelectedImageIdx(defaultImgIdx);
    setQuantity(1);
    setJustAdded(false);
  }, [product?.id, product?.variants, product?.images]);

  const selectedVariant = product?.variants.find((v) => v.id === selectedVariantId);
  const activeStock = selectedVariant?.stock ?? product?.stock ?? null;
  const isOutOfStock =
    product?.status === 'out_of_stock' ||
    product?.available === false ||
    (typeof activeStock === 'number' && activeStock <= 0);
  const threshold = product?.lowStockThreshold ?? 3;
  const isLowStock =
    !isOutOfStock && typeof activeStock === 'number' && activeStock > 0 && activeStock <= threshold;

  const basePrice = selectedVariant?.priceOverride ?? product?.price ?? null;
  const hasSale =
    typeof product?.salePrice === 'number' &&
    typeof basePrice === 'number' &&
    product.salePrice > 0 &&
    product.salePrice < basePrice;

  const activeImage = product
    ? product.images[selectedImageIdx] ??
      (selectedVariant?.imageUrl
        ? {
            src: selectedVariant.imageUrl,
            alt: `${product.name} - ${selectedVariant.colorName}`,
            view: 'front' as const,
          }
        : undefined) ??
      product.images[0]
    : null;

  const handleAddToCart = () => {
    if (!product || isOutOfStock) return;

    const result = addItem(product, quantity, selectedVariant?.id);
    if (!result.ok) {
      showToast({
        type: 'warning',
        title: t.product.unavailableTitle,
        description: result.reason,
      });
      return;
    }

    setJustAdded(true);
    showToast({
      type: 'success',
      title: t.product.addedTitle,
      description: `${quantity} × ${product.name} (${product.collection})`,
      action: {
        label: t.product.viewBagToast,
        onClick: () => {
          onClose();
          openCart();
        },
      },
    });
  };

  const handleGoToBag = () => {
    onClose();
    window.setTimeout(() => {
      openCart();
    }, 80);
  };

  return (
    <Modal
      isOpen={Boolean(product)}
      onClose={onClose}
      ariaLabel={product ? `${t.product.quickView}: ${product.name}` : t.product.quickView}
    >
      {product && (
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left: Photo Gallery */}
          <div className="border-b border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:p-6 md:col-span-7 md:border-b-0 md:border-r">
            <div className="aspect-square w-full overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-black">
              {activeImage && (
                <img
                  key={activeImage.src}
                  src={activeImage.src}
                  alt={activeImage.alt}
                  width={1200}
                  height={1200}
                  className="h-full w-full object-contain object-center"
                />
              )}
            </div>

            {product.images.length > 1 && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {product.images.map((img, idx) => {
                  const isSelected = idx === selectedImageIdx;
                  return (
                    <button
                      key={`${img.src}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedImageIdx(idx);
                        const matchingVariant = product.variants.find(
                          (v) => v.imageUrl === img.src
                        );
                        if (matchingVariant) {
                          setSelectedVariantId(matchingVariant.id);
                          setJustAdded(false);
                        }
                      }}
                      aria-label={img.alt}
                      aria-pressed={isSelected}
                      className={cn(
                        'relative aspect-square w-16 overflow-hidden rounded-[2px] border bg-black transition-all cursor-pointer sm:w-20',
                        isSelected
                          ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                          : 'border-[var(--color-border)] opacity-65 hover:opacity-100'
                      )}
                    >
                      <img
                        src={img.src}
                        alt={img.alt}
                        width={1200}
                        height={1200}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Product Details */}
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-5">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="h-[2px] w-5 bg-[var(--color-primary)]" aria-hidden="true" />
                <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-metallic)]">
                  {product.collection}
                </span>
              </div>

              <h2 className="mt-3 font-display text-4xl leading-none tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
                {product.name}
              </h2>

              <div className="mt-4 flex items-baseline gap-3">
                {hasSale ? (
                  <>
                    <p className="font-heading text-lg font-semibold tracking-[0.06em] text-[var(--color-primary-hover)]">
                      {formatPrice(product.salePrice ?? null, product.currency, language)}
                    </p>
                    <p className="font-body text-sm text-[var(--color-text-secondary)] line-through">
                      {formatPrice(basePrice, product.currency, language)}
                    </p>
                  </>
                ) : (
                  <p className="font-heading text-lg font-medium tracking-[0.06em] text-[var(--color-text-primary)]">
                    {formatPrice(basePrice, product.currency, language)}
                  </p>
                )}
              </div>

              <div className="my-5 h-px w-full bg-[var(--color-border)]" />

              {product.description && (
                <p className="font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {product.description}
                </p>
              )}

              {product.variants.length > 0 && (
                <div className="mt-5">
                  <p className="font-heading text-xs font-medium tracking-[0.16em] text-[var(--color-metallic)]">
                    {t.product.colorLabel}:{' '}
                    <span className="text-[var(--color-text-primary)]">
                      {selectedVariant?.colorName}
                    </span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {product.variants.map((variant) => {
                      const isSelected = variant.id === selectedVariant?.id;
                      const variantSoldOut =
                        typeof variant.stock === 'number' && variant.stock <= 0;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariantId(variant.id);
                            setQuantity(1);
                            setJustAdded(false);
                            const imgIdx = product.images.findIndex(
                              (i) => i.src === variant.imageUrl
                            );
                            if (imgIdx !== -1) setSelectedImageIdx(imgIdx);
                          }}
                          className={cn(
                            'rounded-[2px] border px-3 py-1.5 font-heading text-xs tracking-[0.1em] transition-colors cursor-pointer',
                            isSelected
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-text-primary)]'
                              : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-metallic)]',
                            variantSoldOut && 'opacity-50 line-through'
                          )}
                        >
                          {variant.colorName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {typeof activeStock === 'number' && (
                <p
                  className={cn(
                    'mt-4 font-heading text-xs tracking-[0.14em]',
                    isOutOfStock
                      ? 'text-[var(--color-text-secondary)]'
                      : isLowStock
                        ? 'text-[var(--color-primary-hover)]'
                        : 'text-[var(--color-metallic)]'
                  )}
                >
                  {isOutOfStock
                    ? t.product.soldOutDetail
                    : isLowStock
                      ? t.product.lowStockCount(activeStock)
                      : t.product.availableCount(activeStock)}
                </p>
              )}

              {product.isDemo && (
                <div className="mt-5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] p-3.5">
                  <p className="font-heading text-[11px] font-medium tracking-[0.16em] text-[var(--color-metallic)]">
                    {t.product.demoTitle}
                  </p>
                  <p className="mt-1 font-body text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    {t.product.demoDesc}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-heading text-xs font-medium tracking-[0.16em] text-[var(--color-metallic)]">
                  {t.product.quantity}
                </span>
                <QuantitySelector
                  quantity={quantity}
                  max={isOutOfStock ? 1 : activeStock}
                  onChange={(next) => {
                    setQuantity(next);
                    setJustAdded(false);
                  }}
                  size="md"
                  productName={product.name}
                />
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="w-full disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isOutOfStock ? (
                  <span>{t.product.soldOut}</span>
                ) : justAdded ? (
                  <>
                    <Check className="h-4 w-4" strokeWidth={2} />
                    <span>{t.product.addedToBag}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" strokeWidth={1.85} />
                    <span>{t.product.addToBag}</span>
                  </>
                )}
              </Button>

              {justAdded && (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={handleGoToBag}
                  className="w-full"
                >
                  <span>{t.product.viewYourBag}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
