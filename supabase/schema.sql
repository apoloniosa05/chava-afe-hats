-- ============================================================================
-- CHAVA HATS × AFE HATS — Full E-Commerce Database Migration (001)
-- Safe & Idempotent: upgrades existing catalog tables without data loss.
-- Execute in Supabase -> SQL Editor -> New query -> Run.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared helper: automatic updated_at timestamp trigger
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PRODUCTS (existing table upgraded additively)
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sku text not null unique,
  name text not null,
  brand text not null check (brand in ('chava', 'afe', 'collaboration')),
  collection text not null,
  description text,
  price numeric(10, 2) not null default 0,
  currency text not null default 'USD' check (currency in ('MXN', 'USD')),
  stock integer not null default 0,
  available boolean not null default true,
  published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists model text;
alter table public.products add column if not exists category text not null default 'Caps';
alter table public.products add column if not exists price_cents integer;
alter table public.products add column if not exists sale_price_cents integer;
alter table public.products add column if not exists cost_cents integer;
alter table public.products add column if not exists tax_code text not null default 'txcd_99999999';
alter table public.products add column if not exists taxable boolean not null default true;
alter table public.products add column if not exists low_stock_threshold integer not null default 3;
alter table public.products add column if not exists status text not null default 'active';
alter table public.products add column if not exists archived_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_status_check'
  ) then
    alter table public.products
      add constraint products_status_check
      check (status in ('active', 'out_of_stock', 'hidden', 'archived'));
  end if;
end $$;

-- Backfill price_cents and status from existing rows without altering existing values
update public.products
set price_cents = round(coalesce(price, 0) * 100)::integer
where price_cents is null;

alter table public.products alter column price_cents set default 0;
alter table public.products alter column price_cents set not null;

update public.products
set status = case
  when published = false then 'hidden'
  when available = false or stock <= 0 then 'out_of_stock'
  else 'active'
end
where status = 'active' and (published = false or available = false);

-- Keep price (numeric) and price_cents (integer) synchronized for script compatibility
create or replace function public.sync_product_price_fields()
returns trigger
language plpgsql
as $$
begin
  if new.price_cents is not null and (tg_op = 'INSERT' or new.price_cents is distinct from old.price_cents) then
    new.price = round((new.price_cents::numeric / 100.0), 2);
  elsif new.price is not null then
    new.price_cents = round(new.price * 100)::integer;
  end if;
  if new.status = 'hidden' or new.status = 'archived' then
    new.published = false;
  elsif new.status in ('active', 'out_of_stock') and tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.published = true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_product_price_fields on public.products;
create trigger trg_sync_product_price_fields
  before insert or update on public.products
  for each row execute function public.sync_product_price_fields();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. PRODUCT VARIANTS (existing table upgraded additively)
-- ----------------------------------------------------------------------------
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  name text not null,
  color_name text not null,
  image_url text not null,
  stock integer not null default 0,
  in_stock boolean not null default true,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.product_variants add column if not exists size_label text default 'One Size';
alter table public.product_variants add column if not exists price_override_cents integer;
alter table public.product_variants add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_product_variants_updated_at on public.product_variants;
create trigger trg_product_variants_updated_at
  before update on public.product_variants
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. PRODUCT IMAGES
-- ----------------------------------------------------------------------------
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  src text not null,
  alt text not null,
  view text not null default 'front' check (view in ('front', 'angle')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. INVENTORY, RESERVATIONS & MOVEMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  quantity_on_hand integer not null default 0 check (quantity_on_hand >= 0),
  quantity_reserved integer not null default 0 check (quantity_reserved >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_inventory_product_variant_unique
  on public.inventory (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));

drop trigger if exists trg_inventory_updated_at on public.inventory;
create trigger trg_inventory_updated_at
  before update on public.inventory
  for each row execute function public.set_updated_at();

-- Backfill inventory from existing variant stock (or product stock when no variants exist)
insert into public.inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
select
  pv.product_id,
  pv.id,
  greatest(coalesce(pv.stock, 0), 0),
  0,
  coalesce(p.low_stock_threshold, 3)
from public.product_variants pv
join public.products p on p.id = pv.product_id
on conflict (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)) do nothing;

insert into public.inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
select
  p.id,
  null,
  greatest(coalesce(p.stock, 0), 0),
  0,
  coalesce(p.low_stock_threshold, 3)
from public.products p
where not exists (
  select 1 from public.product_variants pv where pv.product_id = p.id
)
on conflict (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)) do nothing;

