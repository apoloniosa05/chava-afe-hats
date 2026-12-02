export type BrandId = 'chava' | 'afe' | 'collaboration';

export interface ProductImage {
  src: string;
  alt: string;
  view: 'front' | 'angle';
}

export interface ProductVariant {
  id: string;
  sku?: string;
  name: string;
  colorName: string;
  imageUrl?: string;
  stock?: number | null;
  inStock: boolean | null;
  isPrimary?: boolean;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: BrandId;
  collection: string;
  description: string | null;
  price: number | null;
  currency: 'MXN' | 'USD';
  images: ProductImage[];
  variants: ProductVariant[];
  stock: number | null;
  available: boolean | null;
  published: boolean;
  featured: boolean;
  isDemo: boolean;
}

export interface Collection {
  id: BrandId;
  slug: string;
  name: string;
  tagline: string;
  image: string;
  logo?: string;
}
