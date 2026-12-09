import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Download, Mail, Printer, RotateCcw, Truck } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { formatCents } from '@/lib/formatCurrency';
import { Button } from '@/components/ui/Button';

interface AdminOrder {
  id: string;
  order_number: string;
  customer_first_name: string;
  customer_last_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: Record<string, string>;
  payment_status: string;
  order_status: string;
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  tax_cents: number;
  total_cents: number;
  refunded_cents: number;
  actual_shipping_cost_cents: number | null;
  internal_notes: string | null;
  created_at: string;
  order_items: Array<{
    sku: string;
    product_name: string;
    variant_name: string | null;
    quantity: number;
    unit_price_cents: number;
    line_total_cents: number;
  }>;
  shipments: Array<{
    id: string;
    carrier_name: string;
    tracking_number: string;
    tracking_url: string | null;
    shipped_at: string | null;
    estimated_delivery_date: string | null;
  }>;
}

export function OrdersTab({ role }: { role: 'owner' | 'admin' | 'fulfillment' }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);

  // Shipment form
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [etaDate, setEtaDate] = useState('');
  const [actualShippingDollars, setActualShippingDollars] = useState('');
  const [sendTrackingEmail, setSendTrackingEmail] = useState(true);

  // Refund form
  const [refundDollars, setRefundDollars] = useState('');
  const [restockItems, setRestockItems] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      if (statusFilter !== 'all') qs.set('orderStatus', statusFilter);
      if (paymentFilter !== 'all') qs.set('paymentStatus', paymentFilter);
      const res = await adminFetch<{ orders: AdminOrder[] }>(`/api/admin/orders?${qs.toString()}`);
      setOrders(res.orders);
      if (selected) {
        const refreshed = res.orders.find((o) => o.id === selected.id) ?? null;
        setSelected(refreshed);
      }
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'LOAD FAILED',
        description: err instanceof Error ? err.message : 'Unable to load orders.',
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter, selected, showToast]);

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, paymentFilter]);

  const handleExportCsv = async () => {
    const csv = await adminFetch<string>('/api/admin/orders?format=csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chava-afe-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyAddress = async (order: AdminOrder) => {
    const a = order.shipping_address;
    const text = `${a.firstName ?? order.customer_first_name} ${a.lastName ?? order.customer_last_name}\n${a.streetAddress}${a.apartment ? `, ${a.apartment}` : ''}\n${a.city}, ${a.state} ${a.zipCode}\nUnited States\n${order.customer_phone}`;
    await navigator.clipboard.writeText(text);
    showToast({ type: 'success', title: 'ADDRESS COPIED' });
  };

  const handleStatusChange = async (orderId: string, orderStatus: string) => {
    await adminFetch('/api/admin/orders', {
      method: 'PATCH',
      body: JSON.stringify({ orderId, orderStatus, sendStatusEmail: true }),
    });
    showToast({ type: 'success', title: 'STATUS UPDATED' });
    await loadOrders();
  };

  const handleRecordShipment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await adminFetch('/api/admin/orders?action=shipment', {
        method: 'POST',
        body: JSON.stringify({
          orderId: selected.id,
          carrierName,
          trackingNumber,
          trackingUrl: trackingUrl || null,
          estimatedDeliveryDate: etaDate || null,
          actualShippingCostCents: actualShippingDollars
            ? Math.round(Number(actualShippingDollars) * 100)
            : null,
          markAsShipped: true,
          sendNotificationEmail: sendTrackingEmail,
        }),
      });
      showToast({
        type: 'success',
        title: 'TRACKING SAVED',
        description: sendTrackingEmail ? 'Tracking email queued via Resend.' : undefined,
      });
      setCarrierName('');
      setTrackingNumber('');
      setTrackingUrl('');
      await loadOrders();
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'SHIPMENT ERROR',
        description: err instanceof Error ? err.message : 'Unable to save shipment.',
      });
    }
  };

  const handleRefund = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const amountCents = Math.round(Number(refundDollars || 0) * 100);
    if (amountCents <= 0) return;

    try {
      await adminFetch('/api/admin/orders?action=refund', {
        method: 'POST',
        body: JSON.stringify({
          orderId: selected.id,
          amountCents,
          reason: 'requested_by_customer',
          restockItems,
        }),
      });
      showToast({ type: 'success', title: 'REFUND PROCESSED' });
      setRefundDollars('');
      await loadOrders();
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'REFUND FAILED',
        description: err instanceof Error ? err.message : 'Stripe refund error.',
      });
    }
  };

  const handleResendConfirmation = async (orderId: string) => {
    await adminFetch('/api/admin/orders?action=resend-email', {
      method: 'POST',
      body: JSON.stringify({ orderId, templateType: 'order_confirmed' }),
    });
    showToast({ type: 'success', title: 'CONFIRMATION RESENT' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="font-display text-3xl text-[var(--color-text-primary)]">ORDERS.</h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Search orders, verify shipping addresses, register manual tracking, and process refunds.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-10 items-center gap-2 rounded-[2px] border border-[var(--color-border)] px-4 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)] hover:border-white cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>EXPORT CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 print:hidden">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
          placeholder="Order #, name, or email..."
          className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm sm:col-span-2"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
        >
          <option value="all">All Order Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="ready_to_ship">Ready to Ship</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
        >
          <option value="all">All Payment Statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="partially_refunded">Partially Refunded</option>
          <option value="refunded">Refunded</option>
          <option value="disputed">Disputed</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Order List */}
        <div className="space-y-2.5 lg:col-span-5 print:hidden">
          {loading ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Loading orders...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">No matching orders found.</p>
          ) : (
            orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelected(o);
                  setActualShippingDollars(
                    o.actual_shipping_cost_cents !== null
                      ? (o.actual_shipping_cost_cents / 100).toFixed(2)
                      : ''
                  );
                }}
                className={`w-full rounded-[2px] border p-4 text-left transition-colors cursor-pointer ${
                  selected?.id === o.id
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-metallic)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-sm font-semibold tracking-[0.1em]">
                    {o.order_number}
                  </span>
                  <span className="font-semibold text-sm">{formatCents(o.total_cents)}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  {o.customer_first_name} {o.customer_last_name} · {o.customer_email}
                </p>
                <div className="mt-2 flex gap-2 font-heading text-[10px] tracking-[0.12em]">
                  <span className="rounded-[2px] border border-[var(--color-border)] px-2 py-0.5">
                    PAY: {o.payment_status.toUpperCase()}
                  </span>
                  <span className="rounded-[2px] border border-[var(--color-primary)]/50 px-2 py-0.5 text-[var(--color-primary-hover)]">
                    {o.order_status.replace(/_/g, ' ').toUpperCase()}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Order Detail / Printable Packing Slip */}
        <div className="lg:col-span-7">
          {!selected ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-text-secondary)] print:hidden">
              Select an order to inspect items, customer address, tracking, or refunds.
            </div>
          ) : (
            <div className="space-y-6 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 print:border-0 print:bg-white print:text-black">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                <div>
                  <h3 className="font-display text-3xl">{selected.order_number}</h3>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {new Date(selected.created_at).toLocaleString('en-US')} · Payment:{' '}
                    {selected.payment_status.toUpperCase()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] hover:border-white cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>PRINT PACKING SLIP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResendConfirmation(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] hover:border-white cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>RESEND EMAIL</span>
                  </button>
                </div>
              </div>

              {/* Customer & Shipping Address */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs leading-relaxed print:bg-transparent">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-heading tracking-[0.14em] text-[var(--color-metallic)]">
                      SHIP TO
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyAddress(selected)}
                      className="inline-flex items-center gap-1 text-[var(--color-primary-hover)] hover:underline print:hidden cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="font-semibold">
                    {selected.customer_first_name} {selected.customer_last_name}
                  </p>
                  <p>{selected.shipping_address.streetAddress}</p>
                  {selected.shipping_address.apartment && <p>{selected.shipping_address.apartment}</p>}
                  <p>
                    {selected.shipping_address.city}, {selected.shipping_address.state}{' '}
                    {selected.shipping_address.zipCode}
                  </p>
                  <p>United States</p>
                  <p className="mt-1">Phone: {selected.customer_phone}</p>
                  <p>Email: {selected.customer_email}</p>
                </div>

                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs space-y-1.5 print:bg-transparent">
                  <span className="font-heading tracking-[0.14em] text-[var(--color-metallic)]">
                    PAYMENT SUMMARY
                  </span>
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatCents(selected.subtotal_cents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatCents(selected.discount_cents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping Charged</span>
                    <span>{formatCents(selected.shipping_cents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax</span>
                    <span>{formatCents(selected.tax_cents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--color-border)] pt-1.5 font-semibold text-sm">
                    <span>Total Paid</span>
                    <span>{formatCents(selected.total_cents)}</span>
                  </div>
                  {selected.refunded_cents > 0 && (
                    <div className="flex justify-between text-red-400">
                      <span>Refunded</span>
                      <span>-{formatCents(selected.refunded_cents)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Line Items */}
              <div>
                <h4 className="mb-2 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)]">
                  ITEMS
                </h4>
                <ul className="divide-y divide-[var(--color-border)] text-sm">
                  {selected.order_items.map((i, idx) => (
                    <li key={`${i.sku}-${idx}`} className="flex justify-between py-2">
                      <span>
                        {i.product_name} {i.variant_name ? `(${i.variant_name})` : ''} · SKU:{' '}
                        {i.sku} × {i.quantity}
                      </span>
                      <span className="font-semibold">{formatCents(i.line_total_cents)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Order Status Update */}
              <div className="border-t border-[var(--color-border)] pt-4 print:hidden">
                <label className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                  FULFILLMENT STATUS
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    'confirmed',
                    'processing',
                    'ready_to_ship',
                    'shipped',
                    'delivered',
                    'cancelled',
                    'returned',
                  ].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(selected.id, st)}
                      className={`rounded-[2px] border px-2.5 py-1 font-heading text-[11px] tracking-[0.12em] cursor-pointer ${
                        selected.order_status === st
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                          : 'border-[var(--color-border)] text-[var(--color-metallic)] hover:border-white'
                      }`}
                    >
                      {st.replace(/_/g, ' ').toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Tracking Form */}
              <form
                onSubmit={handleRecordShipment}
                className="space-y-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 print:hidden"
              >
                <div className="flex items-center gap-2 font-heading text-xs tracking-[0.14em]">
                  <Truck className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>MANUAL SHIPMENT &amp; TRACKING REGISTRATION</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Carrier (e.g. USPS, UPS, FedEx)"
                    value={carrierName}
                    onChange={(e) => setCarrierName(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Tracking Number"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="url"
                    placeholder="Tracking URL (https://...)"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="date"
                    value={etaDate}
                    onChange={(e) => setEtaDate(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Actual Shipping Cost USD (optional)"
                    value={actualShippingDollars}
                    onChange={(e) => setActualShippingDollars(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs text-[var(--color-metallic)]">
                    <input
                      type="checkbox"
                      checked={sendTrackingEmail}
                      onChange={(e) => setSendTrackingEmail(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>Email tracking details to buyer</span>
                  </label>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  SAVE TRACKING &amp; MARK SHIPPED
                </Button>
              </form>

              {/* Refund Form (owner/admin only) */}
              {role !== 'fulfillment' && selected.payment_status !== 'pending' && (
                <form
                  onSubmit={handleRefund}
                  className="space-y-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 print:hidden"
                >
                  <div className="flex items-center gap-2 font-heading text-xs tracking-[0.14em]">
                    <RotateCcw className="h-4 w-4 text-[var(--color-primary)]" />
                    <span>
                      ISSUE STRIPE REFUND (MAX:{' '}
                      {formatCents(Math.max(0, selected.total_cents - selected.refunded_cents))})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0.50"
                      placeholder="Amount USD"
                      value={refundDollars}
                      onChange={(e) => setRefundDollars(e.target.value)}
                      className="h-10 w-40 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                    <label className="flex items-center gap-2 text-xs text-[var(--color-metallic)]">
                      <input
                        type="checkbox"
                        checked={restockItems}
                        onChange={(e) => setRestockItems(e.target.checked)}
                        className="accent-[var(--color-primary)]"
                      />
                      <span>Restock items in inventory</span>
                    </label>
                    <Button type="submit" variant="secondary" size="sm">
                      PROCESS REFUND
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
