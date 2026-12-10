import { getServerEnv } from './env.js';

export interface ShippoOriginAddress {
  name: string;
  company: string;
  street1: string;
  street2: string;
  city: string;
  state: string;
  zip: string;
  country: 'US';
  phone: string;
  email: string;
}

export interface ShippoParcelConfig {
  length_in: number;
  width_in: number;
  height_in: number;
  weight_oz_per_cap: number;
  box_weight_oz: number;
}

export interface ShippoConfig {
  origin_address: ShippoOriginAddress;
  default_parcel: ShippoParcelConfig;
  label_file_type: 'PDF_4x6' | 'PDF';
  allowed_carriers: string[];
  free_shipping_threshold_cents: number | null;
  fallback_to_manual: boolean;
}

export interface ShippoRateOption {
  rateId: string;
  shipmentId: string;
  carrier: string;
  serviceName: string;
  serviceToken: string;
  amountCents: number;
  currency: 'USD';
  estimatedDays: number | null;
  durationTerms: string | null;
}

export interface ShippoLabelResult {
  transactionId: string;
  rateId: string;
  trackingNumber: string;
  trackingUrl: string | null;
  labelUrl: string;
  trackingStatus: string | null;
  carrier: string;
  serviceName: string;
  amountCents: number | null;
}

export const DEFAULT_SHIPPO_CONFIG: ShippoConfig = {
  origin_address: {
    name: 'CHAVA HATS x AFE HATS',
    company: 'CHAVA HATS x AFE HATS',
    street1: '',
    street2: '',
    city: '',
    state: 'CA',
    zip: '',
    country: 'US',
    phone: '',
    email: '',
  },
  default_parcel: {
    length_in: 8,
    width_in: 8,
    height_in: 5,
    weight_oz_per_cap: 8,
    box_weight_oz: 4,
  },
  label_file_type: 'PDF_4x6',
  allowed_carriers: [],
  free_shipping_threshold_cents: null,
  fallback_to_manual: true,
};

export function normalizeShippoConfig(raw: unknown): ShippoConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const orig = (
    obj.origin_address && typeof obj.origin_address === 'object' ? obj.origin_address : {}
  ) as Record<string, unknown>;
  const parcel = (
    obj.default_parcel && typeof obj.default_parcel === 'object' ? obj.default_parcel : {}
  ) as Record<string, unknown>;

  const numOr = (val: unknown, fallback: number, min: number, max: number): number => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  const rawThreshold = obj.free_shipping_threshold_cents;
  const threshold =
    rawThreshold === null || rawThreshold === undefined || rawThreshold === ''
      ? null
      : Number.isFinite(Number(rawThreshold)) && Number(rawThreshold) >= 0
        ? Math.round(Number(rawThreshold))
        : null;

  return {
    origin_address: {
      name: String(orig.name ?? DEFAULT_SHIPPO_CONFIG.origin_address.name).trim(),
      company: String(orig.company ?? DEFAULT_SHIPPO_CONFIG.origin_address.company).trim(),
      street1: String(orig.street1 ?? '').trim(),
      street2: String(orig.street2 ?? '').trim(),
      city: String(orig.city ?? '').trim(),
      state: String(orig.state ?? 'CA')
        .trim()
        .toUpperCase()
        .slice(0, 2),
      zip: String(orig.zip ?? '').trim(),
      country: 'US',
      phone: String(orig.phone ?? '').trim(),
      email: String(orig.email ?? '').trim(),
    },
    default_parcel: {
      length_in: numOr(parcel.length_in, 8, 1, 100),
      width_in: numOr(parcel.width_in, 8, 1, 100),
      height_in: numOr(parcel.height_in, 5, 1, 100),
      weight_oz_per_cap: numOr(parcel.weight_oz_per_cap, 8, 1, 500),
      box_weight_oz: numOr(parcel.box_weight_oz, 4, 0, 500),
    },
    label_file_type: obj.label_file_type === 'PDF' ? 'PDF' : 'PDF_4x6',
    allowed_carriers: Array.isArray(obj.allowed_carriers)
      ? obj.allowed_carriers.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
      : [],
    free_shipping_threshold_cents: threshold,
    fallback_to_manual: obj.fallback_to_manual !== false,
  };
}

