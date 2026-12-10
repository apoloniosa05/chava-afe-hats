export type UsZoneType = 'contiguous_us' | 'alaska' | 'hawaii' | 'us_territories';

export interface EnabledShippingZones {
  contiguous_us: boolean;
  alaska: boolean;
  hawaii: boolean;
  us_territories: boolean;
  disabled_states?: string[];
}

export interface UsAddressInput {
  firstName: string;
  lastName: string;
  streetAddress: string;
  apartment: string;
  city: string;
  state: string;
  zipCode: string;
  country: 'US';
}

export interface ServerCartItemQuote {
  productId: string;
  variantId: string | null;
  sku: string;
  productName: string;
  brand: string;
  variantName: string | null;
  colorName: string | null;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
}

export interface DiscountQuote {
  valid: boolean;
  code: string;
  type?: 'percentage' | 'fixed_amount' | 'free_shipping';
  discountCents: number;
  freeShipping: boolean;
  description?: string | null;
  reason?: string;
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

export interface ShippingQuote {
  configured: boolean;
  eligible: boolean;
  provider?: 'manual' | 'shippo';
  ruleId: string | null;
  ruleName: string | null;
  shippingCents: number | null;
  originalShippingCents: number | null;
  freeShippingApplied: boolean;
  estimatedPrepDays: number | null;
  estimatedDeliveryText: string | null;
  zone: UsZoneType | null;
  selectedRateId?: string | null;
  shipmentId?: string | null;
  carrierName?: string | null;
  serviceName?: string | null;
  availableRates?: ShippoRateOption[];
  reason?: string;
}

export interface CartQuoteResponse {
  items: ServerCartItemQuote[];
  stockIssues: Array<{ productId: string; variantId: string | null; message: string; available: number }>;
  subtotalCents: number;
  itemCount: number;
  discount: DiscountQuote;
  shipping: ShippingQuote | null;
  totalBeforeTaxCents: number;
  stripeTaxEnabled: boolean;
  commerceLiveEnabled: boolean;
  enabledZones: EnabledShippingZones;
  canCheckout: boolean;
  checkoutBlockReason: string | null;
}

export interface PublicPolicySection {
  title: string;
  body?: string;
  items?: Array<{ question: string; answer: string }>;
  approved_by_owner: boolean;
}

export interface PublicStoreSettings {
  store_name: string;
  logo_url: string;
  contact_email: string;
  support_phone: string;
  business_address: string;
  currency: 'USD';
  commerce_live_enabled: boolean;
  enabled_zones: EnabledShippingZones;
  stripe_tax_enabled: boolean;
  policies: {
    shipping: PublicPolicySection;
    returns: PublicPolicySection;
    privacy: PublicPolicySection;
    terms: PublicPolicySection;
    faq: PublicPolicySection;
  };
}

export interface GuestOrderDetails {
  orderNumber: string;
  paymentStatus: string;
  orderStatus: string;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  discountCode: string | null;
  shippingRuleName: string | null;
  estimatedPrepDays: number | null;
  estimatedDeliveryText: string | null;
  shippingAddress: UsAddressInput;
  customerFirstName: string;
  customerLastName: string;
  paidAt: string | null;
  createdAt: string;
  items: Array<{
    sku: string;
    productName: string;
    brand: string;
    variantName: string | null;
    colorName: string | null;
    imageUrl: string | null;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
  }>;
  shipments: Array<{
    id?: string;
    provider?: string;
    carrierName: string;
    trackingNumber: string;
    trackingUrl: string | null;
    labelUrl?: string | null;
    trackingStatus?: string | null;
    shippedAt: string | null;
    estimatedDeliveryDate: string | null;
  }>;
}
