import { evaluateDiscountCode, type DiscountCodeRecord, type DiscountEvaluationResult } from './discounts.js';
import { getServerEnv, getStripeMode } from './env.js';
import { type ShippingQuoteResult, type ShippingRuleRecord } from './shipping.js';
import { getSupabaseAdmin } from './supabase.js';
import type { EnabledShippingZones } from './usGeo.js';
import { manualShippingProvider } from '../providers/manualShipping.js';

export interface CartQuoteLineInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export interface ValidatedCartLine {
  productId: string;
  variantId: string | null;
  sku: string;
  productName: string;
  brand: string;
  model: string | null;
  variantName: string | null;
  colorName: string | null;
  imageUrl: string | null;
  unitPriceCents: number;
  unitCostCents: number | null;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
  taxCode: string;
  taxable: boolean;
}

export interface StoreSettingsRecord {
  store_name: string;
  logo_url: string;
  contact_email: string;
  support_phone: string;
  business_address: string;
  currency: 'USD';
  commerce_live_enabled: boolean;
  enabled_zones: EnabledShippingZones;
  stripe_tax_enabled: boolean;
  tax_registrations: Array<{ state: string; registrationId?: string; active: boolean }>;
  default_tax_code: string;
  low_stock_alert_threshold: number;
  admin_notification_email: string;
  notification_preferences: {
    send_customer_confirmation: boolean;
    send_admin_new_order: boolean;
    send_low_stock_alerts: boolean;
    send_tracking_updates: boolean;
  };
  policies: Record<string, unknown>;
}

export interface ServerCartValidationResult {
  settings: StoreSettingsRecord;
  items: ValidatedCartLine[];
  stockIssues: Array<{ productId: string; variantId: string | null; message: string; available: number }>;
  subtotalCents: number;
  itemCount: number;
  discount: DiscountEvaluationResult;
  shipping: ShippingQuoteResult | null;
  totalBeforeTaxCents: number;
  canCheckout: boolean;
  checkoutBlockReason: string | null;
}

