export interface NavItem {
  label: string;
  href: string;
  filterBrand?: 'all' | 'chava' | 'afe' | 'collaboration';
}

export interface ConfigurableLink {
  label: string;
  href: string | null;
}

const isLiveMode = import.meta.env.VITE_COMMERCE_MODE?.trim().toLowerCase() === 'live';

export const SITE_CONFIG = {
  name: 'CHAVA HATS × AFE HATS',
  slogan: 'Dos marcas, dos amigos, una familia',
  description:
    'Descubre CHAVA HATS × AFE HATS, una colaboración que une identidad, autenticidad y estilo urbano.',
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
    text: 'CHAVA HATS × AFE HATS — LA COLABORACIÓN · U.S. STORE',
    enabled: true,
  },
  navigation: [
    { label: 'Inicio', href: '/#inicio' },
    { label: 'Colecciones', href: '/#colecciones' },
    { label: 'CHAVA HATS', href: '/#productos', filterBrand: 'chava' },
    { label: 'AFE HATS', href: '/#productos', filterBrand: 'afe' },
    { label: 'Nosotros', href: '/#historia' },
    { label: 'Track Order', href: '/track-order' },
  ] satisfies NavItem[],
  footerNavigation: [
    { label: 'Inicio', href: '/#inicio' },
    { label: 'Productos', href: '/#productos' },
    { label: 'Colecciones', href: '/#colecciones' },
    { label: 'Nosotros', href: '/#historia' },
    { label: 'My Account', href: '/account' },
  ] satisfies NavItem[],
  supportLinks: [
    { label: 'Track Your Order', href: '/track-order' },
    { label: 'FAQ', href: '/faq' },
    { label: 'Contact Us', href: '/contact' },
    { label: 'Shipping Policy', href: '/policies/shipping' },
    { label: 'Return & Refund Policy', href: '/policies/returns' },
  ] satisfies ConfigurableLink[],
  socialLinks: [
    { label: 'Instagram', href: null },
    { label: 'Facebook', href: null },
    { label: 'TikTok', href: null },
    { label: 'WhatsApp', href: null },
  ] satisfies ConfigurableLink[],
  legalLinks: [
    { label: 'Privacy Policy', href: '/policies/privacy' },
    { label: 'Terms & Conditions', href: '/policies/terms' },
  ] satisfies ConfigurableLink[],
  marqueeItems: [
    'CHAVA HATS × AFE HATS',
    'DOS MARCAS',
    'DOS AMIGOS',
    'UNA FAMILIA',
    'IDENTIDAD',
    'AUTENTICIDAD',
    'ESTILO',
  ],
} as const;
