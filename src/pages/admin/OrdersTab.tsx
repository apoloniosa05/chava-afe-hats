import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Download, ExternalLink, Mail, Package, Printer, RotateCcw, Truck } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';
import { formatCents } from '@/lib/formatCurrency';
import { Button } from '@/components/ui/Button';
import { LogoLockup } from '@/components/ui/Logo';
import type { ShippoRateOption } from '@/types/ecommerce';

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
  shipping_provider?: string | null;
  shippo_rate_id?: string | null;
  selected_carrier?: string | null;
  selected_service?: string | null;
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
    provider?: string | null;
    shippo_transaction_id?: string | null;
    label_url?: string | null;
    tracking_status?: string | null;
    tracking_status_details?: string | null;
    carrier_name: string;
    tracking_number: string;
    tracking_url: string | null;
    shipped_at: string | null;
    estimated_delivery_date: string | null;
  }>;
}

export function OrdersTab({ role }: { role: 'owner' | 'admin' | 'fulfillment' }) {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const at = ADMIN_TRANSLATIONS[language];
  const locale = language === 'es' ? 'es-MX' : 'en-US';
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

  // Shippo official label state
  const [boxLengthIn, setBoxLengthIn] = useState('8');
  const [boxWidthIn, setBoxWidthIn] = useState('8');
  const [boxHeightIn, setBoxHeightIn] = useState('5');
  const [boxWeightOz, setBoxWeightOz] = useState('');
  const [shippoRates, setShippoRates] = useState<ShippoRateOption[]>([]);
  const [chosenRateId, setChosenRateId] = useState<string | null>(null);
  const [loadingRates, setLoadingRates] = useState(false);
  const [buyingLabel, setBuyingLabel] = useState(false);
  const [sendShippoEmail, setSendShippoEmail] = useState(true);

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
        title: at.orders.toasts.loadFailed,
        description: err instanceof Error ? err.message : at.orders.toasts.loadFailedDesc,
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter, selected, showToast, at.orders.toasts.loadFailed, at.orders.toasts.loadFailedDesc]);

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
    showToast({ type: 'success', title: at.orders.toasts.addressCopied });
  };

  const handleStatusChange = async (orderId: string, orderStatus: string) => {
    await adminFetch('/api/admin/orders', {
      method: 'PATCH',
      body: JSON.stringify({ orderId, orderStatus, sendStatusEmail: true }),
    });
    showToast({ type: 'success', title: at.orders.toasts.statusUpdated });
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
        title: at.orders.toasts.trackingSaved,
        description: sendTrackingEmail ? at.orders.toasts.trackingEmailQueued : undefined,
      });
      setCarrierName('');
      setTrackingNumber('');
      setTrackingUrl('');
      await loadOrders();
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.orders.toasts.shipmentError,
        description: err instanceof Error ? err.message : at.orders.toasts.shipmentErrorDesc,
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
      showToast({ type: 'success', title: at.orders.toasts.refundProcessed });
      setRefundDollars('');
      await loadOrders();
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.orders.toasts.refundFailed,
        description: err instanceof Error ? err.message : at.orders.toasts.refundFailedDesc,
      });
    }
  };

  const handleResendConfirmation = async (orderId: string) => {
    await adminFetch('/api/admin/orders?action=resend-email', {
      method: 'POST',
      body: JSON.stringify({ orderId, templateType: 'order_confirmed' }),
    });
    showToast({ type: 'success', title: at.orders.toasts.confirmationResent });
  };

  const handleFetchShippoRates = async () => {
    if (!selected) return;
    setLoadingRates(true);
    try {
      const res = await adminFetch<{
        rates: ShippoRateOption[];
        selectedRateId: string | null;
        parcel: { length: string; width: string; height: string; weight: string };
      }>('/api/admin/orders?action=shippo-rates', {
        method: 'POST',
        body: JSON.stringify({
          orderId: selected.id,
          ...(boxLengthIn ? { lengthIn: Number(boxLengthIn) } : {}),
          ...(boxWidthIn ? { widthIn: Number(boxWidthIn) } : {}),
          ...(boxHeightIn ? { heightIn: Number(boxHeightIn) } : {}),
          ...(boxWeightOz ? { weightOz: Number(boxWeightOz) } : {}),
        }),
      });
      setShippoRates(res.rates);
      setChosenRateId(res.selectedRateId ?? res.rates[0]?.rateId ?? null);
      if (!boxWeightOz && res.parcel?.weight) {
        setBoxWeightOz(res.parcel.weight);
      }
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.orders.toasts.shippoRatesFailed,
        description: err instanceof Error ? err.message : at.orders.toasts.shipmentErrorDesc,
      });
    } finally {
      setLoadingRates(false);
    }
  };

  const handleBuyShippoLabel = async () => {
    if (!selected || !chosenRateId) return;
    const rate = shippoRates.find((r) => r.rateId === chosenRateId);
    setBuyingLabel(true);
    try {
      const res = await adminFetch<{ labelUrl: string }>('/api/admin/orders?action=buy-label', {
        method: 'POST',
        body: JSON.stringify({
          orderId: selected.id,
          rateId: chosenRateId,
          carrierName: rate?.carrier,
          serviceName: rate?.serviceName,
          amountCents: rate?.amountCents,
          sendNotificationEmail: sendShippoEmail,
        }),
      });
      showToast({
        type: 'success',
        title: at.orders.toasts.labelPurchased,
        description: at.orders.toasts.labelPurchasedDesc,
      });
      setShippoRates([]);
      if (res.labelUrl) {
        window.open(res.labelUrl, '_blank', 'noopener,noreferrer');
      }
      await loadOrders();
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.orders.toasts.labelFailed,
        description: err instanceof Error ? err.message : at.orders.toasts.shipmentErrorDesc,
      });
    } finally {
      setBuyingLabel(false);
    }
  };

  const handleRefundShippoLabel = async (shipmentId: string) => {
    try {
      await adminFetch('/api/admin/orders?action=refund-label', {
        method: 'POST',
        body: JSON.stringify({ shipmentId }),
      });
      showToast({ type: 'info', title: at.orders.toasts.labelRefunded });
      await loadOrders();
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.orders.toasts.refundFailed,
        description: err instanceof Error ? err.message : at.orders.toasts.shipmentErrorDesc,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="font-display text-3xl text-[var(--color-text-primary)]">{at.orders.heading}</h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {at.orders.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-10 items-center gap-2 rounded-[2px] border border-[var(--color-border)] px-4 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)] hover:border-white cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>{at.orders.exportCsv}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 print:hidden">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
          placeholder={at.orders.searchPlaceholder}
          className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm sm:col-span-2"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
        >
          <option value="all">{at.orders.allOrderStatuses}</option>
          <option value="confirmed">{at.common.statusLabels.confirmed}</option>
          <option value="processing">{at.common.statusLabels.processing}</option>
          <option value="ready_to_ship">{at.common.statusLabels.ready_to_ship}</option>
          <option value="shipped">{at.common.statusLabels.shipped}</option>
          <option value="delivered">{at.common.statusLabels.delivered}</option>
          <option value="cancelled">{at.common.statusLabels.cancelled}</option>
          <option value="returned">{at.common.statusLabels.returned}</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
        >
          <option value="all">{at.orders.allPaymentStatuses}</option>
          <option value="paid">{at.common.paymentLabels.paid}</option>
          <option value="pending">{at.common.paymentLabels.pending}</option>
          <option value="failed">{at.common.paymentLabels.failed}</option>
          <option value="partially_refunded">{at.common.paymentLabels.partially_refunded}</option>
          <option value="refunded">{at.common.paymentLabels.refunded}</option>
          <option value="disputed">{at.common.paymentLabels.disputed}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Order List */}
        <div className="space-y-2.5 lg:col-span-5 print:hidden">
          {loading ? (
            <p className="text-sm text-[var(--color-text-secondary)]">{at.orders.loading}</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">{at.orders.empty}</p>
          ) : (
            orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelected(o);
                  setShippoRates([]);
                  setChosenRateId(o.shippo_rate_id ?? null);
                  const totalQty =
                    o.order_items.reduce((sum, item) => sum + Number(item.quantity || 1), 0) || 1;
                  setBoxWeightOz(String(4 + totalQty * 8));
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
                    {at.orders.payPrefix}: {at.common.paymentLabels[o.payment_status] ?? o.payment_status.toUpperCase()}
                  </span>
                  <span className="rounded-[2px] border border-[var(--color-primary)]/50 px-2 py-0.5 text-[var(--color-primary-hover)]">
                    {at.common.statusLabels[o.order_status] ?? o.order_status.replace(/_/g, ' ').toUpperCase()}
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
              {at.orders.selectPrompt}
            </div>
          ) : (
            <div className="space-y-6 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 print:border-0 print:bg-white print:text-black">
              <div className="hidden print:flex items-center justify-between gap-4 border-b-2 border-black pb-4">
                <div className="inline-flex items-center gap-4 rounded-[2px] bg-[#0B0B0D] px-4 py-2.5 text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
                  <LogoLockup size="lg" />
                  <div>
                    <p className="font-display text-xl tracking-wide text-white">
                      CHAVA HATS × AFE HATS
                    </p>
                    <p className="text-[11px] tracking-[0.06em] text-[#C8CCD4]">
                      {at.orders.packingSlipSlogan}
                    </p>
                  </div>
                </div>
                <span className="text-right font-heading text-sm font-semibold uppercase tracking-[0.2em] text-black">
                  {at.orders.packingSlipTitle}
                </span>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4 print:border-black/20">
                <div>
                  <h3 className="font-display text-3xl">{selected.order_number}</h3>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {new Date(selected.created_at).toLocaleString(locale)} · {at.orders.paymentLabel}:{' '}
                    {at.common.paymentLabels[selected.payment_status] ?? selected.payment_status.toUpperCase()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] hover:border-white cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>{at.orders.printPackingSlip}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResendConfirmation(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-xs tracking-[0.12em] hover:border-white cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>{at.orders.resendEmail}</span>
                  </button>
                </div>
              </div>

              {/* Customer & Shipping Address */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs leading-relaxed print:bg-transparent">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-heading tracking-[0.14em] text-[var(--color-metallic)]">
                      {at.orders.shipTo}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyAddress(selected)}
                      className="inline-flex items-center gap-1 text-[var(--color-primary-hover)] hover:underline print:hidden cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{at.common.copy}</span>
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
                  <p>{at.orders.countryUs}</p>
                  <p className="mt-1">{at.orders.phone}: {selected.customer_phone}</p>
                  <p>{at.orders.email}: {selected.customer_email}</p>
                </div>

                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs space-y-1.5 print:bg-transparent">
                  <span className="font-heading tracking-[0.14em] text-[var(--color-metallic)]">
                    {at.orders.paymentSummary}
                  </span>
                  <div className="flex justify-between">
                    <span>{at.orders.subtotal}</span>
                    <span>{formatCents(selected.subtotal_cents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{at.orders.discount}</span>
                    <span>-{formatCents(selected.discount_cents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{at.orders.shippingCharged}</span>
                    <span>{formatCents(selected.shipping_cents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{at.orders.tax}</span>
                    <span>{formatCents(selected.tax_cents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--color-border)] pt-1.5 font-semibold text-sm">
                    <span>{at.orders.totalPaid}</span>
                    <span>{formatCents(selected.total_cents)}</span>
                  </div>
                  {selected.refunded_cents > 0 && (
                    <div className="flex justify-between text-red-400">
                      <span>{at.orders.refunded}</span>
                      <span>-{formatCents(selected.refunded_cents)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Line Items */}
              <div>
                <h4 className="mb-2 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)]">
                  {at.orders.items}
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
                  {at.orders.fulfillmentStatus}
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
                      {at.common.statusLabels[st] ?? st.replace(/_/g, ' ').toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Shippo Official Label Purchase / Management */}
              <div className="space-y-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-heading text-xs tracking-[0.14em]">
                    <Package className="h-4 w-4 text-[var(--color-primary)]" />
                    <span>{at.orders.shippo.title}</span>
                  </div>
                  {selected.selected_carrier && (
                    <span className="rounded-[2px] border border-[var(--color-primary)]/40 px-2 py-0.5 text-[11px] text-[var(--color-primary-hover)]">
                      {at.orders.shippo.customerChoice}: {selected.selected_carrier} {selected.selected_service ?? ''}
                    </span>
                  )}
                </div>

                {selected.shipments.some((s) => Boolean(s.label_url)) && (
                  <div className="space-y-2">
                    {selected.shipments
                      .filter((s) => Boolean(s.label_url))
                      .map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[var(--color-text-primary)]">
                              {at.orders.shippo.purchasedTitle} · {s.carrier_name}
                            </p>
                            <p className="mt-0.5 text-[var(--color-metallic)]">
                              #{s.tracking_number}
                              {s.tracking_status
                                ? ` · ${at.orders.shippo.trackingStatusPrefix}: ${s.tracking_status}`
                                : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {s.label_url && (
                              <a
                                href={s.label_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[var(--color-primary)] px-3 py-1.5 font-heading text-[11px] tracking-[0.12em] text-white hover:bg-[var(--color-primary-hover)]"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>{at.orders.shippo.openLabelPdf}</span>
                              </a>
                            )}
                            {role !== 'fulfillment' &&
                              s.shippo_transaction_id &&
                              s.tracking_status !== 'REFUNDED' && (
                                <button
                                  type="button"
                                  onClick={() => handleRefundShippoLabel(s.id)}
                                  className="rounded-[2px] border border-[var(--color-border)] px-2.5 py-1.5 font-heading text-[10px] tracking-[0.12em] text-[var(--color-metallic)] hover:border-red-400 hover:text-red-300 cursor-pointer"
                                >
                                  {at.orders.shippo.voidLabelBtn}
                                </button>
                              )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                      {at.orders.shippo.lengthLabel}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={boxLengthIn}
                      onChange={(e) => setBoxLengthIn(e.target.value)}
                      className="h-9 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                      {at.orders.shippo.widthLabel}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={boxWidthIn}
                      onChange={(e) => setBoxWidthIn(e.target.value)}
                      className="h-9 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                      {at.orders.shippo.heightLabel}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={boxHeightIn}
                      onChange={(e) => setBoxHeightIn(e.target.value)}
                      className="h-9 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                      {at.orders.shippo.weightLabel}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={boxWeightOz}
                      onChange={(e) => setBoxWeightOz(e.target.value)}
                      className="h-9 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={loadingRates}
                    onClick={handleFetchShippoRates}
                  >
                    {loadingRates ? at.orders.shippo.fetchingRatesBtn : at.orders.shippo.fetchRatesBtn}
                  </Button>
                  {shippoRates.length === 0 && (
                    <span className="text-[11px] text-[var(--color-text-secondary)]">
                      {at.orders.shippo.noRatesYet}
                    </span>
                  )}
                </div>

                {shippoRates.length > 0 && (
                  <div className="space-y-2 border-t border-[var(--color-border)] pt-3">
                    {shippoRates.map((rate) => (
                      <label
                        key={rate.rateId}
                        className={`flex items-center justify-between gap-3 rounded-[2px] border p-2.5 text-xs cursor-pointer ${
                          chosenRateId === rate.rateId
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="admin_shippo_rate"
                            checked={chosenRateId === rate.rateId}
                            onChange={() => setChosenRateId(rate.rateId)}
                            className="accent-[var(--color-primary)]"
                          />
                          <span>
                            <strong>{rate.carrier}</strong> · {rate.serviceName}
                            {rate.estimatedDays !== null ? ` (~${rate.estimatedDays}d)` : ''}
                          </span>
                        </div>
                        <span className="font-semibold">{formatCents(rate.amountCents)}</span>
                      </label>
                    ))}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs text-[var(--color-metallic)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sendShippoEmail}
                          onChange={(e) => setSendShippoEmail(e.target.checked)}
                          className="accent-[var(--color-primary)]"
                        />
                        <span>{at.orders.shippo.emailBuyerCheckbox}</span>
                      </label>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={!chosenRateId || buyingLabel}
                        onClick={handleBuyShippoLabel}
                      >
                        {buyingLabel ? at.orders.shippo.buyingLabelBtn : at.orders.shippo.buyLabelBtn}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Manual Tracking Form */}
              <form
                onSubmit={handleRecordShipment}
                className="space-y-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 print:hidden"
              >
                <div className="flex items-center gap-2 font-heading text-xs tracking-[0.14em]">
                  <Truck className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>{at.orders.trackingHeading}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder={at.orders.carrierPlaceholder}
                    value={carrierName}
                    onChange={(e) => setCarrierName(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder={at.orders.trackingNumberPlaceholder}
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="url"
                    placeholder={at.orders.trackingUrlPlaceholder}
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
                    placeholder={at.orders.actualShippingPlaceholder}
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
                    <span>{at.orders.emailTrackingLabel}</span>
                  </label>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  {at.orders.saveTrackingButton}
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
                      {at.orders.refundHeading(
                        formatCents(Math.max(0, selected.total_cents - selected.refunded_cents))
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0.50"
                      placeholder={at.orders.refundAmountPlaceholder}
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
                      <span>{at.orders.restockLabel}</span>
                    </label>
                    <Button type="submit" variant="secondary" size="sm">
                      {at.orders.processRefundButton}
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
