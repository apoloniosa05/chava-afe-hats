import type { Product } from '@/types/product';

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchProducts(query: string, products: Product[]): Product[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];

  const tokens = normalizedQuery.split(' ').filter(Boolean);

  return products.filter((product) => {
    if (!product.published) return false;

    const searchableFields = [
      product.name,
      product.id,
      product.sku,
      product.brand,
      product.collection,
      product.description ?? '',
    ];

    const haystack = normalizeSearchText(searchableFields.join(' '));
    return tokens.every((token) => haystack.includes(token));
  });
}
