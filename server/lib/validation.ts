import { z } from 'zod';
import { isValidUsStateCode, isValidUsZipCode } from './usGeo.js';

export const cartLineInputSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional().nullable(),
  quantity: z.number().int().min(1).max(50),
});

export const cartQuoteInputSchema = z.object({
  items: z.array(cartLineInputSchema).min(1).max(50),
  discountCode: z.string().trim().max(64).optional().nullable(),
  state: z.string().trim().max(4).optional().nullable(),
  zipCode: z.string().trim().max(12).optional().nullable(),
  streetAddress: z.string().trim().max(160).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  selectedShippingRateId: z.string().trim().max(120).optional().nullable(),
});

export const usAddressSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  streetAddress: z.string().trim().min(3, 'Street address is required').max(160),
  apartment: z.string().trim().max(80).optional().default(''),
  city: z.string().trim().min(2, 'City is required').max(80),
  state: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(isValidUsStateCode, 'Select a valid U.S. state or territory'),
  zipCode: z
    .string()
    .trim()
    .refine(isValidUsZipCode, 'Enter a valid U.S. ZIP code (e.g. 90210 or 90210-1234)'),
  country: z.literal('US').default('US'),
});

export const checkoutInputSchema = z.object({
  items: z.array(cartLineInputSchema).min(1, 'Your bag is empty').max(50),
  email: z.string().trim().email('Enter a valid email address').max(160),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number is required')
    .max(30)
    .refine((v) => /\d{7,}/.test(v.replace(/\D/g, '')), 'Enter a valid U.S. phone number'),
  shippingAddress: usAddressSchema,
  billingSameAsShipping: z.boolean().default(true),
  billingAddress: usAddressSchema.optional().nullable(),
  discountCode: z.string().trim().max(64).optional().nullable(),
  policiesAccepted: z.literal(true, {
    message: 'You must accept the store policies before paying',
  }),
  customerNotes: z.string().trim().max(500).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(120),
  selectedShippingRateId: z.string().trim().max(120).optional().nullable(),
});

export const contactInputSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(160),
  orderNumber: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().min(3, 'Subject is required').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
});

export const newsletterInputSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160),
  source: z.string().trim().max(60).optional().default('storefront'),
  language: z.enum(['en', 'es']).optional().default('en'),
});

export const adminProductCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  sku: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(160),
  brand: z.enum(['chava', 'afe', 'collaboration']),
  collection: z.string().trim().min(2).max(120),
  model: z.string().trim().max(120).optional().nullable(),
  category: z.string().trim().min(2).max(80).default('Caps'),
  description: z.string().trim().max(2000).optional().nullable(),
  priceCents: z.number().int().min(0).max(5_000_000),
  salePriceCents: z.number().int().min(0).max(5_000_000).optional().nullable(),
  costCents: z.number().int().min(0).max(5_000_000).optional().nullable(),
  taxCode: z.string().trim().min(4).max(40).default('txcd_99999999'),
  taxable: z.boolean().default(true),
  lowStockThreshold: z.number().int().min(0).max(1000).default(3),
  status: z.enum(['active', 'out_of_stock', 'hidden', 'archived']).default('active'),
  featured: z.boolean().default(false),
  initialStock: z.number().int().min(0).max(100_000).default(0),
  variants: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        sku: z.string().trim().min(2).max(60),
        name: z.string().trim().min(1).max(120),
        colorName: z.string().trim().min(1).max(80),
        sizeLabel: z.string().trim().max(40).optional().default('One Size'),
        imageUrl: z.string().trim().min(1).max(500),
        stock: z.number().int().min(0).max(100_000).default(0),
        isPrimary: z.boolean().default(false),
      })
    )
    .optional()
    .default([]),
  images: z
    .array(
      z.object({
        src: z.string().trim().min(1).max(500),
        alt: z.string().trim().min(1).max(240),
        view: z.enum(['front', 'angle']).default('front'),
        variantSku: z.string().trim().optional().nullable(),
      })
    )
    .optional()
    .default([]),
});

export const adminStockAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional().nullable(),
  newQuantity: z.number().int().min(0).max(100_000),
  reason: z.string().trim().min(2).max(80).default('manual_adjustment'),
  note: z.string().trim().max(500).optional().default(''),
});