-- Public read-only view exposing available quantity without exposing internal counts/reservations
create or replace view public.public_catalog_inventory as
select
  product_id,
  variant_id,
  greatest(quantity_on_hand - quantity_reserved, 0) as available_quantity,
  low_stock_threshold
from public.inventory;

-- ----------------------------------------------------------------------------
-- 5. CUSTOMERS & ADDRESSES
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  email text not null unique,
  first_name text not null default '',
  last_name text not null default '',
  phone text,
  accepts_marketing boolean not null default false,
  total_orders integer not null default 0,
  total_spent_cents integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  type text not null default 'shipping' check (type in ('shipping', 'billing')),
  first_name text not null,
  last_name text not null,
  street_address text not null,
  apartment text,
  city text not null,
  state text not null,
  zip_code text not null,
  country text not null default 'US',
  phone text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_customer_addresses_updated_at on public.customer_addresses;
create trigger trg_customer_addresses_updated_at
  before update on public.customer_addresses
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. CARTS & CART ITEMS (optional server persistence / abandoned cart ready)
-- ----------------------------------------------------------------------------
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  session_token text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  currency text not null default 'USD',
  discount_code text,
  expires_at timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_carts_updated_at on public.carts;
create trigger trg_carts_updated_at
  before update on public.carts
  for each row execute function public.set_updated_at();

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_cart_items_unique
  on public.cart_items (cart_id, product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ----------------------------------------------------------------------------
-- 7. SHIPPING RULES, DISCOUNT CODES & STORE SETTINGS
-- ----------------------------------------------------------------------------
create table if not exists public.shipping_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  rule_type text not null check (rule_type in ('flat_rate', 'free', 'free_over_subtotal', 'per_item', 'tiered_quantity')),
  base_rate_cents integer not null default 0 check (base_rate_cents >= 0),
  per_item_rate_cents integer not null default 0 check (per_item_rate_cents >= 0),
  free_threshold_cents integer check (free_threshold_cents is null or free_threshold_cents >= 0),
  min_quantity integer not null default 1 check (min_quantity >= 1),
  max_quantity integer,
  zone_type text not null default 'contiguous_us' check (zone_type in ('contiguous_us', 'alaska', 'hawaii', 'us_territories', 'custom_states')),
  states text[] not null default '{}',
  estimated_prep_days integer not null default 2 check (estimated_prep_days >= 0),
  estimated_delivery_text text not null default '3–7 business days after dispatch',
  priority integer not null default 10,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_shipping_rules_updated_at on public.shipping_rules;
create trigger trg_shipping_rules_updated_at
  before update on public.shipping_rules
  for each row execute function public.set_updated_at();

create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text,
  type text not null check (type in ('percentage', 'fixed_amount', 'free_shipping')),
  value integer not null default 0 check (value >= 0),
  min_subtotal_cents integer not null default 0 check (min_subtotal_cents >= 0),
  applicable_product_ids uuid[],
  max_uses integer check (max_uses is null or max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_discount_codes_updated_at on public.discount_codes;
create trigger trg_discount_codes_updated_at
  before update on public.discount_codes
  for each row execute function public.set_updated_at();

create table if not exists public.store_settings (
  id text primary key default 'default',
  store_name text not null default 'CHAVA HATS × AFE HATS',
  logo_url text not null default '/images/logos/logo-chava-premium.png',
  contact_email text not null default '',
  support_phone text not null default '',
  business_address text not null default '',
  currency text not null default 'USD' check (currency in ('USD')),
  commerce_live_enabled boolean not null default false,
  enabled_zones jsonb not null default '{
    "contiguous_us": true,
    "alaska": false,
    "hawaii": false,
    "us_territories": false
  }'::jsonb,
  stripe_tax_enabled boolean not null default false,
  tax_registrations jsonb not null default '[]'::jsonb,
  default_tax_code text not null default 'txcd_99999999',
  low_stock_alert_threshold integer not null default 3,
  admin_notification_email text not null default '',
  notification_preferences jsonb not null default '{
    "send_customer_confirmation": true,
    "send_admin_new_order": true,
    "send_low_stock_alerts": true,
    "send_tracking_updates": true
  }'::jsonb,
  policies jsonb not null default '{
    "shipping": {
      "title": "Shipping Policy",
      "body": "Pending owner approval. Orders are prepared and shipped directly by CHAVA HATS × AFE HATS from the United States. Shipping rates and covered U.S. zones are configured by the store owner and displayed before payment.",
      "approved_by_owner": false
    },
    "returns": {
      "title": "Return & Refund Policy",
      "body": "Pending owner approval. Please contact our support team with your order number prior to initiating any return or refund request. Specific return windows and eligibility terms must be confirmed by the store owner before going live.",
      "approved_by_owner": false
    },
    "privacy": {
      "title": "Privacy Policy",
      "body": "Pending owner approval. We collect only the contact, shipping, and order details required to fulfill your order, process payments securely through Stripe, and send order notifications. Card numbers and CVV codes are never stored on our servers.",
      "approved_by_owner": false
    },
    "terms": {
      "title": "Terms & Conditions",
      "body": "Pending owner approval. By placing an order, you agree to provide accurate U.S. shipping information and review final order totals prior to completing payment via Stripe.",
      "approved_by_owner": false
    },
    "faq": {
      "title": "Frequently Asked Questions",
      "items": [
        {
          "question": "Where do you ship?",
          "answer": "We ship to U.S. states and territories enabled in our store settings. Availability and rates are shown during checkout before you pay."
        },
        {
          "question": "Do I need an account to place an order?",
          "answer": "No. Guest checkout is supported for every order, and you will receive a secure order tracking link by email."
        },
        {
          "question": "What payment methods are accepted?",
          "answer": "Payments are processed in USD by Stripe, supporting Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay, and Link."
        }
      ],
      "approved_by_owner": false
    }
  }'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id)
