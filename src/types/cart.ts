import type { BrandId } from './product';

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  brand: BrandId;
  collection: string;
  image: string;
  price: number | null;
  salePrice?: number | null;
  currency: 'MXN' | 'USD';
  quantity: number;
  variantId?: string;
  variantLabel?: string;
  isDemo: boolean;
}

export interface CartState {
  items: CartItem[];
  isOpen: boolean;
  discountCode: string;
}
