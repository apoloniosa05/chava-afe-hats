import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Package, Search, Truck } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { formatCents } from '@/lib/formatCurrency';
import { lookupGuestOrder } from '@/services/checkout';
import type { GuestOrderDetails } from '@/types/ecommerce';

const FULFILLMENT_STEPS = ['confirmed', 'processing', 'ready_to_ship', 'shipped', 'delivered'] as const;
const STEP_LABELS: Record<string, string> = {
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_to_ship: 'Ready to Ship',
  shipped: 'Shipped',
  delivered: 'Delivered',
};

export function TrackOrderPage() {
  const [params, setParams] = useSearchParams();
  const initialOrder = params.get('order') ?? '';
  const initialToken = params.get('token') ?? '';

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState<GuestOrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(initialOrder && initialToken));

  useEffect(() => {
    document.title = 'Track Your Order — CHAVA HATS × AFE HATS';
    if (!initialOrder || !initialToken) return;

    lookupGuestOrder({ orderNumber: initialOrder, token: initialToken })
      .then(setOrder)
      .catch((err) => setError(err instanceof Error ? err.message : 'Order not found.'))
      .finally(() => setLoading(false));
  }, [initialOrder, initialToken]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOrder(null);

    if (!orderNumber.trim() || !email.trim()) {
      setError('Enter both your order number and checkout email address.');
      return;
    }

    setLoading(true);
    try {
      const found = await lookupGuestOrder({
        orderNumber: orderNumber.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
      });
      setOrder(found);
      setParams({ order: found.orderNumber });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  const activeStepIdx = order
    ? FULFILLMENT_STEPS.indexOf(order.orderStatus as (typeof FULFILLMENT_STEPS)[number])
    : -1;

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container className="max-w-4xl">
          <div className="mb-8 border-b border-[var(--color-border)] pb-6">
            <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
              ORDER STATUS &amp; SHIPMENT TRACKING
            </span>
            <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
              TRACK YOUR ORDER.
            </h1>
            <p className="mt-2 font-body text-sm text-[var(--color-text-secondary)]">
              Enter your order number and email address, or open the secure tracking link from your confirmation email.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="grid grid-cols-1 gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label htmlFor="track-order-number" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                ORDER NUMBER
              </label>
              <input
                id="track-order-number"
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                placeholder="CAH-2026-XXXXXXXX"
                className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="track-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                EMAIL ADDRESS
              </label>
              <input
                id="track-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <Button type="submit" variant="primary" size="md" disabled={loading} className="h-11 w-full">
                <Search className="h-4 w-4" />
                <span>{loading ? '...' : 'FIND'}</span>
              </Button>
            </div>
          </form>

          {error && (
            <div className="mt-6 rounded-[2px] border border-[var(--color-primary)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-primary-hover)]">
              {error}
            </div>
          )}

          {order && (
            <div className="mt-8 space-y-6 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-5">
                <div>
                  <p className="font-heading text-xs tracking-[0.16em] text-[var(--color-metallic)]">
                    ORDER {order.orderNumber}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    Placed {new Date(order.createdAt).toLocaleString('en-US')}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1 font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                    PAYMENT: {order.paymentStatus.toUpperCase()}
                  </span>
                  <span className="rounded-[2px] border border-[var(--color-primary)] bg-[var(--color-primary)]/15 px-3 py-1 font-heading text-[11px] tracking-[0.14em] text-[var(--color-text-primary)]">
                    ORDER: {order.orderStatus.replace(/_/g, ' ').toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Fulfillment Stepper */}
              {activeStepIdx >= 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {FULFILLMENT_STEPS.map((step, idx) => {
                    const completed = idx <= activeStepIdx;
                    return (
                      <div
                        key={step}
                        className={`rounded-[2px] border p-3 ${
                          completed
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                            : 'border-[var(--color-border)] bg-[var(--color-background)] opacity-55'
                        }`}
                      >
                        <p className="font-heading text-[10px] tracking-[0.16em] text-[var(--color-metallic)]">
                          STEP {idx + 1}
                        </p>
                        <p className="mt-1 font-heading text-xs font-semibold tracking-[0.12em] text-[var(--color-text-primary)]">
                          {STEP_LABELS[step]}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-sm text-[var(--color-metallic)]">
                  Current status: <strong className="uppercase">{order.orderStatus}</strong>
                </div>
              )}

              {/* Shipments */}
              {order.shipments.length > 0 ? (
                <div className="space-y-3">
                  <h2 className="flex items-center gap-2 font-heading text-xs font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                    <Truck className="h-4 w-4 text-[var(--color-primary)]" />
                    <span>SHIPMENT DETAILS</span>
                  </h2>
                  {order.shipments.map((s, idx) => (
                    <div
                      key={`${s.trackingNumber}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4"
                    >
                      <div className="space-y-1 text-sm">
                        <p className="font-semibold text-[var(--color-text-primary)]">
                          {s.carrierName} · {s.trackingNumber}
                        </p>
                        {s.shippedAt && (
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            Shipped: {new Date(s.shippedAt).toLocaleDateString('en-US')}
                            {s.estimatedDeliveryDate
                              ? ` · Est. Delivery: ${s.estimatedDeliveryDate}`
                              : ''}
                          </p>
                        )}
                      </div>

                      {s.trackingUrl && (
                        <a
                          href={s.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-[2px] bg-[var(--color-primary)] px-4 py-2 font-heading text-xs font-semibold tracking-[0.14em] text-white"
                        >
                          <span>TRACK PACKAGE</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs text-[var(--color-text-secondary)]">
                  <Package className="h-4 w-4 text-[var(--color-metallic)]" />
                  <span>
                    Tracking details have not been registered yet. Once your package ships, your carrier and tracking number will appear here and be sent to your email.
                  </span>
                </div>
              )}

              {/* Items + Summary */}
              <div className="border-t border-[var(--color-border)] pt-5">
                <h2 className="mb-3 font-heading text-xs font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                  ITEMS ({order.items.length})
                </h2>
                <ul className="divide-y divide-[var(--color-border)]">
                  {order.items.map((item, idx) => (
                    <li key={`${item.sku}-${idx}`} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium text-[var(--color-text-primary)]">
                          {item.productName} × {item.quantity}
                        </p>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {item.variantName ? `${item.variantName} · ` : ''}SKU: {item.sku}
                        </p>
                      </div>
                      <span className="font-semibold">{formatCents(item.lineTotalCents)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex justify-between border-t border-[var(--color-border)] pt-4 text-base font-semibold">
                  <span>Total Paid</span>
                  <span>{formatCents(order.totalCents)}</span>
                </div>
              </div>
            </div>
          )}
        </Container>
      </section>
    </StorefrontLayout>
  );
}
