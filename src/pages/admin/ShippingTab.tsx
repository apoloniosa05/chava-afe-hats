import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';
import { formatCents } from '@/lib/formatCurrency';
import { Button } from '@/components/ui/Button';

interface AdminShippingRule {
  id: string;
  name: string;
  rule_type: 'flat_rate' | 'free' | 'free_over_subtotal' | 'per_item' | 'tiered_quantity';
  base_rate_cents: number;
  per_item_rate_cents: number;
  free_threshold_cents: number | null;
  min_quantity: number;
  max_quantity: number | null;
  zone_type: 'contiguous_us' | 'alaska' | 'hawaii' | 'us_territories' | 'custom_states';
  states: string[];
  estimated_prep_days: number;
  estimated_delivery_text: string;
  priority: number;
  active: boolean;
}

export function ShippingTab() {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const at = ADMIN_TRANSLATIONS[language];
  const [rules, setRules] = useState<AdminShippingRule[]>([]);
  const [zones, setZones] = useState({
    contiguous_us: true,
    alaska: false,
    hawaii: false,
    us_territories: false,
  });

  const [form, setForm] = useState({
    name: '',
    ruleType: 'flat_rate' as AdminShippingRule['rule_type'],
    baseRateDollars: '0.00',
    perItemRateDollars: '0.00',
    freeThresholdDollars: '',
    minQuantity: '1',
    maxQuantity: '',
    zoneType: 'contiguous_us' as AdminShippingRule['zone_type'],
    statesText: '',
    estimatedPrepDays: '2',
    estimatedDeliveryText: '3–7 business days after dispatch',
    priority: '10',
  });

  useEffect(() => {
    setForm((prev) => {
      if (
        prev.estimatedDeliveryText === ADMIN_TRANSLATIONS.en.shipping.defaultEtaText ||
        prev.estimatedDeliveryText === ADMIN_TRANSLATIONS.es.shipping.defaultEtaText
      ) {
        return { ...prev, estimatedDeliveryText: at.shipping.defaultEtaText };
      }
      return prev;
    });
  }, [at.shipping.defaultEtaText]);

  const loadShipping = useCallback(async () => {
    const res = await adminFetch<{
      rules: AdminShippingRule[];
      enabledZones: typeof zones;
    }>('/api/admin/manage?resource=shipping');
    setRules(res.rules);
    if (res.enabledZones) {
      setZones({
        contiguous_us: Boolean(res.enabledZones.contiguous_us),
        alaska: Boolean(res.enabledZones.alaska),
        hawaii: Boolean(res.enabledZones.hawaii),
        us_territories: Boolean(res.enabledZones.us_territories),
      });
    }
  }, []);

  useEffect(() => {
    loadShipping().catch(() => {});
  }, [loadShipping]);

  const handleToggleZone = async (key: keyof typeof zones) => {
    const next = { ...zones, [key]: !zones[key] };
    setZones(next);
    await adminFetch('/api/admin/manage?resource=shipping-zones', {
      method: 'PATCH',
      body: JSON.stringify({ enabled_zones: next }),
    });
    showToast({ type: 'success', title: at.shipping.toasts.zonesUpdated });
  };

  const handleCreateRule = async (e: FormEvent) => {
    e.preventDefault();
    const states = form.statesText
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    await adminFetch('/api/admin/manage?resource=shipping', {
      method: 'POST',
      body: JSON.stringify({
        name: form.name,
        ruleType: form.ruleType,
        baseRateCents: Math.round(Number(form.baseRateDollars || 0) * 100),
        perItemRateCents: Math.round(Number(form.perItemRateDollars || 0) * 100),
        freeThresholdCents: form.freeThresholdDollars
          ? Math.round(Number(form.freeThresholdDollars) * 100)
          : null,
        minQuantity: Number(form.minQuantity || 1),
        maxQuantity: form.maxQuantity ? Number(form.maxQuantity) : null,
        zoneType: form.zoneType,
        states,
        estimatedPrepDays: Number(form.estimatedPrepDays || 2),
        estimatedDeliveryText: form.estimatedDeliveryText,
        priority: Number(form.priority || 10),
        active: true,
      }),
    });
    showToast({ type: 'success', title: at.shipping.toasts.ruleSaved });
    setForm((prev) => ({ ...prev, name: '', statesText: '' }));
    await loadShipping();
  };

  const handleDelete = async (id: string) => {
    await adminFetch(`/api/admin/manage?resource=shipping&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await loadShipping();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text-primary)]">
          {at.shipping.heading}
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          {at.shipping.subtitle}
        </p>
      </div>

      {/* Zones Toggle */}
      <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h3 className="mb-3 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
          {at.shipping.enabledDestinations}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {(
            [
              ['contiguous_us', at.shipping.zoneCheckboxes.contiguous_us],
              ['alaska', at.shipping.zoneCheckboxes.alaska],
              ['hawaii', at.shipping.zoneCheckboxes.hawaii],
              ['us_territories', at.shipping.zoneCheckboxes.us_territories],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2.5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={zones[key]}
                onChange={() => handleToggleZone(key)}
                className="accent-[var(--color-primary)]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Rule Creator */}
      <form
        onSubmit={handleCreateRule}
        className="space-y-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <h3 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
          {at.shipping.addRuleTitle}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder={at.shipping.ruleNamePlaceholder}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <select
            value={form.ruleType}
            onChange={(e) =>
              setForm({ ...form, ruleType: e.target.value as AdminShippingRule['rule_type'] })
            }
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          >
            <option value="flat_rate">{at.shipping.ruleTypes.flat_rate}</option>
            <option value="free">{at.shipping.ruleTypes.free}</option>
            <option value="free_over_subtotal">{at.shipping.ruleTypes.free_over_subtotal}</option>
            <option value="per_item">{at.shipping.ruleTypes.per_item}</option>
            <option value="tiered_quantity">{at.shipping.ruleTypes.tiered_quantity}</option>
          </select>
          <select
            value={form.zoneType}
            onChange={(e) =>
              setForm({ ...form, zoneType: e.target.value as AdminShippingRule['zone_type'] })
            }
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          >
            <option value="contiguous_us">{at.shipping.zoneTypes.contiguous_us}</option>
            <option value="alaska">{at.shipping.zoneTypes.alaska}</option>
            <option value="hawaii">{at.shipping.zoneTypes.hawaii}</option>
            <option value="us_territories">{at.shipping.zoneTypes.us_territories}</option>
            <option value="custom_states">{at.shipping.zoneTypes.custom_states}</option>
          </select>
          <input
            type="number"
            step="0.01"
            placeholder={at.shipping.baseRatePlaceholder}
            value={form.baseRateDollars}
            onChange={(e) => setForm({ ...form, baseRateDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            placeholder={at.shipping.perItemRatePlaceholder}
            value={form.perItemRateDollars}
            onChange={(e) => setForm({ ...form, perItemRateDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            placeholder={at.shipping.freeThresholdPlaceholder}
            value={form.freeThresholdDollars}
            onChange={(e) => setForm({ ...form, freeThresholdDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            placeholder={at.shipping.prepDaysPlaceholder}
            value={form.estimatedPrepDays}
            onChange={(e) => setForm({ ...form, estimatedPrepDays: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="text"
            placeholder={at.shipping.etaPlaceholder}
            value={form.estimatedDeliveryText}
            onChange={(e) => setForm({ ...form, estimatedDeliveryText: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="text"
            placeholder={at.shipping.statesPlaceholder}
            value={form.statesText}
            onChange={(e) => setForm({ ...form, statesText: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
        </div>
        <Button type="submit" variant="primary" size="sm">
          {at.shipping.saveRuleButton}
        </Button>
      </form>

      <div className="space-y-2.5">
        {rules.length === 0 ? (
          <p className="text-xs text-[var(--color-text-secondary)]">
            {at.shipping.noRulesWarning}
          </p>
        ) : (
          rules.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm"
            >
              <div>
                <p className="font-semibold">
                  {r.name} ·{' '}
                  <span className="text-[var(--color-primary-hover)]">
                    {r.rule_type === 'free' ? at.shipping.free : formatCents(r.base_rate_cents)}
                  </span>
                </p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {at.shipping.zonePrefix}: {at.common.zoneLabels[r.zone_type] ?? r.zone_type}
                  {r.states.length > 0 ? ` (${r.states.join(', ')})` : ''} · {at.shipping.prepPrefix}:{' '}
                  {r.estimated_prep_days}
                  {at.shipping.daysShort} · {r.estimated_delivery_text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(r.id)}
                aria-label={at.shipping.deleteAria(r.name)}
                className="rounded-[2px] border border-[var(--color-border)] p-1.5 text-[var(--color-text-secondary)] hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
