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
  {
    id: 'mexico-cap',
    sku: 'AFE-MEX-001',
    slug: 'mexico-cap',
    name: 'Mexico Cap',
    brand: 'afe',
    collection: 'AFE HATS',
    model: 'Mexico Cap',
    category: 'Caps',
    description:
      'Structured streetwear cap featuring a 3D embroidered M emblem, tonal side embroidery, and suede-finish visor. Available in 6 colorways.',
    price: 60,
    currency: 'USD',
    images: [
      {
        src: ASSETS.products.mexicoCap.greenRed,
        alt: 'AFE HATS Mexico Cap — Green / Mexico Red',
        view: 'front',
      },
      {
        src: ASSETS.products.mexicoCap.tanRed,
        alt: 'AFE HATS Mexico Cap — Tan / Mexico Red',
        view: 'front',
      },
      {
        src: ASSETS.products.mexicoCap.allBlack,
        alt: 'AFE HATS Mexico Cap — All Black',
        view: 'front',
      },
      {
        src: ASSETS.products.mexicoCap.camoBlack,
        alt: 'AFE HATS Mexico Cap — Camo / Black',
        view: 'front',
      },
      {
        src: ASSETS.products.mexicoCap.creamBrown,
        alt: 'AFE HATS Mexico Cap — Cream / Brown',
        view: 'front',
      },
      {
        src: ASSETS.products.mexicoCap.bluePink,
        alt: 'AFE HATS Mexico Cap — Blue / Pink',
        view: 'front',
      },
    ],
    variants: [
      {
        id: 'afe-mex-grnred',
        sku: 'AFE-MEX-GRNRED',
        name: 'Mexico Cap — Green / Mexico Red',
        colorName: 'Green / Mexico Red',
        sizeLabel: 'One Size',
        imageUrl: ASSETS.products.mexicoCap.greenRed,
        stock: 10,
        inStock: true,
        isPrimary: true,
      },
      {
        id: 'afe-mex-tanred',
        sku: 'AFE-MEX-TANRED',
        name: 'Mexico Cap — Tan / Mexico Red',
        colorName: 'Tan / Mexico Red',
        sizeLabel: 'One Size',
        imageUrl: ASSETS.products.mexicoCap.tanRed,
        stock: 10,
        inStock: true,
        isPrimary: false,
      },
      {
        id: 'afe-mex-blk',
        sku: 'AFE-MEX-BLK',
        name: 'Mexico Cap — All Black',
        colorName: 'All Black',
        sizeLabel: 'One Size',
        imageUrl: ASSETS.products.mexicoCap.allBlack,
        stock: 10,
        inStock: true,
        isPrimary: false,
      },
      {
        id: 'afe-mex-camo',
        sku: 'AFE-MEX-CAMO',
        name: 'Mexico Cap — Camo / Black',
        colorName: 'Camo / Black',
        sizeLabel: 'One Size',
        imageUrl: ASSETS.products.mexicoCap.camoBlack,
        stock: 10,
        inStock: true,
        isPrimary: false,
      },
      {
        id: 'afe-mex-crmbrn',
        sku: 'AFE-MEX-CRMBRN',
        name: 'Mexico Cap — Cream / Brown',
        colorName: 'Cream / Brown',
        sizeLabel: 'One Size',
        imageUrl: ASSETS.products.mexicoCap.creamBrown,
        stock: 10,
        inStock: true,
        isPrimary: false,
      },
      {
        id: 'afe-mex-blupnk',
        sku: 'AFE-MEX-BLUPNK',
        name: 'Mexico Cap — Blue / Pink',
        colorName: 'Blue / Pink',
        sizeLabel: 'One Size',
        imageUrl: ASSETS.products.mexicoCap.bluePink,
        stock: 10,
        inStock: true,
        isPrimary: false,
      },
    ],
    stock: 60,
    available: true,
    published: true,
    featured: true,
    status: 'active',
    isDemo: false,
  },
];

export function getPublishedProducts(): Product[] {
  return PRODUCTS.filter((product) => product.published);
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id && product.published);
}
