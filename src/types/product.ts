export type BrandId = 'chava' | 'afe' | 'collaboration';
export type ProductStatus = 'active' | 'out_of_stock' | 'hidden' | 'archived';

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
  sizeLabel?: string;
  imageUrl?: string;
  stock?: number | null;
  inStock: boolean | null;
  isPrimary?: boolean;
  priceOverride?: number | null;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: BrandId;
  collection: string;
  model?: string | null;
  category?: string;
  description: string | null;
  price: number | null;
  salePrice?: number | null;
  currency: 'MXN' | 'USD';
  images: ProductImage[];
  variants: ProductVariant[];
  stock: number | null;
  available: boolean | null;
  status?: ProductStatus;
  lowStockThreshold?: number;
  taxCode?: string;
  taxable?: boolean;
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