export async function validateCartAgainstDatabase(params: {
  items: CartQuoteLineInput[];
  discountCode?: string | null;
  stateCode?: string | null;
  zipCode?: string | null;
}): Promise<ServerCartValidationResult> {
  const supabase = getSupabaseAdmin();

  // Opportunistically release expired checkout holds so stock is always accurate
  await supabase.rpc('release_expired_reservations');

  const { data: settingsRow } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', 'default')
    .single();

  const settings = settingsRow as StoreSettingsRecord;
  const productIds = Array.from(new Set(params.items.map((i) => i.productId)));

  const { data: productRows, error: prodErr } = await supabase
    .from('products')
    .select(
      'id, sku, name, brand, model, price_cents, sale_price_cents, cost_cents, tax_code, taxable, status, published, available, product_variants(id, sku, name, color_name, image_url, price_override_cents), product_images(src, view, sort_order)'
    )
    .in('id', productIds);

  if (prodErr) {
    throw new Error(`Unable to load products: ${prodErr.message}`);
  }

  const { data: inventoryRows, error: invErr } = await supabase
    .from('inventory')
    .select('product_id, variant_id, quantity_on_hand, quantity_reserved')
    .in('product_id', productIds);

  if (invErr) {
    throw new Error(`Unable to load inventory: ${invErr.message}`);
  }

  const productMap = new Map(
    (productRows ?? []).map((p) => [String(p.id), p as Record<string, unknown>])
  );
  const invMap = new Map<string, { onHand: number; reserved: number }>();
  for (const inv of inventoryRows ?? []) {
    const key = `${inv.product_id}::${inv.variant_id ?? 'none'}`;
    invMap.set(key, {
      onHand: Number(inv.quantity_on_hand ?? 0),
      reserved: Number(inv.quantity_reserved ?? 0),
    });
  }

  const validatedItems: ValidatedCartLine[] = [];
  const stockIssues: ServerCartValidationResult['stockIssues'] = [];

  for (const line of params.items) {
    const product = productMap.get(line.productId);
    if (!product || !product.published || !['active', 'out_of_stock'].includes(String(product.status))) {
      stockIssues.push({
        productId: line.productId,
        variantId: line.variantId ?? null,
        message: 'This product is no longer available.',
        available: 0,
      });
      continue;
    }

    const variants = (product.product_variants as Array<Record<string, unknown>> | undefined) ?? [];
    const matchedVariant = line.variantId
      ? variants.find((v) => String(v.id) === line.variantId)
      : variants[0];

    if (line.variantId && !matchedVariant) {
      stockIssues.push({
        productId: line.productId,
        variantId: line.variantId,
        message: `${String(product.name)}: selected variant is unavailable.`,
        available: 0,
      });
      continue;
    }

    const effectiveVariantId = matchedVariant ? String(matchedVariant.id) : null;
    const invKey = `${line.productId}::${effectiveVariantId ?? 'none'}`;
    const inv = invMap.get(invKey);
    const available = inv ? Math.max(inv.onHand - inv.reserved, 0) : 0;

    if (String(product.status) === 'out_of_stock' || available <= 0) {
      stockIssues.push({
        productId: line.productId,
        variantId: effectiveVariantId,
        message: `${String(product.name)}${matchedVariant ? ` (${String(matchedVariant.color_name)})` : ''} is sold out.`,
        available: 0,
      });
      continue;
    }

    if (line.quantity > available) {
      stockIssues.push({
        productId: line.productId,
        variantId: effectiveVariantId,
        message: `Only ${available} unit(s) available for ${String(product.name)}.`,
        available,
      });
    }

    const basePriceCents = Number(product.price_cents ?? 0);
    const salePriceCents =
      typeof product.sale_price_cents === 'number' && product.sale_price_cents > 0
        ? product.sale_price_cents
        : null;
    const variantOverride =
      matchedVariant && typeof matchedVariant.price_override_cents === 'number'
        ? matchedVariant.price_override_cents
        : null;

    const unitPriceCents =
      salePriceCents !== null && salePriceCents < basePriceCents
        ? salePriceCents
        : variantOverride ?? basePriceCents;

    if (unitPriceCents <= 0) {
      stockIssues.push({
        productId: line.productId,
        variantId: effectiveVariantId,
        message: `${String(product.name)} does not have a confirmed price yet.`,
        available,
      });
      continue;
    }

    const images = ((product.product_images as Array<Record<string, unknown>>) ?? []).sort(
      (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
    );
    const frontImage = images.find((i) => i.view === 'front') ?? images[0];
    const imageUrl = matchedVariant?.image_url
      ? String(matchedVariant.image_url)
      : frontImage?.src
        ? String(frontImage.src)
        : null;

    validatedItems.push({
      productId: line.productId,
      variantId: effectiveVariantId,
      sku: matchedVariant?.sku ? String(matchedVariant.sku) : String(product.sku),
      productName: String(product.name),
      brand: String(product.brand),
      model: product.model ? String(product.model) : null,
      variantName: matchedVariant?.name ? String(matchedVariant.name) : null,
      colorName: matchedVariant?.color_name ? String(matchedVariant.color_name) : null,
      imageUrl,
      unitPriceCents,
      unitCostCents: typeof product.cost_cents === 'number' ? product.cost_cents : null,
      quantity: line.quantity,
      lineTotalCents: unitPriceCents * line.quantity,
      availableStock: available,
      taxCode: String(product.tax_code ?? settings.default_tax_code ?? 'txcd_99999999'),
      taxable: product.taxable !== false,
    });
  }

  const subtotalCents = validatedItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const itemCount = validatedItems.reduce((sum, item) => sum + item.quantity, 0);

  let discount: DiscountEvaluationResult = {
    valid: false,
    code: '',
    discountCents: 0,
    freeShipping: false,
  };

  if (params.discountCode && params.discountCode.trim()) {
    const normalizedCode = params.discountCode.trim().toUpperCase();
    const { data: discountRow } = await supabase
      .from('discount_codes')
      .select('*')
      .ilike('code', normalizedCode)
      .maybeSingle();

    discount = evaluateDiscountCode(
      discountRow as DiscountCodeRecord | null,
      normalizedCode,
      validatedItems.map((i) => ({ productId: i.productId, lineTotalCents: i.lineTotalCents }))
    );
  }

  const subtotalAfterDiscountCents = Math.max(0, subtotalCents - discount.discountCents);

  let shipping: ShippingQuoteResult | null = null;
  if (params.stateCode && params.stateCode.trim()) {
    const { data: ruleRows } = await supabase
      .from('shipping_rules')
      .select('*')
      .eq('active', true);

    shipping = await manualShippingProvider.quote({
      stateCode: params.stateCode,
      zipCode: params.zipCode ?? undefined,
      itemCount,
      subtotalAfterDiscountCents,
      freeShippingCouponApplied: discount.valid && discount.freeShipping,
      enabledZones: settings.enabled_zones,
      rules: (ruleRows ?? []) as ShippingRuleRecord[],
    });
  }

  const shippingCents = shipping?.eligible && shipping.shippingCents !== null ? shipping.shippingCents : 0;
  const totalBeforeTaxCents = subtotalAfterDiscountCents + shippingCents;

  const env = getServerEnv();
  const stripeMode = getStripeMode(env);

  let checkoutBlockReason: string | null = null;
  if (!settings.commerce_live_enabled) {
    checkoutBlockReason =
      'Store checkout is currently in pre-launch mode until the owner activates live sales in Store Settings.';
  } else if (stripeMode === 'unconfigured') {
    checkoutBlockReason = 'Stripe payment processing is not configured on this server.';
  } else if (stockIssues.length > 0) {
    checkoutBlockReason = stockIssues[0]?.message ?? 'Inventory check failed.';
  } else if (validatedItems.length === 0) {
    checkoutBlockReason = 'Your bag contains no purchasable items.';
  } else if (shipping && !shipping.eligible) {
    checkoutBlockReason = shipping.reason ?? 'Selected shipping destination is unavailable.';
  }

  return {
    settings,
    items: validatedItems,
    stockIssues,
    subtotalCents,
    itemCount,
    discount,
    shipping,
    totalBeforeTaxCents,
    canCheckout: checkoutBlockReason === null,
    checkoutBlockReason,
  };
}
