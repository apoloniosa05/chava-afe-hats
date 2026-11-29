import { ASSETS } from '@/config/assets';
import type { Product } from '@/types/product';

export const PRODUCTS: Product[] = [
  {
    id: 'chava-001',
    sku: 'CHAVA-001',
    slug: 'chava-001',
    name: 'CHAVA-001',
    brand: 'chava',
    collection: 'CHAVA HATS',
    description:
      'Pieza representativa de CHAVA HATS con emblema frontal bordado. Vista frontal y ángulo disponibles en catálogo de referencia.',
    price: null,
    currency: 'MXN',
    images: [
      {
        src: ASSETS.products.chava001.front,
        alt: 'Gorra CHAVA HATS modelo CHAVA-001 vista frontal',
        view: 'front',
      },
      {
        src: ASSETS.products.chava001.angle,
        alt: 'Gorra CHAVA HATS modelo CHAVA-001 vista en ángulo',
        view: 'angle',
      },
    ],
    variants: [],
    stock: null,
    available: null,
    published: true,
    featured: true,
    isDemo: true,
  },
  {
    id: 'afe-001',
    sku: 'AFE-001',
    slug: 'afe-001',
    name: 'AFE-001',
    brand: 'afe',
    collection: 'AFE HATS',
    description:
      'Pieza representativa de AFE HATS con emblema de casco espartano y laureles en acabado metálico. Vista frontal y ángulo disponibles.',
    price: null,
    currency: 'MXN',
    images: [
      {
        src: ASSETS.products.afe001.front,
        alt: 'Gorra AFE HATS modelo AFE-001 vista frontal',
        view: 'front',
      },
      {
        src: ASSETS.products.afe001.angle,
        alt: 'Gorra AFE HATS modelo AFE-001 vista en ángulo',
        view: 'angle',
      },
    ],
    variants: [],
    stock: null,
    available: null,
    published: true,
    featured: true,
    isDemo: true,
  },
];

export function getPublishedProducts(): Product[] {
  return PRODUCTS.filter((product) => product.published);
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id && product.published);
}
