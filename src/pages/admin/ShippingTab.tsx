import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Package, Trash2, Truck } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';
import { formatCents } from '@/lib/formatCurrency';
import { US_STATES } from '@/lib/usStates';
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

interface ShippoConfigForm {
  shipping_mode: 'manual' | 'shippo';
  originName: string;
  originStreet1: string;
  originStreet2: string;
  originCity: string;
  originState: string;
  originZip: string;
  originPhone: string;
  originEmail: string;
  lengthIn: string;
  widthIn: string;
  heightIn: string;
  weightOzPerCap: string;
  boxWeightOz: string;
  labelFileType: 'PDF_4x6' | 'PDF';
  freeThresholdDollars: string;
  fallbackToManual: boolean;
}

export function ShippingTab() {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const at = ADMIN_TRANSLATIONS[language];
  const [rules, setRules] = useState<AdminShippingRule[]>([]);
  const [shippoMode, setShippoMode] = useState<'test' | 'live' | 'unconfigured'>('unconfigured');
  const [zones, setZones] = useState({
    contiguous_us: true,
    alaska: false,
    hawaii: false,
    us_territories: false,
  });

  const [shippoForm, setShippoForm] = useState<ShippoConfigForm>({
    shipping_mode: 'manual',
    originName: 'CHAVA HATS x AFE HATS',
    originStreet1: '',
    originStreet2: '',
    originCity: '',
    originState: 'CA',
    originZip: '',
    originPhone: '',
    originEmail: '',
    lengthIn: '8',
    widthIn: '8',
    heightIn: '5',
    weightOzPerCap: '8',
    boxWeightOz: '4',
    labelFileType: 'PDF_4x6',
    freeThresholdDollars: '',
    fallbackToManual: true,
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
      shippingMode?: 'manual' | 'shippo';
      shippoMode?: 'test' | 'live' | 'unconfigured';
      shippoConfig?: {
        origin_address?: Record<string, unknown>;
        default_parcel?: Record<string, unknown>;
        label_file_type?: string;
        free_shipping_threshold_cents?: number | null;
        fallback_to_manual?: boolean;
      };
    }>('/api/admin/manage?resource=shipping');

    setRules(res.rules);
    if (res.shippoMode) setShippoMode(res.shippoMode);
    if (res.enabledZones) {
      setZones({
        contiguous_us: Boolean(res.enabledZones.contiguous_us),
        alaska: Boolean(res.enabledZones.alaska),
        hawaii: Boolean(res.enabledZones.hawaii),
        us_territories: Boolean(res.enabledZones.us_territories),
      });
    }

    const orig = res.shippoConfig?.origin_address ?? {};
    const parcel = res.shippoConfig?.default_parcel ?? {};
    setShippoForm({
      shipping_mode: res.shippingMode === 'shippo' ? 'shippo' : 'manual',
      originName: String(orig.name ?? 'CHAVA HATS x AFE HATS'),
      originStreet1: String(orig.street1 ?? ''),
      originStreet2: String(orig.street2 ?? ''),
      originCity: String(orig.city ?? ''),
      originState: String(orig.state ?? 'CA'),
      originZip: String(orig.zip ?? ''),
      originPhone: String(orig.phone ?? ''),
      originEmail: String(orig.email ?? ''),
      lengthIn: String(parcel.length_in ?? 8),
      widthIn: String(parcel.width_in ?? 8),
      heightIn: String(parcel.height_in ?? 5),
      weightOzPerCap: String(parcel.weight_oz_per_cap ?? 8),
      boxWeightOz: String(parcel.box_weight_oz ?? 4),
      labelFileType: res.shippoConfig?.label_file_type === 'PDF' ? 'PDF' : 'PDF_4x6',
      freeThresholdDollars:
        typeof res.shippoConfig?.free_shipping_threshold_cents === 'number'
          ? (res.shippoConfig.free_shipping_threshold_cents / 100).toFixed(2)
          : '',
      fallbackToManual: res.shippoConfig?.fallback_to_manual !== false,
    });
  }, []);

  useEffect(() => {
    loadShipping().catch(() => {});
  }, [loadShipping]);

  const handleSaveShippoConfig = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/api/admin/manage?resource=shipping-config', {
        method: 'PATCH',
        body: JSON.stringify({
          shipping_mode: shippoForm.shipping_mode,
          shippo_config: {
            origin_address: {
              name: shippoForm.originName,
              company: shippoForm.originName,
              street1: shippoForm.originStreet1,
              street2: shippoForm.originStreet2,
              city: shippoForm.originCity,
              state: shippoForm.originState,
              zip: shippoForm.originZip,
              country: 'US',
              phone: shippoForm.originPhone,
              email: shippoForm.originEmail,
            },
            default_parcel: {
              length_in: Number(shippoForm.lengthIn || 8),
              width_in: Number(shippoForm.widthIn || 8),
              height_in: Number(shippoForm.heightIn || 5),
              weight_oz_per_cap: Number(shippoForm.weightOzPerCap || 8),
              box_weight_oz: Number(shippoForm.boxWeightOz || 4),
            },
            label_file_type: shippoForm.labelFileType,
            allowed_carriers: [],
            free_shipping_threshold_cents: shippoForm.freeThresholdDollars
              ? Math.round(Number(shippoForm.freeThresholdDollars) * 100)
              : null,
            fallback_to_manual: shippoForm.fallbackToManual,
          },
        }),
      });
      showToast({ type: 'success', title: at.shipping.toasts.shippoSaved });
      await loadShipping();
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'ERROR',
        description: err instanceof Error ? err.message : 'Unable to save Shippo configuration.',
      });
    }
  };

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl text-[var(--color-text-primary)]">
            {at.shipping.heading}
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {at.shipping.subtitle}
          </p>
        </div>
        <span
          className={`rounded-[2px] border px-3 py-1 font-heading text-[11px] tracking-[0.14em] ${
            shippoMode === 'live'
              ? 'border-emerald-500/60 text-emerald-300'
              : shippoMode === 'test'
                ? 'border-[var(--color-primary)]/60 text-[var(--color-primary-hover)]'
                : 'border-[var(--color-border)] text-[var(--color-metallic)]'
          }`}
        >
          {at.shipping.shippoModeBadge[shippoMode]}
        </span>
      </div>

      {/* Shippo vs Manual Mode & Origin Config */}
      <form
        onSubmit={handleSaveShippoConfig}
        className="space-y-5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <h3 className="flex items-center gap-2 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
          <Truck className="h-4 w-4 text-[var(--color-primary)]" />
          <span>{at.shipping.modeCardTitle}</span>
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label
            className={`flex items-start gap-3 rounded-[2px] border p-4 cursor-pointer ${
              shippoForm.shipping_mode === 'manual'
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                : 'border-[var(--color-border)] bg-[var(--color-background)]'
            }`}
          >
            <input
              type="radio"
              name="shipping_mode"
              checked={shippoForm.shipping_mode === 'manual'}
              onChange={() => setShippoForm({ ...shippoForm, shipping_mode: 'manual' })}
              className="mt-1 accent-[var(--color-primary)]"
            />
            <div>
              <p className="font-heading text-xs font-semibold tracking-[0.12em]">
                {at.shipping.modeManualTitle}
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                {at.shipping.modeManualDesc}
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 rounded-[2px] border p-4 cursor-pointer ${
              shippoForm.shipping_mode === 'shippo'
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                : 'border-[var(--color-border)] bg-[var(--color-background)]'
            }`}
          >
            <input
              type="radio"
              name="shipping_mode"
              checked={shippoForm.shipping_mode === 'shippo'}
              onChange={() => setShippoForm({ ...shippoForm, shipping_mode: 'shippo' })}
              className="mt-1 accent-[var(--color-primary)]"
            />
            <div>
              <p className="font-heading text-xs font-semibold tracking-[0.12em]">
                {at.shipping.modeShippoTitle}
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                {at.shipping.modeShippoDesc}
              </p>
            </div>
          </label>
        </div>

        <div className="border-t border-[var(--color-border)] pt-4">
          <h4 className="mb-3 flex items-center gap-2 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
            <Package className="h-4 w-4 text-[var(--color-primary)]" />
            <span>{at.shipping.originHeading}</span>
          </h4>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originNameLabel}
              </label>
              <input
                type="text"
                required
                value={shippoForm.originName}
                onChange={(e) => setShippoForm({ ...shippoForm, originName: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originStreetLabel}
              </label>
              <input
                type="text"
                value={shippoForm.originStreet1}
                onChange={(e) => setShippoForm({ ...shippoForm, originStreet1: e.target.value })}
                placeholder="123 Main St"
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originAptLabel}
              </label>
              <input
                type="text"
                value={shippoForm.originStreet2}
                onChange={(e) => setShippoForm({ ...shippoForm, originStreet2: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originCityLabel}
              </label>
              <input
                type="text"
                value={shippoForm.originCity}
                onChange={(e) => setShippoForm({ ...shippoForm, originCity: e.target.value })}
                placeholder="Los Angeles"
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originStateLabel}
              </label>
              <select
                value={shippoForm.originState}
                onChange={(e) => setShippoForm({ ...shippoForm, originState: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              >
                {US_STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originZipLabel}
              </label>
              <input
                type="text"
                value={shippoForm.originZip}
                onChange={(e) => setShippoForm({ ...shippoForm, originZip: e.target.value })}
                placeholder="90001"
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originPhoneLabel}
              </label>
              <input
                type="text"
                value={shippoForm.originPhone}
                onChange={(e) => setShippoForm({ ...shippoForm, originPhone: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.originEmailLabel}
              </label>
              <input
                type="email"
                value={shippoForm.originEmail}
                onChange={(e) => setShippoForm({ ...shippoForm, originEmail: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.freeThresholdLabel}
              </label>
              <input
                type="number"
                step="0.01"
                value={shippoForm.freeThresholdDollars}
                onChange={(e) => setShippoForm({ ...shippoForm, freeThresholdDollars: e.target.value })}
                placeholder="150.00"
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.parcelLengthLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={shippoForm.lengthIn}
                onChange={(e) => setShippoForm({ ...shippoForm, lengthIn: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.parcelWidthLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={shippoForm.widthIn}
                onChange={(e) => setShippoForm({ ...shippoForm, widthIn: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.parcelHeightLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={shippoForm.heightIn}
                onChange={(e) => setShippoForm({ ...shippoForm, heightIn: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.parcelWeightPerCapLabel}
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={shippoForm.weightOzPerCap}
                onChange={(e) => setShippoForm({ ...shippoForm, weightOzPerCap: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.parcelBoxWeightLabel}
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={shippoForm.boxWeightOz}
                onChange={(e) => setShippoForm({ ...shippoForm, boxWeightOz: e.target.value })}
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
                {at.shipping.labelFormatLabel}
              </label>
              <select
                value={shippoForm.labelFileType}
                onChange={(e) =>
                  setShippoForm({ ...shippoForm, labelFileType: e.target.value as 'PDF_4x6' | 'PDF' })
                }
                className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              >
                <option value="PDF_4x6">4×6 Thermal PDF</option>
                <option value="PDF">Letter 8.5×11 PDF</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs text-[var(--color-metallic)] cursor-pointer">
              <input
                type="checkbox"
                checked={shippoForm.fallbackToManual}
                onChange={(e) => setShippoForm({ ...shippoForm, fallbackToManual: e.target.checked })}
                className="accent-[var(--color-primary)]"
              />
              <span>{at.shipping.fallbackLabel}</span>
            </label>

            <Button type="submit" variant="primary" size="sm">
              {at.shipping.saveShippoConfigBtn}
            </Button>
          </div>
        </div>
      </form>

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
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.ruleNameLabel}
            </label>
            <input
              type="text"
              required
              placeholder={at.shipping.ruleNamePlaceholder}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.ruleTypeLabel}
            </label>
            <select
              value={form.ruleType}
              onChange={(e) =>
                setForm({ ...form, ruleType: e.target.value as AdminShippingRule['rule_type'] })
              }
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            >
              <option value="flat_rate">{at.shipping.ruleTypes.flat_rate}</option>
              <option value="free">{at.shipping.ruleTypes.free}</option>
              <option value="free_over_subtotal">{at.shipping.ruleTypes.free_over_subtotal}</option>
              <option value="per_item">{at.shipping.ruleTypes.per_item}</option>
              <option value="tiered_quantity">{at.shipping.ruleTypes.tiered_quantity}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.zoneTypeLabel}
            </label>
            <select
              value={form.zoneType}
              onChange={(e) =>
                setForm({ ...form, zoneType: e.target.value as AdminShippingRule['zone_type'] })
              }
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            >
              <option value="contiguous_us">{at.shipping.zoneTypes.contiguous_us}</option>
              <option value="alaska">{at.shipping.zoneTypes.alaska}</option>
              <option value="hawaii">{at.shipping.zoneTypes.hawaii}</option>
              <option value="us_territories">{at.shipping.zoneTypes.us_territories}</option>
              <option value="custom_states">{at.shipping.zoneTypes.custom_states}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.baseRateLabel}
            </label>
            <input
              type="number"
              step="0.01"
              placeholder={at.shipping.baseRatePlaceholder}
              value={form.baseRateDollars}
              onChange={(e) => setForm({ ...form, baseRateDollars: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.perItemRateLabel}
            </label>
            <input
              type="number"
              step="0.01"
              placeholder={at.shipping.perItemRatePlaceholder}
              value={form.perItemRateDollars}
              onChange={(e) => setForm({ ...form, perItemRateDollars: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.freeThresholdRuleLabel}
            </label>
            <input
              type="number"
              step="0.01"
              placeholder={at.shipping.freeThresholdPlaceholder}
              value={form.freeThresholdDollars}
              onChange={(e) => setForm({ ...form, freeThresholdDollars: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.prepDaysLabel}
            </label>
            <input
              type="number"
              placeholder={at.shipping.prepDaysPlaceholder}
              value={form.estimatedPrepDays}
              onChange={(e) => setForm({ ...form, estimatedPrepDays: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.etaLabel}
            </label>
            <input
              type="text"
              placeholder={at.shipping.etaPlaceholder}
              value={form.estimatedDeliveryText}
              onChange={(e) => setForm({ ...form, estimatedDeliveryText: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--color-metallic)]">
              {at.shipping.statesLabel}
            </label>
            <input
              type="text"
              placeholder={at.shipping.statesPlaceholder}
              value={form.statesText}
              onChange={(e) => setForm({ ...form, statesText: e.target.value })}
              className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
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
