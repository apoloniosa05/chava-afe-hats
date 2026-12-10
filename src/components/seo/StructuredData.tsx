import { useEffect } from 'react';
import { SITE_CONFIG } from '@/config/site';
import type { Product } from '@/types/product';

export function StructuredData({ products = [] }: { products?: Product[] }) {
  useEffect(() => {
    const origin = SITE_CONFIG.domain || window.location.origin;

    const orgSchema = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: origin,
      logo: `${origin}/images/logos/logo-chava-premium.png`,
      slogan: SITE_CONFIG.slogan,
      sameAs: SITE_CONFIG.socialLinks.map((s) => s.href),
    };

    const productSchemas = products
      .filter((p) => p.price !== null && !p.isDemo)
      .slice(0, 24)
      .map((p) => ({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.name,
        sku: p.sku,
        brand: {
          '@type': 'Brand',
          name: p.collection,
        },
        description: p.description || `${p.name} by ${p.collection}`,
        image: p.images[0]?.src ? `${origin}${p.images[0].src.startsWith('/') ? p.images[0].src : ''}` : undefined,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'USD',
          price: p.salePrice ?? p.price,
          availability:
            p.available && (p.stock ?? 0) > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
      }));

    const scriptId = 'chava-afe-structured-data';
    let el = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!el) {
      el = document.createElement('script');
      el.id = scriptId;
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify([orgSchema, ...productSchemas]);

    return () => {
      el?.remove();
    };
  }, [products]);

  return null;
}
