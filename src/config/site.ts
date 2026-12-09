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
    { label: 'Instagram', href: null },
    { label: 'Facebook', href: null },
    { label: 'TikTok', href: null },
    { label: 'WhatsApp', href: null },
  ] satisfies ConfigurableLink[],
  legalLinks: [
    { labelKey: 'privacyPolicy', href: '/policies/privacy' },
    { labelKey: 'termsPolicy', href: '/policies/terms' },
  ] satisfies ConfigurableLink[],
} as const;