export function hasValidShippoOrigin(config: ShippoConfig): boolean {
  const o = config.origin_address;
  return Boolean(
    o.name &&
      o.street1.length >= 3 &&
      o.city.length >= 2 &&
      /^[A-Z]{2}$/.test(o.state) &&
      /^\d{5}(-\d{4})?$/.test(o.zip)
  );
}

export function computeCapParcel(
  itemCount: number,
  parcelCfg: ShippoParcelConfig,
  override?: Partial<{ lengthIn: number; widthIn: number; heightIn: number; weightOz: number }>
): { length: string; width: string; height: string; distance_unit: 'in'; weight: string; mass_unit: 'oz' } {
  const qty = Math.max(1, Math.round(itemCount));
  // Standard single-box dimensions expand moderately when packing > 2 caps together
  const extraHeight = qty > 2 ? Math.min(8, Math.ceil((qty - 2) / 2) * 2) : 0;
  const length = override?.lengthIn ?? parcelCfg.length_in;
  const width = override?.widthIn ?? parcelCfg.width_in;
  const height = override?.heightIn ?? parcelCfg.height_in + extraHeight;
  const weight =
    override?.weightOz ?? Math.max(1, parcelCfg.box_weight_oz + qty * parcelCfg.weight_oz_per_cap);

  return {
    length: String(Number(length.toFixed(2))),
    width: String(Number(width.toFixed(2))),
    height: String(Number(height.toFixed(2))),
    distance_unit: 'in',
    weight: String(Number(weight.toFixed(2))),
    mass_unit: 'oz',
  };
}

