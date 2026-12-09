import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Copy, PackageCheck } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { formatCents } from '@/lib/formatCurrency';
import { lookupGuestOrder } from '@/services/checkout';
import type { GuestOrderDetails } from '@/types/ecommerce';

export function OrderConfirmationPage() {
  const [params] = useSearchParams();
  const orderNumber = params.get('order') ?? '';
  const token = params.get('token') ?? '';
  const sessionId = params.get('session_id') ?? '';

  const { clearCart } = useCart();
  const { showToast } = useToast();

  const [order, setOrder] = useState<GuestOrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Order Confirmation — CHAVA HATS × AFE HATS';
    if (!orderNumber && !sessionId) {
      setError('Missing order confirmation details.');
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
        setError(err instanceof Error ? err.message : 'Unable to verify order.');
        setLoading(false);
      }
    };

    loadOrder();
    return () => {
      cancelled = true;
    };
  }, [orderNumber, token, sessionId, clearCart]);

  const trackingUrl = order
    ? `${window.location.origin}/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(token)}`
    : '';

  const handleCopyLink = async () => {
    if (!trackingUrl) return;
    await navigator.clipboard.writeText(trackingUrl);
    showToast({ type: 'success', title: 'LINK COPIED', description: 'Tracking link copied.' });
  };

  return (
    <StorefrontLayout>
      <section className="py-14 sm:py-20">
        <Container className="max-w-3xl">
          {loading ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
              <p className="font-heading text-xs tracking-[0.18em] text-[var(--color-metallic)]">
                VERIFYING PAYMENT WITH SERVER...
              </p>
            </div>
          ) : error || !order ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
              <h1 className="font-display text-3xl text-[var(--color-text-primary)]">
                ORDER VERIFICATION UNAVAILABLE
              </h1>
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                {error || 'We could not locate this order.'}
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Button href="/track-order" variant="primary" size="md">
                  TRACK ORDER
                </Button>
                <Button href="/" variant="secondary" size="md">
                  RETURN HOME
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
                      ? 'PAYMENT VERIFIED BY STRIPE'
                      : 'AWAITING PAYMENT CONFIRMATION'}
                  </span>
                  <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)]">
                    {order.paymentStatus === 'paid'
                      ? `THANK YOU, ${order.customerFirstName}.`
                      : 'PROCESSING YOUR ORDER.'}
                  </h1>
                  <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                    Order Number:{' '}
                    <strong className="text-[var(--color-text-primary)]">{order.orderNumber}</strong>
                    {' · '}Payment Status:{' '}
                    <strong className="uppercase text-[var(--color-text-primary)]">
                      {order.paymentStatus}
                    </strong>
                  </p>
                  {order.paymentStatus === 'pending' && (
                    <p className="mt-2 text-xs text-[var(--color-metallic)]">
                      Orders are only confirmed after Stripe webhook verification. This page refreshes automatically.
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
                        {item.variantName ? `${item.variantName} · ` : ''}SKU: {item.sku} · Qty:{' '}
                        {item.quantity}
                      </p>
                    </div>
                    <div className="text-sm font-semibold">{formatCents(item.lineTotalCents)}</div>
                  </li>
                ))}
              </ul>

              {/* Totals */}
              <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-4 text-sm">
                <div className="flex justify-between text-[var(--color-metallic)]">
                  <span>Subtotal</span>
                  <span>{formatCents(order.subtotalCents)}</span>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-[var(--color-primary-hover)]">
                    <span>Discount ({order.discountCode})</span>
                    <span>-{formatCents(order.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[var(--color-metallic)]">
                  <span>Shipping ({order.shippingRuleName || 'Manual U.S. Shipping'})</span>
                  <span>{order.shippingCents === 0 ? 'FREE' : formatCents(order.shippingCents)}</span>
                </div>
                <div className="flex justify-between text-[var(--color-metallic)]">
                  <span>Sales Tax</span>
                  <span>{formatCents(order.taxCents)}</span>
                </div>
                <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatCents(order.totalCents)}</span>
                </div>
              </div>

              {/* Shipping Address + Actions */}
              <div className="mt-6 grid grid-cols-1 gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:grid-cols-2">
                <div className="text-xs leading-relaxed text-[var(--color-metallic)]">
                  <p className="font-heading text-[11px] tracking-[0.16em] text-[var(--color-text-secondary)]">
                    SHIPPING TO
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
                  <p>United States</p>
                </div>

                <div className="flex flex-col justify-between gap-3">
                  {order.estimatedDeliveryText && (
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Estimated Delivery: {order.estimatedDeliveryText}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(token)}`}
                      className="inline-flex items-center gap-2 rounded-[2px] bg-[var(--color-primary)] px-4 py-2 font-heading text-xs font-semibold tracking-[0.14em] text-white"
                    >
                      <PackageCheck className="h-4 w-4" />
                      <span>TRACK ORDER</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-2 font-heading text-xs tracking-[0.12em] text-[var(--color-metallic)] hover:border-white cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>COPY LINK</span>
                    </button>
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
