-- CHAVA HATS × AFE HATS — Supabase PostgreSQL Schema & Storage Setup
-- Ejecuta este script completo en: Supabase -> SQL Editor -> New query -> Run

-- 1. Tabla principal de productos (modelos)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sku text not null unique,
  name text not null,
  brand text not null check (brand in ('chava', 'afe', 'collaboration')),
  collection text not null,
  description text,
  price numeric(10, 2) not null,
  currency text not null default 'USD' check (currency in ('MXN', 'USD')),
  stock integer not null default 0,
  available boolean not null default true,
  published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Variantes por color de cada modelo
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  name text not null,
  color_name text not null,
  image_url text not null,
  stock integer not null default 10,
  in_stock boolean not null default true,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Galería de imágenes por producto / variante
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

-- Índices para consultas rápidas desde la tienda
create index if not exists idx_products_brand_published on public.products (brand, published);
create index if not exists idx_variants_product_id on public.product_variants (product_id);
create index if not exists idx_images_product_id on public.product_images (product_id);

-- 4. Seguridad (RLS): lectura pública solo de productos publicados
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;

drop policy if exists "Public read published products" on public.products;
create policy "Public read published products"
  on public.products for select
  using (published = true);

drop policy if exists "Public read variants of published products" on public.product_variants;
create policy "Public read variants of published products"
  on public.product_variants for select
  using (
    exists (
      select 1 from public.products p
      where p.id = product_variants.product_id and p.published = true
    )
  );

drop policy if exists "Public read images of published products" on public.product_images;
create policy "Public read images of published products"
  on public.product_images for select
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id and p.published = true
    )
  );

-- 5. Bucket público de imágenes en Supabase Storage
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read product storage images" on storage.objects;
create policy "Public read product storage images"
  on storage.objects for select
  using (bucket_id = 'products');

-- 6. Permisos explícitos de esquema y tablas para API REST (PostgREST)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.products, public.product_variants, public.product_images to anon, authenticated;
grant all on public.products, public.product_variants, public.product_images to service_role;