async function shippoRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: Record<string, unknown>; apiKey?: string } = {}
): Promise<T> {
  const env = getServerEnv();
  const key = options.apiKey?.trim() || env.shippoApiKey;
  if (!key) {
    throw new Error('SHIPPO_API_KEY is not configured.');
  }

  const res = await fetch(`https://api.goshippo.com${path}`, {
    method: options.method ?? 'GET',
    headers: {
      Authorization: `ShippoToken ${key}`,
      'Content-Type': 'application/json',
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail =
      typeof data.detail === 'string'
        ? data.detail
        : Array.isArray(data.messages) && data.messages[0]
          ? JSON.stringify(data.messages[0])
          : JSON.stringify(data);
    throw new Error(`Shippo API error (${res.status}): ${detail}`);
  }

  return data as T;
}

export async function fetchShippoRates(params: {
  config: ShippoConfig;
  destination: {
    name?: string;
    street1?: string;
    street2?: string;
    city?: string;
    state: string;
    zip: string;
    phone?: string;
    email?: string;
  };
  itemCount: number;
  parcelOverride?: Partial<{ lengthIn: number; widthIn: number; heightIn: number; weightOz: number }>;
  apiKey?: string;
}): Promise<{
  shipmentId: string;
  rates: ShippoRateOption[];
  parcel: ReturnType<typeof computeCapParcel>;
}> {
  const orig = params.config.origin_address;
  const parcel = computeCapParcel(params.itemCount, params.config.default_parcel, params.parcelOverride);

  const shipmentPayload = {
    address_from: {
      name: orig.name || 'CHAVA HATS x AFE HATS',
      company: orig.company || orig.name || 'CHAVA HATS x AFE HATS',
      street1: orig.street1,
      ...(orig.street2 ? { street2: orig.street2 } : {}),
      city: orig.city,
      state: orig.state,
      zip: orig.zip,
      country: 'US',
      ...(orig.phone ? { phone: orig.phone } : {}),
      ...(orig.email ? { email: orig.email } : {}),
    },
    address_to: {
      name: params.destination.name?.trim() || 'Valued Customer',
      street1: params.destination.street1?.trim() || '100 Main St',
      ...(params.destination.street2?.trim() ? { street2: params.destination.street2.trim() } : {}),
      city: params.destination.city?.trim() || 'Los Angeles',
      state: params.destination.state.trim().toUpperCase(),
      zip: params.destination.zip.trim(),
      country: 'US',
      ...(params.destination.phone ? { phone: params.destination.phone } : {}),
      ...(params.destination.email ? { email: params.destination.email } : {}),
    },
    parcels: [parcel],
    async: false,
  };

  interface RawShippoRate {
    object_id?: string;
    provider?: string;
    amount?: string;
    currency?: string;
    estimated_days?: number | null;
    duration_terms?: string | null;
    servicelevel?: { name?: string; token?: string };
  }

  const raw = await shippoRequest<{
    object_id?: string;
    rates?: RawShippoRate[];
  }>('/shipments', {
    method: 'POST',
    body: shipmentPayload,
    apiKey: params.apiKey,
  });

  const shipmentId = String(raw.object_id ?? '');
  const allowed = params.config.allowed_carriers.map((c) => c.toLowerCase());

  const rates: ShippoRateOption[] = (raw.rates ?? [])
    .filter((r) => {
      if (!r.object_id || !r.amount) return false;
      if ((r.currency ?? 'USD').toUpperCase() !== 'USD') return false;
      if (allowed.length > 0) {
        const provider = String(r.provider ?? '').toLowerCase();
        if (!allowed.some((a) => provider.includes(a))) return false;
      }
      return true;
    })
    .map((r) => ({
      rateId: String(r.object_id),
      shipmentId,
      carrier: String(r.provider ?? 'USPS'),
      serviceName: String(r.servicelevel?.name ?? r.provider ?? 'Standard Shipping'),
      serviceToken: String(r.servicelevel?.token ?? ''),
      amountCents: Math.max(0, Math.round(Number(r.amount) * 100)),
      currency: 'USD' as const,
      estimatedDays: typeof r.estimated_days === 'number' ? r.estimated_days : null,
      durationTerms: r.duration_terms ? String(r.duration_terms) : null,
    }))
    .sort((a, b) => a.amountCents - b.amountCents);

  return { shipmentId, rates, parcel };
}

export async function purchaseShippoLabel(params: {
  rateId: string;
  labelFileType?: 'PDF_4x6' | 'PDF';
  metadata?: string;
  apiKey?: string;
}): Promise<ShippoLabelResult> {
  const raw = await shippoRequest<{
    object_id?: string;
    status?: string;
    tracking_number?: string;
    tracking_url_provider?: string | null;
    label_url?: string | null;
    tracking_status?: string | null;
    rate?: string | { object_id?: string; amount?: string; provider?: string; servicelevel?: { name?: string } };
    messages?: Array<{ text?: string }>;
  }>('/transactions', {
    method: 'POST',
    body: {
      rate: params.rateId,
      label_file_type: params.labelFileType ?? 'PDF_4x6',
      async: false,
      ...(params.metadata ? { metadata: params.metadata } : {}),
    },
    apiKey: params.apiKey,
  });

  if (raw.status !== 'SUCCESS' || !raw.tracking_number || !raw.label_url) {
    const errText =
      raw.messages?.map((m) => m.text).filter(Boolean).join('; ') ||
      `Shippo transaction failed (status: ${String(raw.status ?? 'UNKNOWN')})`;
    throw new Error(errText);
  }

  const rateObj = typeof raw.rate === 'object' && raw.rate ? raw.rate : null;

  return {
    transactionId: String(raw.object_id ?? ''),
    rateId: rateObj?.object_id ? String(rateObj.object_id) : params.rateId,
    trackingNumber: String(raw.tracking_number),
    trackingUrl: raw.tracking_url_provider ? String(raw.tracking_url_provider) : null,
    labelUrl: String(raw.label_url),
    trackingStatus: raw.tracking_status ? String(raw.tracking_status) : 'PRE_TRANSIT',
    carrier: rateObj?.provider ? String(rateObj.provider) : 'Carrier',
    serviceName: rateObj?.servicelevel?.name ? String(rateObj.servicelevel.name) : '',
    amountCents: rateObj?.amount ? Math.round(Number(rateObj.amount) * 100) : null,
  };
}

export async function refundShippoTransaction(
  transactionId: string,
  apiKey?: string
): Promise<{ objectId: string; status: string }> {
  const raw = await shippoRequest<{ object_id?: string; status?: string }>('/refunds', {
    method: 'POST',
    body: {
      transaction: transactionId,
      async: false,
    },
    apiKey,
  });

  return {
    objectId: String(raw.object_id ?? ''),
    status: String(raw.status ?? 'PENDING'),
  };
}

export function mapShippoTrackingStatusToOrderStatus(
  shippoStatus: string | null | undefined
): 'shipped' | 'delivered' | 'returned' | null {
  switch ((shippoStatus ?? '').toUpperCase()) {
    case 'TRANSIT':
      return 'shipped';
    case 'DELIVERED':
      return 'delivered';
    case 'RETURNED':
      return 'returned';
    default:
      return null;
  }
}
