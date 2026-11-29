import { useEffect, useState } from 'react';
import { ArrowRight, Check, ShoppingBag } from 'lucide-react';
import type { Product } from '@/types/product';
import { formatPrice } from '@/lib/formatCurrency';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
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
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const { addItem, openCart } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    setJustAdded(false);
  }, [product?.id]);

  const activeImage = product ? product.images[selectedImageIdx] ?? product.images[0] : null;

  const handleAddToCart = () => {
    if (!product) return;

    const result = addItem(product, quantity);
    if (!result.ok) {
      showToast({
        type: 'warning',
        title: 'NO DISPONIBLE',
        description: result.reason,
      });
      return;
    }

    setJustAdded(true);
    showToast({
      type: 'success',
      title: 'AGREGADO A TU BOLSA',
      description: `${quantity} × ${product.name} (${product.collection})`,
      action: {
        label: 'VER BOLSA →',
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
      ariaLabel={product ? `Vista rápida de ${product.name}` : 'Vista rápida de producto'}
    >
      {product && (
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left: Photo Gallery */}
          <div className="border-b border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:p-6 md:col-span-7 md:border-b-0 md:border-r">
            <div className="aspect-[4/5] w-full overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]">
              {activeImage && (
                <img
                  src={activeImage.src}
                  alt={activeImage.alt}
                  width={1122}
                  height={1402}
                  className="h-full w-full object-cover object-center"
                />
              )}
            </div>

            {product.images.length > 1 && (
              <div className="mt-3 flex items-center gap-3">
                {product.images.map((img, idx) => {
                  const isSelected = idx === selectedImageIdx;
                  return (
                    <button
                      key={img.src}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      aria-label={`Mostrar ${img.view === 'front' ? 'vista frontal' : 'vista en ángulo'}`}
                      aria-pressed={isSelected}
                      className={cn(
                        'relative aspect-[4/5] w-16 overflow-hidden rounded-[2px] border transition-all cursor-pointer sm:w-20',
                        isSelected
                          ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                          : 'border-[var(--color-border)] opacity-65 hover:opacity-100'
                      )}
                    >
                      <img
                        src={img.src}
                        alt={img.alt}
                        width={1122}
                        height={1402}
                        className="h-full w-full object-cover"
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

              <p className="mt-4 font-heading text-lg font-medium tracking-[0.06em] text-[var(--color-text-primary)]">
                {formatPrice(product.price, product.currency)}
              </p>

              <div className="my-5 h-px w-full bg-[var(--color-border)]" />

              {product.description && (
                <p className="font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {product.description}
                </p>
              )}

              {typeof product.stock === 'number' && (
                <p className="mt-4 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)]">
                  {product.stock > 0 ? `DISPONIBLE (${product.stock})` : 'AGOTADO'}
                </p>
              )}

              {product.isDemo && (
                <div className="mt-5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] p-3.5">
                  <p className="font-heading text-[11px] font-medium tracking-[0.16em] text-[var(--color-metallic)]">
                    MODO DEMOSTRACIÓN
                  </p>
                  <p className="mt-1 font-body text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    Precio e inventario pendientes de confirmación comercial.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-heading text-xs font-medium tracking-[0.16em] text-[var(--color-metallic)]">
                  CANTIDAD
                </span>
                <QuantitySelector
                  quantity={quantity}
                  max={product.stock}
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
                onClick={handleAddToCart}
                className="w-full"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" strokeWidth={2} />
                    <span>AGREGADO A LA BOLSA</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" strokeWidth={1.85} />
                    <span>AGREGAR A LA BOLSA</span>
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
                  <span>VER TU BOLSA</span>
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
