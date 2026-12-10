import type { SocialPlatform } from '@/components/ui/SocialIcons';

export interface NavItem {
  labelKey: 'home' | 'collections' | 'chava' | 'afe' | 'about' | 'products' | 'account' | 'admin';
  href: string;
  filterBrand?: 'all' | 'chava' | 'afe' | 'collaboration';
}

export interface ConfigurableLink {
  labelKey?: 'faq' | 'contact' | 'shippingPolicy' | 'returnsPolicy' | 'privacyPolicy' | 'termsPolicy';
  label?: string;
  href: string | null;
}

export interface SocialLink {
  platform: SocialPlatform;
  label: string;
  handle: string;
  href: string;
}

const isLiveMode = import.meta.env.VITE_COMMERCE_MODE?.trim().toLowerCase() === 'live';

export const SITE_CONFIG = {
  name: 'CHAVA HATS × AFE HATS',
  slogan: 'Dos marcas, dos amigos, una familia',
  locale: 'en-US',
  currency: 'USD' as const,
  commerceMode: (isLiveMode ? 'live' : 'demo') as 'demo' | 'live',
  demoMode: !isLiveMode,
  commerce: {
    cartStorageKey: 'chava-afe-hats-cart-v1',
    discountStorageKey: 'chava-afe-hats-discount-v1',
    autoOpenCartOnAdd: false,
    checkoutEnabled: true,
  },
  domain: import.meta.env.VITE_SITE_URL?.trim() || null,
  announcement: {
    enabled: true,
  },
  navigation: [
    { labelKey: 'home', href: '/#inicio' },
    { labelKey: 'collections', href: '/#colecciones' },
    { labelKey: 'chava', href: '/#productos', filterBrand: 'chava' },
    { labelKey: 'afe', href: '/#productos', filterBrand: 'afe' },
    { labelKey: 'about', href: '/#historia' },
    { labelKey: 'admin', href: '/admin' },
  ] satisfies NavItem[],
  footerNavigation: [
    { labelKey: 'home', href: '/#inicio' },
    { labelKey: 'products', href: '/#productos' },
    { labelKey: 'collections', href: '/#colecciones' },
    { labelKey: 'about', href: '/#historia' },
    { labelKey: 'account', href: '/account' },
  ] satisfies NavItem[],
  supportLinks: [
    { labelKey: 'faq', href: '/faq' },
    { labelKey: 'contact', href: '/contact' },
    { labelKey: 'shippingPolicy', href: '/policies/shipping' },
    { labelKey: 'returnsPolicy', href: '/policies/returns' },
  ] satisfies ConfigurableLink[],
  socialLinks: [
    {
      platform: 'instagram',
      label: 'Instagram',
      handle: '@afe.hats',
      href: 'https://www.instagram.com/afe.hats?dmpr=NXE4bWQ0bWFjOXh5&utm_source=qr',
    },
    {
      platform: 'facebook',
      label: 'Facebook',
      handle: 'AFE HATS',
      href: 'https://www.facebook.com/share/1A88T3nR6t/?mibextid=wwXIfr',
    },
    {
      platform: 'tiktok',
      label: 'TikTok',
      handle: '@afe.hats',
      href: 'https://www.tiktok.com/@afe.hats?_r=1&_t=ZP-9C6OR2QRkTP',
    },
  ] satisfies SocialLink[],
  legalLinks: [
    { labelKey: 'privacyPolicy', href: '/policies/privacy' },
    { labelKey: 'termsPolicy', href: '/policies/terms' },
  ] satisfies ConfigurableLink[],
} as const;
