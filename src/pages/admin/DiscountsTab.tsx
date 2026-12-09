import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';
import { formatCents } from '@/lib/formatCurrency';
import { Button } from '@/components/ui/Button';

interface AdminDiscount {
  id: string;
  code: string;
  description: string | null;
  type: 'percentage' | 'fixed_amount' | 'free_shipping';
  value: number;
  min_subtotal_cents: number;
  max_uses: number | null;
  uses_count: number;
  starts_at: string | null;
  expires_at: string | null;
  active: boolean;
}

export function DiscountsTab() {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const at = ADMIN_TRANSLATIONS[language];
  const locale = language === 'es' ? 'es-MX' : 'en-US';
  const [discounts, setDiscounts] = useState<AdminDiscount[]>([]);
  const [form, setForm] = useState({
    code: '',
    description: '',
    type: 'percentage' as AdminDiscount['type'],
    value: '10',
    minSubtotalDollars: '0',
    maxUses: '',
    expiresAt: '',
    active: true,
  });

  const loadDiscounts = useCallback(async () => {
    const res = await adminFetch<{ discounts: AdminDiscount[] }>(
      '/api/admin/manage?resource=discounts'
    );
    setDiscounts(res.discounts);
  }, []);

  useEffect(() => {
    loadDiscounts().catch(() => {});
  }, [loadDiscounts]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const numericValue =
      form.type === 'fixed_amount'
        ? Math.round(Number(form.value || 0) * 100)
        : form.type === 'percentage'
          ? Math.min(100, Math.round(Number(form.value || 0)))
          : 0;

    await adminFetch('/api/admin/manage?resource=discounts', {
      method: 'POST',
      body: JSON.stringify({
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
        type: form.type,
        value: numericValue,
        minSubtotalCents: Math.round(Number(form.minSubtotalDollars || 0) * 100),
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        active: form.active,
      }),
    });

    showToast({ type: 'success', title: at.discounts.toastCreated });
    setForm({
      code: '',
      description: '',
      type: 'percentage',
      value: '10',
      minSubtotalDollars: '0',
      maxUses: '',
      expiresAt: '',
      active: true,
    });
    await loadDiscounts();
  };

  const handleToggleActive = async (d: AdminDiscount) => {
    await adminFetch('/api/admin/manage?resource=discounts', {
      method: 'POST',
      body: JSON.stringify({
        id: d.id,
        code: d.code,
        description: d.description,
        type: d.type,
        value: d.value,
        minSubtotalCents: d.min_subtotal_cents,
        maxUses: d.max_uses,
        startsAt: d.starts_at,
        expiresAt: d.expires_at,
        active: !d.active,
      }),
    });
    await loadDiscounts();
  };

  const handleDelete = async (id: string) => {
    await adminFetch(`/api/admin/manage?resource=discounts&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await loadDiscounts();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text-primary)]">
          {at.discounts.heading}
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          {at.discounts.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <h3 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
          {at.discounts.createTitle}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder={at.discounts.codePlaceholder}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as AdminDiscount['type'] })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          >
            <option value="percentage">{at.discounts.types.percentage}</option>
            <option value="fixed_amount">{at.discounts.types.fixed_amount}</option>
            <option value="free_shipping">{at.discounts.types.free_shipping}</option>
          </select>
          <input
            type="number"
            step={form.type === 'fixed_amount' ? '0.01' : '1'}
            disabled={form.type === 'free_shipping'}
            placeholder={
              form.type === 'fixed_amount'
                ? at.discounts.amountUsdPlaceholder
                : at.discounts.percentPlaceholder
            }
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm disabled:opacity-40"
          />
          <input
            type="number"
            step="0.01"
            placeholder={at.discounts.minSubtotalPlaceholder}
            value={form.minSubtotalDollars}
            onChange={(e) => setForm({ ...form, minSubtotalDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            placeholder={at.discounts.maxUsesPlaceholder}
            value={form.maxUses}
            onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="datetime-local"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
        </div>
        <Button type="submit" variant="primary" size="sm">
          {at.discounts.saveButton}
        </Button>
      </form>

      <div className="space-y-2.5">
        {discounts.map((d) => (
          <div
            key={d.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm"
          >
            <div>
              <p className="font-heading text-base font-semibold tracking-[0.1em]">
                {d.code}{' '}
                <span className="ml-2 text-xs text-[var(--color-primary-hover)]">
                  {d.type === 'percentage'
                    ? `${d.value}% ${at.discounts.off}`
                    : d.type === 'fixed_amount'
                      ? `${formatCents(d.value)} ${at.discounts.off}`
                      : at.discounts.freeShipping}
                </span>
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {at.discounts.minSubtotal}: {formatCents(d.min_subtotal_cents)} · {at.discounts.uses}: {d.uses_count}
                {d.max_uses ? ` / ${d.max_uses}` : ''}
                {d.expires_at ? ` · ${at.discounts.expires} ${new Date(d.expires_at).toLocaleDateString(locale)}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleActive(d)}
                className={`rounded-[2px] border px-3 py-1 font-heading text-xs tracking-[0.12em] cursor-pointer ${
                  d.active
                    ? 'border-[var(--color-primary)] text-[var(--color-primary-hover)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                }`}
              >
                {d.active ? at.common.active : at.common.paused}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(d.id)}
                aria-label={at.discounts.deleteAria(d.code)}
                className="rounded-[2px] border border-[var(--color-border)] p-1.5 text-[var(--color-text-secondary)] hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
