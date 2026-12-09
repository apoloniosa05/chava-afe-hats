import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/hooks/useCart';
import { useLanguage } from '@/context/LanguageContext';
import { formatCents } from '@/lib/formatCurrency';
import { lookupGuestOrder } from '@/services/checkout';
import type { GuestOrderDetails } from '@/types/ecommerce';

export function OrderConfirmationPage() {
  const [params] = useSearchParams();
  const orderNumber = params.get('order') ?? '';
  const token = params.get('token') ?? '';
  const sessionId = params.get('session_id') ?? '';

  const { clearCart } = useCart();
  const { t } = useLanguage();

  const [order, setOrder] = useState<GuestOrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = t.confirmation.pageTitle;
  }, [t.confirmation.pageTitle]);

  useEffect(() => {
    if (!orderNumber && !sessionId) {
      setError(t.confirmation.unavailableDesc);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let pollCount = 0;

    const loadOrder = async () => {
      try {
        const fetched = await lookupGuestOrder({ orderNumber, token, sessionId });
        if (cancelled) return;
        setOrder(fetched);
        setLoading(false);

        if (fetched.paymentStatus === 'paid') {
          clearCart();
        } else if (fetched.paymentStatus === 'pending' && pollCount < 6) {
          pollCount++;
          window.setTimeout(loadOrder, 2500);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : t.confirmation.unavailableDesc);
        setLoading(false);
      }
    };

    loadOrder();
    return () => {
      cancelled = true;
    };
  }, [orderNumber, token, sessionId, clearCart, t.confirmation.unavailableDesc]);

  return (
    <StorefrontLayout>
      <section className="py-14 sm:py-20">
        <Container className="max-w-3xl">
          {loading ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
              <p className="font-heading text-xs tracking-[0.18em] text-[var(--color-metallic)]">
                {t.confirmation.verifying}
              </p>
            </div>
          ) : error || !order ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
              <h1 className="font-display text-3xl text-[var(--color-text-primary)]">
                {t.confirmation.unavailableTitle}
              </h1>
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                {error || t.confirmation.unavailableDesc}
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Button href="/" variant="primary" size="md">
                  {t.confirmation.returnHome}
                </Button>
                <Button href="/contact" variant="secondary" size="md">
                  {t.confirmation.contactSupport}
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-10">
              <div className="flex items-start gap-4 border-b border-[var(--color-border)] pb-6">
                {order.paymentStatus === 'paid' ? (
                  <CheckCircle2 className="h-9 w-9 shrink-0 text-[var(--color-primary)]" />
                ) : (
                  <Clock className="h-9 w-9 shrink-0 text-[var(--color-metallic)]" />
                )}
                <div>
                  <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
                    {order.paymentStatus === 'paid'
                      ? t.confirmation.paidBadge
                      : t.confirmation.pendingBadge}
                  </span>
                  <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)]">
                    {order.paymentStatus === 'paid'
                      ? t.confirmation.thankYou(order.customerFirstName)
                      : t.confirmation.processing}
                  </h1>
                  <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                    {t.confirmation.orderNum}:{' '}
                    <strong className="text-[var(--color-text-primary)]">{order.orderNumber}</strong>
                    {' · '}
                    {t.confirmation.payStatus}:{' '}
                    <strong className="uppercase text-[var(--color-text-primary)]">
                      {order.paymentStatus}
                    </strong>
                  </p>
                  {order.paymentStatus === 'pending' && (
                    <p className="mt-2 text-xs text-[var(--color-metallic)]">
                      {t.confirmation.pendingNote}
                    </p>
                  )}
                </div>
              </div>

              {/* Items */}
              <ul className="divide-y divide-[var(--color-border)]">
                {order.items.map((item, idx) => (
                  <li key={`${item.sku}-${idx}`} className="flex items-center gap-4 py-4">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-16 w-14 rounded-[2px] border border-[var(--color-border)] object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-xl text-[var(--color-text-primary)]">
                        {item.productName}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        {item.variantName ? `${item.variantName} · ` : ''}SKU: {item.sku} ·{' '}
                        {t.checkout.qty}: {item.quantity}
                      </p>
                    </div>
                    <div className="text-sm font-semibold">{formatCents(item.lineTotalCents)}</div>
                  </li>
                ))}
              </ul>

              {/* Totals */}
              <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-4 text-sm">
                <div className="flex justify-between text-[var(--color-metallic)]">
                  <span>{t.confirmation.subtotal}</span>
                  <span>{formatCents(order.subtotalCents)}</span>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-[var(--color-primary-hover)]">
                    <span>{t.confirmation.discount(order.discountCode ?? '')}</span>
                    <span>-{formatCents(order.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[var(--color-metallic)]">
                  <span>{t.confirmation.shipping(order.shippingRuleName || 'U.S. Shipping')}</span>
                  <span>
                    {order.shippingCents === 0
                      ? t.checkout.free
                      : formatCents(order.shippingCents)}
                  </span>
                </div>
                <div className="flex justify-between text-[var(--color-metallic)]">
                  <span>{t.confirmation.salesTax}</span>
                  <span>{formatCents(order.taxCents)}</span>
                </div>
                <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-semibold">
                  <span>{t.confirmation.total}</span>
                  <span>{formatCents(order.totalCents)}</span>
                </div>
              </div>

              {/* Shipping Address + Actions */}
              <div className="mt-6 grid grid-cols-1 gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:grid-cols-2">
                <div className="text-xs leading-relaxed text-[var(--color-metallic)]">
                  <p className="font-heading text-[11px] tracking-[0.16em] text-[var(--color-text-secondary)]">
                    {t.confirmation.shippingTo}
                  </p>
                  <p className="mt-1 font-semibold text-[var(--color-text-primary)]">
                    {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                  </p>
                  <p>
                    {order.shippingAddress.streetAddress}
                    {order.shippingAddress.apartment ? `, ${order.shippingAddress.apartment}` : ''}
                  </p>
                  <p>
                    {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                    {order.shippingAddress.zipCode}
                  </p>
                  <p>{t.checkout.countryValue}</p>
                </div>

                <div className="flex flex-col justify-between gap-3">
                  {order.estimatedDeliveryText && (
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      {t.confirmation.estDelivery}: {order.estimatedDeliveryText}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button href="/" variant="primary" size="sm">
                      {t.confirmation.continueShopping}
                    </Button>
                    <Button href="/contact" variant="secondary" size="sm">
                      {t.confirmation.contactSupport}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Container>
      </section>
    </StorefrontLayout>
  );
}
