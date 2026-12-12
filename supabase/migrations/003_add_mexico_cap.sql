-- ============================================================================
-- CHAVA HATS × AFE HATS — Migration 003: Add Mexico Cap (6 Colorways)
-- Price: $60.00 USD | Stock: 10 units per colorway (60 total) | Brand: AFE HATS
-- Idempotent: safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

do $$
declare
  v_product_id uuid;
  v_var_grnred uuid;
  v_var_tanred uuid;
  v_var_blk uuid;
  v_var_camo uuid;
  v_var_crmbrn uuid;
  v_var_blupnk uuid;
begin
  -- 1. Upsert parent product
  insert into public.products (
    slug,
    sku,
    name,
    brand,
    collection,
    model,
    category,
    description,
    price,
    price_cents,
    currency,
    stock,
    available,
    published,
    featured,
    status
  )
  values (
    'mexico-cap',
    'AFE-MEX-001',
    'Mexico Cap',
    'afe',
    'AFE HATS',
    'Mexico Cap',
    'Caps',
    'Structured streetwear cap featuring a 3D embroidered M emblem, tonal side embroidery, and suede-finish visor. Available in 6 colorways.',
    60.00,
    6000,
    'USD',
    60,
    true,
    true,
    true,
    'active'
  )
  on conflict (slug) do update set
    sku = excluded.sku,
    name = excluded.name,
    brand = excluded.brand,
    collection = excluded.collection,
    model = excluded.model,
    category = excluded.category,
    description = excluded.description,
    price = excluded.price,
    price_cents = excluded.price_cents,
    currency = excluded.currency,
    stock = excluded.stock,
    available = excluded.available,
    published = excluded.published,
    featured = excluded.featured,
    status = excluded.status
  returning id into v_product_id;

  -- 2. Upsert all 6 color variants (10 stock each)
  insert into public.product_variants (
    product_id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order
  )
  values (
    v_product_id, 'AFE-MEX-GRNRED', 'Mexico Cap — Green / Mexico Red', 'Green / Mexico Red', 'One Size',
    '/images/products/mexico-cap/green-red.webp', 10, true, true, 0
  )
  on conflict (sku) do update set
    product_id = excluded.product_id,
    name = excluded.name,
    color_name = excluded.color_name,
    size_label = excluded.size_label,
    image_url = excluded.image_url,
    stock = excluded.stock,
    in_stock = excluded.in_stock,
    is_primary = excluded.is_primary,
    sort_order = excluded.sort_order
  returning id into v_var_grnred;

  insert into public.product_variants (
    product_id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order
  )
  values (
    v_product_id, 'AFE-MEX-TANRED', 'Mexico Cap — Tan / Mexico Red', 'Tan / Mexico Red', 'One Size',
    '/images/products/mexico-cap/tan-red.webp', 10, true, false, 1
  )
  on conflict (sku) do update set
    product_id = excluded.product_id,
    name = excluded.name,
    color_name = excluded.color_name,
    size_label = excluded.size_label,
    image_url = excluded.image_url,
    stock = excluded.stock,
    in_stock = excluded.in_stock,
    is_primary = excluded.is_primary,
    sort_order = excluded.sort_order
  returning id into v_var_tanred;

  insert into public.product_variants (
    product_id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order
  )
  values (
    v_product_id, 'AFE-MEX-BLK', 'Mexico Cap — All Black', 'All Black', 'One Size',
    '/images/products/mexico-cap/all-black.webp', 10, true, false, 2
  )
  on conflict (sku) do update set
    product_id = excluded.product_id,
    name = excluded.name,
    color_name = excluded.color_name,
    size_label = excluded.size_label,
    image_url = excluded.image_url,
    stock = excluded.stock,
    in_stock = excluded.in_stock,
    is_primary = excluded.is_primary,
    sort_order = excluded.sort_order
  returning id into v_var_blk;

  insert into public.product_variants (
    product_id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order
  )
  values (
    v_product_id, 'AFE-MEX-CAMO', 'Mexico Cap — Camo / Black', 'Camo / Black', 'One Size',
    '/images/products/mexico-cap/camo-black.webp', 10, true, false, 3
  )
  on conflict (sku) do update set
    product_id = excluded.product_id,
    name = excluded.name,
    color_name = excluded.color_name,
    size_label = excluded.size_label,
    image_url = excluded.image_url,
    stock = excluded.stock,
    in_stock = excluded.in_stock,
    is_primary = excluded.is_primary,
    sort_order = excluded.sort_order
  returning id into v_var_camo;

  insert into public.product_variants (
    product_id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order
  )
  values (
    v_product_id, 'AFE-MEX-CRMBRN', 'Mexico Cap — Cream / Brown', 'Cream / Brown', 'One Size',
    '/images/products/mexico-cap/cream-brown.webp', 10, true, false, 4
  )
  on conflict (sku) do update set
    product_id = excluded.product_id,
    name = excluded.name,
    color_name = excluded.color_name,
    size_label = excluded.size_label,
    image_url = excluded.image_url,
    stock = excluded.stock,
    in_stock = excluded.in_stock,
    is_primary = excluded.is_primary,
    sort_order = excluded.sort_order
  returning id into v_var_crmbrn;

  insert into public.product_variants (
    product_id, sku, name, color_name, size_label, image_url, stock, in_stock, is_primary, sort_order
  )
  values (
    v_product_id, 'AFE-MEX-BLUPNK', 'Mexico Cap — Blue / Pink', 'Blue / Pink', 'One Size',
    '/images/products/mexico-cap/blue-pink.webp', 10, true, false, 5
  )
  on conflict (sku) do update set
    product_id = excluded.product_id,
    name = excluded.name,
    color_name = excluded.color_name,
    size_label = excluded.size_label,
    image_url = excluded.image_url,
    stock = excluded.stock,
    in_stock = excluded.in_stock,
    is_primary = excluded.is_primary,
    sort_order = excluded.sort_order
  returning id into v_var_blupnk;

  -- 3. Replace gallery images cleanly for all 6 colorways
  delete from public.product_images where product_id = v_product_id;

  insert into public.product_images (product_id, variant_id, src, alt, view, sort_order)
  values
    (v_product_id, v_var_grnred, '/images/products/mexico-cap/green-red.webp', 'AFE HATS Mexico Cap — Green / Mexico Red', 'front', 0),
    (v_product_id, v_var_tanred, '/images/products/mexico-cap/tan-red.webp', 'AFE HATS Mexico Cap — Tan / Mexico Red', 'front', 1),
    (v_product_id, v_var_blk,    '/images/products/mexico-cap/all-black.webp', 'AFE HATS Mexico Cap — All Black', 'front', 2),
    (v_product_id, v_var_camo,   '/images/products/mexico-cap/camo-black.webp', 'AFE HATS Mexico Cap — Camo / Black', 'front', 3),
    (v_product_id, v_var_crmbrn, '/images/products/mexico-cap/cream-brown.webp', 'AFE HATS Mexico Cap — Cream / Brown', 'front', 4),
    (v_product_id, v_var_blupnk, '/images/products/mexico-cap/blue-pink.webp', 'AFE HATS Mexico Cap — Blue / Pink', 'front', 5);

  -- 4. Upsert atomic inventory rows (10 units on hand per colorway)
  insert into public.inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
  values
    (v_product_id, v_var_grnred, 10, 0, 3),
    (v_product_id, v_var_tanred, 10, 0, 3),
    (v_product_id, v_var_blk,    10, 0, 3),
    (v_product_id, v_var_camo,   10, 0, 3),
    (v_product_id, v_var_crmbrn, 10, 0, 3),
    (v_product_id, v_var_blupnk, 10, 0, 3)
  on conflict (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid))
  do update set
    quantity_on_hand = excluded.quantity_on_hand,
    low_stock_threshold = excluded.low_stock_threshold;
end $$;
