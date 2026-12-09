import { z } from 'zod';
import { requireAdmin } from '../../server/lib/adminAuth.js';
import { writeAuditLog } from '../../server/lib/audit.js';
import { getServerEnv } from '../../server/lib/env.js';
import { errorResponse, jsonResponse, parseJsonBody } from '../../server/lib/http.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';
import { adminProductCreateSchema, adminStockAdjustmentSchema } from '../../server/lib/validation.js';

const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  productSlug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
});

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin', 'fulfillment']);
    if (!auth.ok) return auth.response;

    const supabase = getSupabaseAdmin();
    const url = new URL(request.url);
    const productId = url.searchParams.get('productId');

    if (url.searchParams.get('resource') === 'movements') {
      let movQuery = supabase
        .from('inventory_movements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (productId) {
        movQuery = movQuery.eq('product_id', productId);
      }
      const { data, error } = await movQuery;
      if (error) return errorResponse('Failed to load inventory movements', 500);
      return jsonResponse({ movements: data ?? [] });
    }

    const [{ data: products, error: prodErr }, { data: inventoryRows }] = await Promise.all([
      supabase
        .from('products')
        .select('*, product_variants(*), product_images(*)')
        .order('created_at', { ascending: false }),
      supabase.from('inventory').select('*'),
    ]);

    if (prodErr) {
      console.error('[api/admin/products] GET error:', prodErr);
      return errorResponse('Failed to load products', 500);
    }

    const invMap = new Map<string, Record<string, unknown>>();
    for (const inv of inventoryRows ?? []) {
      invMap.set(`${inv.product_id}::${inv.variant_id ?? 'none'}`, inv as Record<string, unknown>);
    }

    const enriched = (products ?? []).map((p) => {
      const variants = ((p.product_variants as Array<Record<string, unknown>>) ?? []).map((v) => {
        const inv = invMap.get(`${p.id}::${v.id}`);
        return {
          ...v,
          quantity_on_hand: inv ? Number(inv.quantity_on_hand) : Number(v.stock ?? 0),
          quantity_reserved: inv ? Number(inv.quantity_reserved) : 0,
        };
      });
      const rootInv = invMap.get(`${p.id}::none`);
      return {
        ...p,
        product_variants: variants,
        quantity_on_hand:
          variants.length > 0
            ? variants.reduce((sum, v) => sum + v.quantity_on_hand, 0)
            : rootInv
              ? Number(rootInv.quantity_on_hand)
              : Number(p.stock ?? 0),
        quantity_reserved:
          variants.length > 0
            ? variants.reduce((sum, v) => sum + v.quantity_reserved, 0)
            : rootInv
              ? Number(rootInv.quantity_reserved)
              : 0,
      };
    });

    return jsonResponse({ products: enriched });
  } catch (err) {
    console.error('[api/admin/products] GET unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin']);
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const action = url.searchParams.get('action');
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const supabase = getSupabaseAdmin();

    if (action === 'upload-url') {
      const parsed = uploadRequestSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid upload request', 400);
      }
      const ext = parsed.data.fileName.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'webp';
      const objectPath = `uploads/${parsed.data.productSlug}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { data, error } = await supabase.storage.from('products').createSignedUploadUrl(objectPath);
      if (error || !data) {
        console.error('[api/admin/products] Signed upload URL error:', error);
        return errorResponse('Unable to create storage upload URL', 500);
      }

      const env = getServerEnv();
      const publicUrl = `${env.supabaseUrl}/storage/v1/object/public/products/${objectPath}`;
      return jsonResponse({
        signedUrl: data.signedUrl,
        token: data.token,
        path: objectPath,
        publicUrl,
      });
    }

    const parsed = adminProductCreateSchema.safeParse(parsedBody.data);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid product payload', 400);
    }
    const input = parsed.data;
    const totalVariantStock =
      input.variants.length > 0
        ? input.variants.reduce((sum, v) => sum + v.stock, 0)
        : input.initialStock;

    const { data: product, error: prodErr } = await supabase
      .from('products')
      .insert({
        slug: input.slug,
        sku: input.sku,
        name: input.name,
        brand: input.brand,
        collection: input.collection,
        model: input.model || null,
        category: input.category,
        description: input.description || null,
        price_cents: input.priceCents,
        sale_price_cents: input.salePriceCents ?? null,
        cost_cents: input.costCents ?? null,
        currency: 'USD',
        tax_code: input.taxCode,
        taxable: input.taxable,
        low_stock_threshold: input.lowStockThreshold,
        status: input.status,
        published: input.status === 'active' || input.status === 'out_of_stock',
        available: totalVariantStock > 0 && input.status === 'active',
        stock: totalVariantStock,
        featured: input.featured,
      })
      .select('*')
      .single();

    if (prodErr || !product) {
      console.error('[api/admin/products] Insert product failed:', prodErr);
      return errorResponse(prodErr?.message ?? 'Unable to create product', 400);
    }

    const variantIdBySku = new Map<string, string>();
    if (input.variants.length > 0) {
      const variantRows = input.variants.map((v, idx) => ({
        product_id: product.id,
        sku: v.sku,
        name: v.name,
        color_name: v.colorName,
        size_label: v.sizeLabel,
        image_url: v.imageUrl,
        stock: v.stock,
        in_stock: v.stock > 0,
        is_primary: v.isPrimary || idx === 0,
        sort_order: idx,
      }));
      const { data: insertedVariants, error: varErr } = await supabase
        .from('product_variants')
        .insert(variantRows)
        .select('id, sku, stock');
      if (varErr) {
        console.error('[api/admin/products] Insert variants failed:', varErr);
        return errorResponse(varErr.message, 400);
      }

      for (const v of insertedVariants ?? []) {
        variantIdBySku.set(String(v.sku), String(v.id));
        await supabase.rpc('adjust_inventory_manual', {
          p_product_id: product.id,
          p_variant_id: v.id,
          p_new_quantity: Number(v.stock),
          p_reason: 'initial_stock',
          p_note: 'Created via admin panel',
          p_actor_id: auth.admin.authUserId,
        });
      }
    } else {
      await supabase.rpc('adjust_inventory_manual', {
        p_product_id: product.id,
        p_variant_id: null,
        p_new_quantity: input.initialStock,
        p_reason: 'initial_stock',
        p_note: 'Created via admin panel',
        p_actor_id: auth.admin.authUserId,
      });
    }

    if (input.images.length > 0) {
      const imgRows = input.images.map((img, idx) => ({
        product_id: product.id,
        variant_id: img.variantSku ? variantIdBySku.get(img.variantSku) ?? null : null,
        src: img.src,
        alt: img.alt,
        view: img.view,
        sort_order: idx,
      }));
      await supabase.from('product_images').insert(imgRows);
    }

    await writeAuditLog({
      request,
      actorUserId: auth.admin.authUserId,
      actorEmail: auth.admin.email,
      action: 'product_created',
      resourceType: 'products',
      resourceId: String(product.id),
      changes: { sku: input.sku, name: input.name },
    });

    return jsonResponse({ product }, 201);
  } catch (err) {
    console.error('[api/admin/products] POST unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin']);
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const action = url.searchParams.get('action');
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;
    const supabase = getSupabaseAdmin();

    if (action === 'adjust-stock') {
      const parsed = adminStockAdjustmentSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid stock adjustment', 400);
      }

      const { data, error } = await supabase.rpc('adjust_inventory_manual', {
        p_product_id: parsed.data.productId,
        p_variant_id: parsed.data.variantId ?? null,
        p_new_quantity: parsed.data.newQuantity,
        p_reason: parsed.data.reason,
        p_note: parsed.data.note || null,
        p_actor_id: auth.admin.authUserId,
      });

      if (error) {
        console.error('[api/admin/products] adjust_inventory_manual failed:', error);
        const msg = error.message.includes('BELOW_RESERVED')
          ? 'Cannot set stock lower than units currently reserved in active checkouts.'
          : error.message;
        return errorResponse(msg, 409);
      }

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'inventory_adjusted',
        resourceType: 'inventory',
        resourceId: parsed.data.productId,
        changes: data as Record<string, unknown>,
      });

      return jsonResponse({ result: data });
    }

    const body = parsedBody.data as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) {
      return errorResponse('Product id is required', 400);
    }

    const updateFields: Record<string, unknown> = {};
    if (typeof body.name === 'string') updateFields.name = body.name.trim();
    if (typeof body.sku === 'string') updateFields.sku = body.sku.trim();
    if (typeof body.brand === 'string' && ['chava', 'afe', 'collaboration'].includes(body.brand)) {
      updateFields.brand = body.brand;
    }
    if (typeof body.collection === 'string') updateFields.collection = body.collection.trim();
    if (typeof body.model === 'string' || body.model === null) updateFields.model = body.model;
    if (typeof body.category === 'string') updateFields.category = body.category.trim();
    if (typeof body.description === 'string' || body.description === null) {
      updateFields.description = body.description;
    }
    if (typeof body.priceCents === 'number' && Number.isInteger(body.priceCents) && body.priceCents >= 0) {
      updateFields.price_cents = body.priceCents;
    }
    if (body.salePriceCents === null) {
      updateFields.sale_price_cents = null;
    } else if (
      typeof body.salePriceCents === 'number' &&
      Number.isInteger(body.salePriceCents) &&
      body.salePriceCents >= 0
    ) {
      updateFields.sale_price_cents = body.salePriceCents;
    }
    if (body.costCents === null) {
      updateFields.cost_cents = null;
    } else if (typeof body.costCents === 'number' && Number.isInteger(body.costCents) && body.costCents >= 0) {
      updateFields.cost_cents = body.costCents;
    }
    if (typeof body.taxCode === 'string') updateFields.tax_code = body.taxCode.trim();
    if (typeof body.taxable === 'boolean') updateFields.taxable = body.taxable;
    if (typeof body.lowStockThreshold === 'number' && Number.isInteger(body.lowStockThreshold)) {
      updateFields.low_stock_threshold = Math.max(0, body.lowStockThreshold);
    }
    if (typeof body.featured === 'boolean') updateFields.featured = body.featured;
    if (
      typeof body.status === 'string' &&
      ['active', 'out_of_stock', 'hidden', 'archived'].includes(body.status)
    ) {
      updateFields.status = body.status;
      updateFields.published = body.status === 'active' || body.status === 'out_of_stock';
      updateFields.available = body.status === 'active';
      updateFields.archived_at = body.status === 'archived' ? new Date().toISOString() : null;
    }

    const { data: updated, error: updErr } = await supabase
      .from('products')
      .update(updateFields)
      .eq('id', id)
      .select('*')
      .single();

    if (updErr) {
      console.error('[api/admin/products] PATCH failed:', updErr);
      return errorResponse(updErr.message, 400);
    }

    if (Array.isArray(body.images)) {
      await supabase.from('product_images').delete().eq('product_id', id);
      const imageRows = body.images
        .filter((img): img is Record<string, unknown> => Boolean(img && typeof img === 'object'))
        .map((img, idx) => ({
          product_id: id,
          variant_id: typeof img.variantId === 'string' ? img.variantId : null,
          src: String(img.src ?? ''),
          alt: String(img.alt ?? updated.name),
          view: img.view === 'angle' ? 'angle' : 'front',
          sort_order: idx,
        }))
        .filter((img) => img.src);
      if (imageRows.length > 0) {
        await supabase.from('product_images').insert(imageRows);
      }
    }

    if (Array.isArray(body.variants)) {
      for (let idx = 0; idx < body.variants.length; idx++) {
        const v = body.variants[idx] as Record<string, unknown>;
        if (!v || typeof v.sku !== 'string') continue;
        if (typeof v.id === 'string') {
          await supabase
            .from('product_variants')
            .update({
              sku: v.sku.trim(),
              name: String(v.name ?? ''),
              color_name: String(v.colorName ?? ''),
              size_label: String(v.sizeLabel ?? 'One Size'),
              image_url: String(v.imageUrl ?? ''),
              is_primary: Boolean(v.isPrimary),
              sort_order: idx,
            })
            .eq('id', v.id);
        } else {
          const initialVarStock = typeof v.stock === 'number' ? Math.max(0, v.stock) : 0;
          const { data: newVar } = await supabase
            .from('product_variants')
            .insert({
              product_id: id,
              sku: v.sku.trim(),
              name: String(v.name ?? ''),
              color_name: String(v.colorName ?? ''),
              size_label: String(v.sizeLabel ?? 'One Size'),
              image_url: String(v.imageUrl ?? ''),
              stock: initialVarStock,
              in_stock: initialVarStock > 0,
              is_primary: Boolean(v.isPrimary),
              sort_order: idx,
            })
            .select('id')
            .single();
          if (newVar) {
            await supabase.rpc('adjust_inventory_manual', {
              p_product_id: id,
              p_variant_id: newVar.id,
              p_new_quantity: initialVarStock,
              p_reason: 'variant_created',
              p_note: 'Variant added in admin',
              p_actor_id: auth.admin.authUserId,
            });
          }
        }
      }
    }

    await writeAuditLog({
      request,
      actorUserId: auth.admin.authUserId,
      actorEmail: auth.admin.email,
      action: 'product_updated',
      resourceType: 'products',
      resourceId: id,
      changes: updateFields,
    });

    return jsonResponse({ product: updated });
  } catch (err) {
    console.error('[api/admin/products] PATCH unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin']);
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return errorResponse('Product id is required', 400);
    }

    const supabase = getSupabaseAdmin();
    // Soft-archive to preserve historical order references
    const { data, error } = await supabase
      .from('products')
      .update({
        status: 'archived',
        published: false,
        available: false,
        archived_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      return errorResponse(error.message, 400);
    }

    await writeAuditLog({
      request,
      actorUserId: auth.admin.authUserId,
      actorEmail: auth.admin.email,
      action: 'product_archived',
      resourceType: 'products',
      resourceId: id,
    });

    return jsonResponse({ product: data });
  } catch (err) {
    console.error('[api/admin/products] DELETE unexpected:', err);
    return errorResponse('Server error', 500);
  }
}
