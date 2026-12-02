import { useEffect, useState } from 'react';
import { normalizeSearchText } from '@/lib/search';
import { searchCatalog } from '@/services/catalog';
import type { Product } from '@/types/product';

export function useProductSearch(query: string): {
  results: Product[];
  isSearching: boolean;
  hasQuery: boolean;
  normalizedQuery: string;
} {
  const normalizedQuery = normalizeSearchText(query);
  const hasQuery = normalizedQuery.length > 0;
  const [results, setResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!hasQuery) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = window.setTimeout(() => {
      searchCatalog(query, 16, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) setResults(items);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          if (!controller.signal.aborted) setResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsSearching(false);
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [hasQuery, query]);

  return { results, isSearching, hasQuery, normalizedQuery };
}
