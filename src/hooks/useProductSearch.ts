import { useMemo } from 'react';
import { getPublishedProducts } from '@/data/products';
import { normalizeSearchText, searchProducts } from '@/lib/search';
import type { Product } from '@/types/product';

export function useProductSearch(query: string): {
  results: Product[];
  hasQuery: boolean;
  normalizedQuery: string;
} {
  const publishedProducts = useMemo(() => getPublishedProducts(), []);
  const normalizedQuery = normalizeSearchText(query);
  const hasQuery = normalizedQuery.length > 0;

  const results = useMemo(() => {
    if (!hasQuery) return [];
    return searchProducts(query, publishedProducts);
  }, [hasQuery, publishedProducts, query]);

  return { results, hasQuery, normalizedQuery };
}
