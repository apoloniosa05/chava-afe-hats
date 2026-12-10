import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, Mail, Send, Sparkles, Trash2 } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { formatCents } from '@/lib/formatCurrency';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';
import { Button } from '@/components/ui/Button';

interface AdminCustomer {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  total_orders: number;
  total_spent_cents: number;
  created_at: string;
  customer_addresses: Array<{
    street_address: string;
    city: string;
    state: string;
    zip_code: string;
  }>;
}

interface DropClubSubscriber {
  id: string;
  email: string;
  source: string;
  created_at: string;
}

interface ActiveProductItem {
  id: string;
  name: string;
  sku: string;
  priceCents: number;
}

interface ActiveDiscountItem {
  id: string;
  code: string;
  description: string | null;
}

export function CustomersTab() {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const at = ADMIN_TRANSLATIONS[language];
  const locale = language === 'es' ? 'es-MX' : 'en-US';
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [subscribers, setSubscribers] = useState<DropClubSubscriber[]>([]);
  const [activeProducts, setActiveProducts] = useState<ActiveProductItem[]>([]);
  const [activeDiscounts, setActiveDiscounts] = useState<ActiveDiscountItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Array<Record<string, unknown>>>([]);

  // Drop Broadcast Composer
  const [subject, setSubject] = useState(at.customers.dropClub.subjectDefault);
  const [headline, setHeadline] = useState(at.customers.dropClub.headlineDefault);
  const [message, setMessage] = useState(at.customers.dropClub.messageDefault);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState(at.customers.dropClub.ctaDefault);
  const [ctaUrl, setCtaUrl] = useState('https://www.afehats.com/#catalog');
  const [previewEmail, setPreviewEmail] = useState('afehats01@gmail.com');
  const [sendingPreview, setSendingPreview] = useState(false);
  const [sendingBlast, setSendingBlast] = useState(false);

  const loadCustomers = useCallback(async () => {
    const qs = new URLSearchParams({ resource: 'customers' });
    if (search.trim()) qs.set('q', search.trim());
    if (selectedId) qs.set('customerId', selectedId);

    const res = await adminFetch<{
      customers: AdminCustomer[];
      orders: Array<Record<string, unknown>>;
      subscribers?: DropClubSubscriber[];
      activeProducts?: ActiveProductItem[];
      activeDiscounts?: ActiveDiscountItem[];
    }>(`/api/admin/manage?${qs.toString()}`);

    setCustomers(res.customers);
    if (selectedId) setCustomerOrders(res.orders);
    if (res.subscribers) setSubscribers(res.subscribers);
    if (res.activeProducts) setActiveProducts(res.activeProducts);
    if (res.activeDiscounts) setActiveDiscounts(res.activeDiscounts);
  }, [search, selectedId]);

  useEffect(() => {
    loadCustomers().catch(() => {});
  }, [loadCustomers]);

  const toggleProduct = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : prev.length >= 6
          ? prev
          : [...prev, productId]
    );
  };

  const handleRemoveSubscriber = async (sub: DropClubSubscriber) => {
    if (!window.confirm(at.customers.dropClub.confirmRemove(sub.email))) return;
    await adminFetch(`/api/admin/manage?resource=subscriber&id=${encodeURIComponent(sub.id)}`, {
      method: 'DELETE',
    });
    setSubscribers((prev) => prev.filter((s) => s.id !== sub.id));
    showToast({ type: 'info', title: at.customers.dropClub.removedToast });
  };

  const handleExportSubscribersCsv = () => {
    const header = 'email,source,created_at';
    const rows = subscribers.map(
      (s) =>
        `"${s.email.replace(/"/g, '""')}","${(s.source || '').replace(/"/g, '""')}","${s.created_at}"`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vip-drop-club-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sendBroadcast = async (testOnlyEmail?: string) => {
    const res = await adminFetch<{
      testOnly: boolean;
      sentCount: number;
      failedCount: number;
      totalRecipients: number;
    }>('/api/admin/manage?resource=drop-broadcast', {
      method: 'POST',
      body: JSON.stringify({
        subject,
        headline,
        message,
        ctaLabel,
        ctaUrl,
        promoCode: promoCode || null,
        productIds: selectedProductIds,
        testOnlyEmail: testOnlyEmail || null,
      }),
    });
    return res;
  };

  const handleSendPreview = async () => {
    if (!previewEmail.trim()) return;
    setSendingPreview(true);
    try {
      await sendBroadcast(previewEmail.trim());
      showToast({
        type: 'success',
        title: at.customers.dropClub.previewSentTitle,
        description: at.customers.dropClub.previewSentDesc(previewEmail.trim()),
      });
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.customers.dropClub.blastErrorTitle,
        description: err instanceof Error ? err.message : 'Resend request failed.',
      });
    } finally {
      setSendingPreview(false);
    }
  };

  const handleSendAll = async (e: FormEvent) => {
    e.preventDefault();
    if (subscribers.length === 0) return;
    if (!window.confirm(at.customers.dropClub.confirmSendAll(subscribers.length))) return;

    setSendingBlast(true);
    try {
      const res = await sendBroadcast();
      showToast({
        type: 'success',
        title: at.customers.dropClub.blastSentTitle,
        description: at.customers.dropClub.blastSentDesc(res.sentCount, res.totalRecipients),
      });
    } catch (err) {
      showToast({
        type: 'warning',
        title: at.customers.dropClub.blastErrorTitle,
        description: err instanceof Error ? err.message : 'Resend broadcast failed.',
      });
    } finally {
      setSendingBlast(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text-primary)]">{at.customers.heading}</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          {at.customers.subtitle}
        </p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={at.customers.searchPlaceholder}
        className="h-10 w-full max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-7">
          {customers.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">{at.customers.empty}</p>
          ) : (
            customers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-[2px] border p-4 text-left cursor-pointer ${
                  selectedId === c.id
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-metallic)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-[var(--color-text-primary)]">
                    {c.first_name} {c.last_name}
                  </span>
                  <span className="font-semibold text-sm">{formatCents(c.total_spent_cents)}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  {c.email} · {c.phone || at.customers.noPhone} · {at.customers.orderCount(c.total_orders)}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-5">
          {!selectedId ? (
            <p className="text-xs text-[var(--color-text-secondary)]">
              {at.customers.selectPrompt}
            </p>
          ) : (
            <div className="space-y-4">
              <h3 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
                {at.customers.purchaseHistory}
              </h3>
              {customerOrders.length === 0 ? (
                <p className="text-xs text-[var(--color-text-secondary)]">{at.customers.noOrdersFound}</p>
              ) : (
                <ul className="divide-y divide-[var(--color-border)] text-xs">
                  {customerOrders.map((o) => {
                    const statusKey = String(o.order_status);
                    const statusLabel = at.common.statusLabels[statusKey] ?? statusKey.toUpperCase();
                    return (
                      <li key={String(o.id)} className="flex justify-between py-2.5">
                        <div>
                          <p className="font-semibold text-[var(--color-text-primary)]">
                            {String(o.order_number)}
                          </p>
                          <p className="text-[var(--color-text-secondary)]">
                            {new Date(String(o.created_at)).toLocaleDateString(locale)} · {statusLabel}
                          </p>
                        </div>
                        <span className="font-semibold">
                          {formatCents(Number(o.total_cents ?? 0))}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* VIP Drop Club Subscribers & Resend Broadcast Launcher */}
      <div className="space-y-5 border-t border-[var(--color-border)] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-2xl text-[var(--color-text-primary)]">
              <Sparkles className="h-5 w-5 text-[var(--color-primary)]" />
              <span>{at.customers.dropClub.title}</span>
            </h3>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              {at.customers.dropClub.subtitle}
            </p>
          </div>
          <span className="rounded-[2px] border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-3 py-1 font-heading text-[11px] font-semibold tracking-[0.16em] text-[var(--color-primary)]">
            {at.customers.dropClub.countBadge(subscribers.length)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Subscriber List */}
          <div className="space-y-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
                {at.customers.dropClub.subscribersTitle}
              </h4>
              {subscribers.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportSubscribersCsv}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-metallic)] hover:border-[var(--color-primary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span>{at.customers.dropClub.exportCsv}</span>
                </button>
              )}
            </div>

            {subscribers.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--color-text-secondary)]">
                {at.customers.dropClub.emptySubscribers}
              </p>
            ) : (
              <ul className="max-h-[420px] divide-y divide-[var(--color-border)] overflow-y-auto pr-1 text-xs">
                {subscribers.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--color-text-primary)]">
                        {s.email}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-secondary)]">
                        {new Date(s.created_at).toLocaleDateString(locale)} · {s.source || 'home'}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={at.customers.dropClub.removeBtn}
                      onClick={() => handleRemoveSubscriber(s)}
                      className="rounded-[2px] border border-[var(--color-border)] p-1.5 text-[var(--color-text-secondary)] hover:border-red-500/60 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Broadcast Composer */}
          <form
            onSubmit={handleSendAll}
            className="space-y-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-7"
          >
            <h4 className="flex items-center gap-2 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
              <Mail className="h-4 w-4 text-[var(--color-primary)]" />
              <span>{at.customers.dropClub.composerTitle}</span>
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                  {at.customers.dropClub.subjectLabel}
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                  {at.customers.dropClub.headlineLabel}
                </label>
                <input
                  type="text"
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.customers.dropClub.messageLabel}
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-sm"
              />
            </div>

            {activeProducts.length > 0 && (
              <div>
                <label className="mb-1.5 block text-[11px] text-[var(--color-metallic)]">
                  {at.customers.dropClub.selectCapsLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {activeProducts.map((prod) => {
                    const selected = selectedProductIds.includes(prod.id);
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => toggleProduct(prod.id)}
                        className={`rounded-[2px] border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-text-primary)]'
                            : 'border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-secondary)] hover:border-[var(--color-metallic)]'
                        }`}
                      >
                        {prod.name} ({formatCents(prod.priceCents)})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                  {at.customers.dropClub.promoLabel}
                </label>
                <select
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
                >
                  <option value="">{at.customers.dropClub.noPromoOption}</option>
                  {activeDiscounts.map((d) => (
                    <option key={d.id} value={d.code}>
                      {d.code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                  {at.customers.dropClub.ctaLabelField}
                </label>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                  {at.customers.dropClub.ctaUrlField}
                </label>
                <input
                  type="text"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[var(--color-border)] pt-4">
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                    {at.customers.dropClub.previewEmailLabel}
                  </label>
                  <input
                    type="email"
                    value={previewEmail}
                    onChange={(e) => setPreviewEmail(e.target.value)}
                    className="h-9 w-56 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={sendingPreview}
                  onClick={handleSendPreview}
                >
                  {sendingPreview
                    ? at.customers.dropClub.sendingPreviewBtn
                    : at.customers.dropClub.sendPreviewBtn}
                </Button>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={sendingBlast || subscribers.length === 0}
              >
                <Send className="mr-1.5 h-3.5 w-3.5" />
                {sendingBlast
                  ? at.customers.dropClub.sendingAllBtn
                  : at.customers.dropClub.sendAllBtn(subscribers.length)}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
