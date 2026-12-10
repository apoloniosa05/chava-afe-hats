-- ============================================================================
-- CHAVA HATS × AFE HATS — Migration 002: Official Shippo Shipping Integration
-- Idempotent: safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

-- 1. Store settings: Shippo vs Manual mode + Origin Address & Default Cap Parcel
alter table public.store_settings
  add column if not exists shipping_mode text not null default 'manual'
    check (shipping_mode in ('manual', 'shippo'));

alter table public.store_settings
  add column if not exists shippo_config jsonb not null default '{
    "origin_address": {
      "name": "CHAVA HATS x AFE HATS",
      "company": "CHAVA HATS x AFE HATS",
      "street1": "",
      "street2": "",
      "city": "",
      "state": "CA",
      "zip": "",
      "country": "US",
      "phone": "",
      "email": ""
    },
    "default_parcel": {
      "length_in": 8,
      "width_in": 8,
      "height_in": 5,
      "weight_oz_per_cap": 8,
      "box_weight_oz": 4
    },
    "label_file_type": "PDF_4x6",
    "allowed_carriers": [],
    "free_shipping_threshold_cents": null,
    "fallback_to_manual": true
  }'::jsonb;

-- 2. Orders: preserve selected Shippo rate & carrier details
alter table public.orders
  add column if not exists shipping_provider text not null default 'manual';

alter table public.orders
  add column if not exists shippo_rate_id text;

alter table public.orders
  add column if not exists shippo_shipment_id text;

alter table public.orders
  add column if not exists selected_carrier text;

alter table public.orders
  add column if not exists selected_service text;

-- 3. Shipments: official Shippo transaction, PDF label URL, and live tracking status
alter table public.shipments
  add column if not exists provider text not null default 'manual';

alter table public.shipments
  add column if not exists shippo_transaction_id text;

alter table public.shipments
  add column if not exists shippo_rate_id text;

alter table public.shipments
  add column if not exists label_url text;

alter table public.shipments
  add column if not exists tracking_status text;

alter table public.shipments
  add column if not exists tracking_status_details text;

alter table public.shipments
  add column if not exists last_tracking_event_at timestamptz;

create unique index if not exists idx_shipments_shippo_tx_unique
  on public.shipments (shippo_transaction_id)
  where shippo_transaction_id is not null;

create index if not exists idx_shipments_tracking_number
  on public.shipments (tracking_number);
