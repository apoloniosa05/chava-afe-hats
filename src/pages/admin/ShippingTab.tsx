import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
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
    showToast({ type: 'success', title: 'COVERAGE ZONES UPDATED' });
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
    showToast({ type: 'success', title: 'SHIPPING RULE SAVED' });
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
          MANUAL U.S. SHIPPING.
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Configure U.S. zones and shipping fees manually. No carrier APIs or auto-labels are enabled.
        </p>
      </div>

      {/* Zones Toggle */}
      <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h3 className="mb-3 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
          ENABLED U.S. DESTINATIONS
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {(
            [
              ['contiguous_us', 'Contiguous U.S. (48 + DC)'],
              ['alaska', 'Alaska (AK)'],
              ['hawaii', 'Hawaii (HI)'],
              ['us_territories', 'U.S. Territories (PR, GU, VI...)'],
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
          ADD MANUAL SHIPPING RULE
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Rule Name (e.g. Standard Ground)"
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
            <option value="flat_rate">Flat Rate</option>
            <option value="free">Free Shipping</option>
            <option value="free_over_subtotal">Free Over Subtotal</option>
            <option value="per_item">Base + Per Cap Rate</option>
            <option value="tiered_quantity">Quantity Tier Rate</option>
          </select>
          <select
            value={form.zoneType}
            onChange={(e) =>
              setForm({ ...form, zoneType: e.target.value as AdminShippingRule['zone_type'] })
            }
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          >
            <option value="contiguous_us">Contiguous U.S.</option>
            <option value="alaska">Alaska</option>
            <option value="hawaii">Hawaii</option>
            <option value="us_territories">U.S. Territories</option>
            <option value="custom_states">Specific States (CSV)</option>
          </select>
          <input
            type="number"
            step="0.01"
            placeholder="Base Rate USD"
            value={form.baseRateDollars}
            onChange={(e) => setForm({ ...form, baseRateDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Per-Item Rate USD"
            value={form.perItemRateDollars}
            onChange={(e) => setForm({ ...form, perItemRateDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Free Shipping Threshold USD"
            value={form.freeThresholdDollars}
            onChange={(e) => setForm({ ...form, freeThresholdDollars: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="number"
            placeholder="Prep Days (e.g. 2)"
            value={form.estimatedPrepDays}
            onChange={(e) => setForm({ ...form, estimatedPrepDays: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="text"
            placeholder="Delivery ETA text"
            value={form.estimatedDeliveryText}
            onChange={(e) => setForm({ ...form, estimatedDeliveryText: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
          <input
            type="text"
            placeholder="States CSV (optional e.g. CA,KS,TX)"
            value={form.statesText}
            onChange={(e) => setForm({ ...form, statesText: e.target.value })}
            className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          />
        </div>
        <Button type="submit" variant="primary" size="sm">
          SAVE SHIPPING RULE
        </Button>
      </form>

      <div className="space-y-2.5">
        {rules.length === 0 ? (
          <p className="text-xs text-[var(--color-text-secondary)]">
            No shipping rules configured yet. Checkout stays blocked until you add at least one rule.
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
                    {r.rule_type === 'free' ? 'FREE' : formatCents(r.base_rate_cents)}
                  </span>
                </p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Zone: {r.zone_type}
                  {r.states.length > 0 ? ` (${r.states.join(', ')})` : ''} · Prep:{' '}
                  {r.estimated_prep_days}d · {r.estimated_delivery_text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(r.id)}
                aria-label={`Delete ${r.name}`}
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