values ('default')
on conflict (id) do nothing;

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. ORDERS, ORDER ITEMS, PAYMENTS, REFUNDS, SHIPMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  public_lookup_token text not null unique,
  idempotency_key text unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_email text not null,
  customer_first_name text not null,
  customer_last_name text not null,
  customer_phone text not null,
  shipping_address jsonb not null,
  billing_address jsonb,
  payment_status text not null default 'pending' check (
    payment_status in ('pending', 'paid', 'failed', 'partially_refunded', 'refunded', 'disputed')
  ),
  order_status text not null default 'confirmed' check (
    order_status in ('confirmed', 'processing', 'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'returned')
  ),
  currency text not null default 'USD' check (currency in ('USD')),
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  total_cents integer not null default 0 check (total_cents >= 0),
  refunded_cents integer not null default 0 check (refunded_cents >= 0),
  actual_shipping_cost_cents integer check (actual_shipping_cost_cents is null or actual_shipping_cost_cents >= 0),
  stripe_fee_cents integer check (stripe_fee_cents is null or stripe_fee_cents >= 0),
  discount_code text,
  shipping_rule_id uuid references public.shipping_rules(id) on delete set null,
  shipping_rule_name text,
  estimated_prep_days integer,
  estimated_delivery_text text,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  policies_accepted_at timestamptz not null default now(),
  customer_notes text,
  internal_notes text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  sku text not null,
  product_name text not null,
  brand text not null,
  model text,
  variant_name text,
  color_name text,
  image_url text,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  unit_cost_cents integer,
  quantity integer not null check (quantity > 0),
  line_total_cents integer not null check (line_total_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  checkout_session_id text,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status text not null default 'active' check (status in ('active', 'confirmed', 'released', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_inventory_reservations_updated_at on public.inventory_reservations;
create trigger trg_inventory_reservations_updated_at
  before update on public.inventory_reservations
  for each row execute function public.set_updated_at();

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  delta integer not null,
  quantity_before integer not null,
  quantity_after integer not null,
  reason text not null,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  stripe_checkout_session_id text,
  stripe_payment_intent_id text unique,
  stripe_charge_id text,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  status text not null,
  payment_method_type text,
  card_brand text,
  card_last4 text,
  failure_code text,
  failure_message text,
  raw_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  stripe_refund_id text not null unique,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'USD',
  reason text,
  status text not null default 'succeeded',
  restock_items boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  carrier_name text not null,
  tracking_number text not null,
  tracking_url text,
  shipped_at timestamptz,
  estimated_delivery_date date,
  actual_shipping_cost_cents integer check (actual_shipping_cost_cents is null or actual_shipping_cost_cents >= 0),
  internal_notes text,
  notification_sent_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_shipments_updated_at on public.shipments;
create trigger trg_shipments_updated_at
  before update on public.shipments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. ADMIN USERS, WEBHOOK EVENTS, EMAIL LOGS, AUDIT LOGS, SUPPORT TABLES
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'admin' check (role in ('owner', 'admin', 'fulfillment')),
  mfa_required boolean not null default true,
  active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'stripe',
  event_id text not null unique,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'processed' check (status in ('processing', 'processed', 'failed')),
  error_message text,
  processed_at timestamptz not null default now()
);

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  recipient_email text not null,
  template_type text not null,
  subject text not null,
  provider_message_id text,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  error_message text,
  attempts integer not null default 1,
  last_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  actor_email text,
  action text not null,
  resource_type text not null,
  resource_id text,
  changes jsonb not null default '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text not null default 'storefront',
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  order_number text,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10. INDEXES
-- ----------------------------------------------------------------------------
create index if not exists idx_products_brand_published on public.products (brand, published);
create index if not exists idx_products_status on public.products (status);
create index if not exists idx_variants_product_id on public.product_variants (product_id);
create index if not exists idx_images_product_id on public.product_images (product_id);
create index if not exists idx_inventory_product_id on public.inventory (product_id);
create index if not exists idx_reservations_order_status on public.inventory_reservations (order_id, status);
create index if not exists idx_reservations_expires on public.inventory_reservations (status, expires_at);
create index if not exists idx_movements_product on public.inventory_movements (product_id, created_at desc);
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_customer_email on public.orders (customer_email);
create index if not exists idx_orders_customer_id on public.orders (customer_id);
create index if not exists idx_orders_status on public.orders (order_status, payment_status);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_refunds_order_id on public.refunds (order_id);
create index if not exists idx_shipments_order_id on public.shipments (order_id);
create index if not exists idx_email_logs_order_id on public.email_logs (order_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ----------------------------------------------------------------------------
-- 11. ATOMIC POSTGRESQL RPC FUNCTIONS (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
create or replace function public.release_expired_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec record;
  v_count integer := 0;
begin
  for v_rec in
    select id, product_id, variant_id, quantity
    from public.inventory_reservations
    where status = 'active' and expires_at < now()
    order by product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), id
    for update skip locked
  loop
    update public.inventory
    set quantity_reserved = greatest(quantity_reserved - v_rec.quantity, 0)
    where product_id = v_rec.product_id
      and variant_id is not distinct from v_rec.variant_id;

    update public.inventory_reservations
    set status = 'expired'
    where id = v_rec.id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

create or replace function public.reserve_inventory_for_order(
  p_order_id uuid,
  p_items jsonb,
  p_ttl_minutes integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_inv record;
  v_available integer;
  v_reserved_count integer := 0;
  v_expires_at timestamptz := now() + make_interval(mins => greatest(p_ttl_minutes, 5));
begin
  perform public.release_expired_reservations();

  for v_item in
    select
      (elem->>'product_id')::uuid as product_id,
      nullif(elem->>'variant_id', '')::uuid as variant_id,
      sum((elem->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by 1, 2
    order by 1, coalesce(nullif(elem->>'variant_id', '')::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
  loop
    if v_item.quantity is null or v_item.quantity <= 0 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select id, quantity_on_hand, quantity_reserved
    into v_inv
    from public.inventory
    where product_id = v_item.product_id
      and variant_id is not distinct from v_item.variant_id
    for update;

    if not found then
      raise exception 'INSUFFICIENT_STOCK:%:%:0', v_item.product_id, coalesce(v_item.variant_id::text, 'none');
    end if;

    v_available := v_inv.quantity_on_hand - v_inv.quantity_reserved;
    if v_available < v_item.quantity then
      raise exception 'INSUFFICIENT_STOCK:%:%:%',
        v_item.product_id,
        coalesce(v_item.variant_id::text, 'none'),
        greatest(v_available, 0);
    end if;

    update public.inventory
    set quantity_reserved = quantity_reserved + v_item.quantity
    where id = v_inv.id;

    insert into public.inventory_reservations (
      order_id, product_id, variant_id, quantity, status, expires_at
    ) values (
      p_order_id, v_item.product_id, v_item.variant_id, v_item.quantity, 'active', v_expires_at
    );

    v_reserved_count := v_reserved_count + 1;
  end loop;

  return jsonb_build_object('ok', true, 'reserved_count', v_reserved_count, 'expires_at', v_expires_at);
end;
$$;

create or replace function public.confirm_order_inventory(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res record;
  v_inv record;
  v_before integer;
  v_after integer;
  v_total_stock integer;
  v_alerts jsonb := '[]'::jsonb;
  v_prod record;
begin
  -- Idempotency check: if already confirmed, return empty alerts
  if exists (
    select 1 from public.inventory_reservations
    where order_id = p_order_id and status = 'confirmed'
  ) and not exists (
    select 1 from public.inventory_reservations
    where order_id = p_order_id and status = 'active'
  ) then
    return jsonb_build_object('already_confirmed', true, 'low_stock_alerts', '[]'::jsonb);
  end if;

  for v_res in
    select id, product_id, variant_id, quantity, status
    from public.inventory_reservations
    where order_id = p_order_id and status in ('active', 'expired')
    order by product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), id
    for update
  loop
    select id, quantity_on_hand, quantity_reserved, low_stock_threshold
    into v_inv
    from public.inventory
    where product_id = v_res.product_id
      and variant_id is not distinct from v_res.variant_id
    for update;

    if found then
      v_before := v_inv.quantity_on_hand;
      v_after := greatest(v_inv.quantity_on_hand - v_res.quantity, 0);

      update public.inventory
      set
        quantity_on_hand = v_after,
        quantity_reserved = case
          when v_res.status = 'active' then greatest(quantity_reserved - v_res.quantity, 0)
          else quantity_reserved
        end
      where id = v_inv.id;

      if v_res.variant_id is not null then
        update public.product_variants
        set stock = v_after, in_stock = (v_after > 0)
        where id = v_res.variant_id;
      end if;

      select coalesce(sum(quantity_on_hand), 0)
      into v_total_stock
      from public.inventory
      where product_id = v_res.product_id;

      update public.products
      set
        stock = v_total_stock,
        available = (v_total_stock > 0),
        status = case
          when v_total_stock <= 0 and status = 'active' then 'out_of_stock'
          else status
        end
      where id = v_res.product_id;

      insert into public.inventory_movements (
        product_id, variant_id, order_id, delta, quantity_before, quantity_after, reason, note
      ) values (
        v_res.product_id, v_res.variant_id, p_order_id, -v_res.quantity, v_before, v_after, 'order_confirmed', 'Confirmed via Stripe payment'
      );

      if v_after <= v_inv.low_stock_threshold then
        select sku, name into v_prod from public.products where id = v_res.product_id;
        v_alerts := v_alerts || jsonb_build_object(
          'product_id', v_res.product_id,
          'variant_id', v_res.variant_id,
          'sku', coalesce(v_prod.sku, ''),
          'name', coalesce(v_prod.name, ''),
          'remaining', v_after,
          'threshold', v_inv.low_stock_threshold
        );
      end if;
    end if;

    update public.inventory_reservations
    set status = 'confirmed'
    where id = v_res.id;
  end loop;

  return jsonb_build_object('already_confirmed', false, 'low_stock_alerts', v_alerts);
end;
$$;

create or replace function public.release_order_reservation(
  p_order_id uuid,
  p_new_status text default 'released'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res record;
  v_count integer := 0;
begin
  if p_new_status not in ('released', 'expired') then
    p_new_status := 'released';
  end if;

  for v_res in
    select id, product_id, variant_id, quantity
    from public.inventory_reservations
    where order_id = p_order_id and status = 'active'
    order by product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), id
    for update
  loop
    update public.inventory
    set quantity_reserved = greatest(quantity_reserved - v_res.quantity, 0)
    where product_id = v_res.product_id
      and variant_id is not distinct from v_res.variant_id;

    update public.inventory_reservations
    set status = p_new_status
    where id = v_res.id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

create or replace function public.adjust_inventory_manual(
  p_product_id uuid,
  p_variant_id uuid,
  p_new_quantity integer,
  p_reason text default 'manual_adjustment',
  p_note text default null,
  p_actor_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv record;
  v_before integer := 0;
  v_total_stock integer;
begin
  if p_new_quantity < 0 then
    raise exception 'INVALID_QUANTITY';
  end if;

  select id, quantity_on_hand, quantity_reserved
  into v_inv
  from public.inventory
  where product_id = p_product_id
    and variant_id is not distinct from p_variant_id
  for update;

  if not found then
    insert into public.inventory (product_id, variant_id, quantity_on_hand, quantity_reserved)
    values (p_product_id, p_variant_id, p_new_quantity, 0)
    returning id, quantity_on_hand, quantity_reserved into v_inv;
    v_before := 0;
  else
    if p_new_quantity < v_inv.quantity_reserved then
      raise exception 'BELOW_RESERVED:%', v_inv.quantity_reserved;
    end if;
    v_before := v_inv.quantity_on_hand;
    update public.inventory
    set quantity_on_hand = p_new_quantity
    where id = v_inv.id;
  end if;

  if p_variant_id is not null then
    update public.product_variants
    set stock = p_new_quantity, in_stock = (p_new_quantity > 0)
    where id = p_variant_id;
  end if;

  select coalesce(sum(quantity_on_hand), 0)
  into v_total_stock
  from public.inventory
  where product_id = p_product_id;

  update public.products
  set
    stock = v_total_stock,
    available = (v_total_stock > 0),
    status = case
      when v_total_stock <= 0 and status = 'active' then 'out_of_stock'
      when v_total_stock > 0 and status = 'out_of_stock' then 'active'
      else status
    end
  where id = p_product_id;

  insert into public.inventory_movements (
    product_id, variant_id, delta, quantity_before, quantity_after, reason, note, created_by
  ) values (
    p_product_id, p_variant_id, p_new_quantity - v_before, v_before, p_new_quantity, coalesce(p_reason, 'manual_adjustment'), p_note, p_actor_id
  );

  return jsonb_build_object(
    'product_id', p_product_id,
    'variant_id', p_variant_id,
    'quantity_before', v_before,
    'quantity_after', p_new_quantity,
    'total_product_stock', v_total_stock
  );
end;
$$;

create or replace function public.increment_discount_usage(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.discount_codes
  set uses_count = uses_count + 1
  where upper(code) = upper(p_code)
    and active = true
    and (max_uses is null or uses_count < max_uses);

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

-- ----------------------------------------------------------------------------
-- 12. ROW LEVEL SECURITY (RLS) & GRANTS
-- ----------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.customers enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.shipping_rules enable row level security;
alter table public.discount_codes enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.shipments enable row level security;
alter table public.admin_users enable row level security;
alter table public.webhook_events enable row level security;
alter table public.email_logs enable row level security;
alter table public.audit_logs enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages enable row level security;

-- Public catalog read policies (only published & non-hidden/archived products)
drop policy if exists "Public read published products" on public.products;
create policy "Public read published products"
  on public.products for select
  using (published = true and status in ('active', 'out_of_stock'));

drop policy if exists "Public read variants of published products" on public.product_variants;
create policy "Public read variants of published products"
  on public.product_variants for select
  using (
    exists (
      select 1 from public.products p
      where p.id = product_variants.product_id
        and p.published = true
        and p.status in ('active', 'out_of_stock')
    )
  );

drop policy if exists "Public read images of published products" on public.product_images;
create policy "Public read images of published products"
  on public.product_images for select
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
        and p.published = true
        and p.status in ('active', 'out_of_stock')
    )
  );

-- Authenticated customer policies (own profile, addresses, and orders only)
drop policy if exists "Customers read own profile" on public.customers;
create policy "Customers read own profile"
  on public.customers for select
  to authenticated
  using (auth_user_id = auth.uid());

drop policy if exists "Customers update own profile" on public.customers;
create policy "Customers update own profile"
  on public.customers for update
  to authenticated
  using (auth_user_id = auth.uid());

drop policy if exists "Customers manage own addresses" on public.customer_addresses;
create policy "Customers manage own addresses"
  on public.customer_addresses for all
  to authenticated
  using (
    exists (
      select 1 from public.customers c
      where c.id = customer_addresses.customer_id and c.auth_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.customers c
      where c.id = customer_addresses.customer_id and c.auth_user_id = auth.uid()
    )
  );

drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders"
  on public.orders for select
  to authenticated
  using (
    exists (
      select 1 from public.customers c
      where c.id = orders.customer_id and c.auth_user_id = auth.uid()
    )
  );

drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      join public.customers c on c.id = o.customer_id
      where o.id = order_items.order_id and c.auth_user_id = auth.uid()
    )
  );

drop policy if exists "Customers read own shipments" on public.shipments;
create policy "Customers read own shipments"
  on public.shipments for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      join public.customers c on c.id = o.customer_id
      where o.id = shipments.order_id and c.auth_user_id = auth.uid()
    )
  );

-- Storage bucket for product photos (public read, uploads via signed URLs issued by server)
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read product storage images" on storage.objects;
create policy "Public read product storage images"
  on storage.objects for select
  using (bucket_id = 'products');

-- Explicit grants
grant usage on schema public to anon, authenticated, service_role;
grant select on public.products, public.product_variants, public.product_images, public.public_catalog_inventory to anon, authenticated;
grant select, update on public.customers to authenticated;
grant select, insert, update, delete on public.customer_addresses to authenticated;
grant select on public.orders, public.order_items, public.shipments to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