export const adminOrderPatchSchema = z.object({
  orderId: z.string().uuid(),
  orderStatus: z
    .enum(['confirmed', 'processing', 'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'returned'])
    .optional(),
  internalNotes: z.string().trim().max(2000).optional().nullable(),
  actualShippingCostCents: z.number().int().min(0).max(1_000_000).optional().nullable(),
  sendStatusEmail: z.boolean().optional().default(true),
});

export const adminShipmentSchema = z.object({
  orderId: z.string().uuid(),
  carrierName: z.string().trim().min(2, 'Carrier name is required').max(120),
  trackingNumber: z.string().trim().min(3, 'Tracking number is required').max(160),
  trackingUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      'Tracking URL must start with http:// or https://'
    ),
  shippedAt: z.string().trim().optional().nullable(),
  estimatedDeliveryDate: z.string().trim().optional().nullable(),
  actualShippingCostCents: z.number().int().min(0).max(1_000_000).optional().nullable(),
  internalNotes: z.string().trim().max(1000).optional().nullable(),
  markAsShipped: z.boolean().default(true),
  sendNotificationEmail: z.boolean().default(true),
});

export const adminRefundSchema = z.object({
  orderId: z.string().uuid(),
  amountCents: z.number().int().min(1).max(10_000_000),
  reason: z.enum(['duplicate', 'fraudulent', 'requested_by_customer']).default('requested_by_customer'),
  note: z.string().trim().max(500).optional().default(''),
  restockItems: z.boolean().default(false),
});

export const adminDiscountSchema = z.object({
  id: z.string().uuid().optional(),
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .transform((v) => v.toUpperCase()),
  description: z.string().trim().max(240).optional().nullable(),
  type: z.enum(['percentage', 'fixed_amount', 'free_shipping']),
  value: z.number().int().min(0).max(10_000_000),
  minSubtotalCents: z.number().int().min(0).max(10_000_000).default(0),
  applicableProductIds: z.array(z.string().uuid()).optional().nullable(),
  maxUses: z.number().int().min(1).max(1_000_000).optional().nullable(),
  startsAt: z.string().trim().optional().nullable(),
  expiresAt: z.string().trim().optional().nullable(),
  active: z.boolean().default(true),
});

export const adminShippingRuleSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional().nullable(),
  ruleType: z.enum(['flat_rate', 'free', 'free_over_subtotal', 'per_item', 'tiered_quantity']),
  baseRateCents: z.number().int().min(0).max(1_000_000).default(0),
  perItemRateCents: z.number().int().min(0).max(1_000_000).default(0),
  freeThresholdCents: z.number().int().min(0).max(10_000_000).optional().nullable(),
  minQuantity: z.number().int().min(1).max(1000).default(1),
  maxQuantity: z.number().int().min(1).max(1000).optional().nullable(),
  zoneType: z.enum(['contiguous_us', 'alaska', 'hawaii', 'us_territories', 'custom_states']),
  states: z
    .array(
      z
        .string()
        .trim()
        .transform((s) => s.toUpperCase())
    )
    .default([]),
  estimatedPrepDays: z.number().int().min(0).max(60).default(2),
  estimatedDeliveryText: z.string().trim().min(2).max(160),
  priority: z.number().int().min(0).max(1000).default(10),
  active: z.boolean().default(true),
});

export const adminShippoConfigSchema = z.object({
  shipping_mode: z.enum(['manual', 'shippo']),
  shippo_config: z.object({
    origin_address: z.object({
      name: z.string().trim().min(1).max(120),
      company: z.string().trim().max(120).optional().default('CHAVA HATS x AFE HATS'),
      street1: z.string().trim().max(160),
      street2: z.string().trim().max(80).optional().default(''),
      city: z.string().trim().max(80),
      state: z
        .string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(isValidUsStateCode, 'Select a valid U.S. origin state'),
      zip: z
        .string()
        .trim()
        .refine((v) => v === '' || isValidUsZipCode(v), 'Enter a valid U.S. ZIP code'),
      country: z.literal('US').default('US'),
      phone: z.string().trim().max(30).optional().default(''),
      email: z.string().trim().max(160).optional().default(''),
    }),
    default_parcel: z.object({
      length_in: z.number().min(1).max(100),
      width_in: z.number().min(1).max(100),
      height_in: z.number().min(1).max(100),
      weight_oz_per_cap: z.number().min(1).max(500),
      box_weight_oz: z.number().min(0).max(500),
    }),
    label_file_type: z.enum(['PDF_4x6', 'PDF']).default('PDF_4x6'),
    allowed_carriers: z.array(z.string().trim().max(40)).default([]),
    free_shipping_threshold_cents: z.number().int().min(0).max(10_000_000).optional().nullable(),
    fallback_to_manual: z.boolean().default(true),
  }),
});

export const adminShippoRatesRequestSchema = z.object({
  orderId: z.string().uuid(),
  lengthIn: z.number().min(1).max(100).optional(),
  widthIn: z.number().min(1).max(100).optional(),
  heightIn: z.number().min(1).max(100).optional(),
  weightOz: z.number().min(1).max(1000).optional(),
});

export const adminBuyLabelSchema = z.object({
  orderId: z.string().uuid(),
  rateId: z.string().trim().min(4).max(120),
  carrierName: z.string().trim().max(80).optional().nullable(),
  serviceName: z.string().trim().max(120).optional().nullable(),
  amountCents: z.number().int().min(0).max(1_000_000).optional().nullable(),
  sendNotificationEmail: z.boolean().default(true),
});

export const adminRefundLabelSchema = z.object({
  shipmentId: z.string().uuid(),
});

export const adminDropBroadcastSchema = z.object({
  subject: z.string().trim().min(3, 'Subject is required').max(160),
  headline: z.string().trim().min(3, 'Headline is required').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(4000),
  ctaLabel: z.string().trim().max(60).optional().default('SHOP THE DROP'),
  ctaUrl: z.string().trim().max(300).optional().default(''),
  promoCode: z.string().trim().max(40).optional().nullable(),
  productIds: z.array(z.string().uuid()).max(6).optional().default([]),
  testOnlyEmail: z.string().trim().email('Valid preview email is required').max(160).optional().nullable(),
});
