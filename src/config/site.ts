export interface NavItem {
  label: string;
  href: string;
  filterBrand?: 'all' | 'chava' | 'afe' | 'collaboration';
}

export interface ConfigurableLink {
  label: string;
  href: string | null;
}

export const SITE_CONFIG = {
  name: 'CHAVA HATS × AFE HATS',
  slogan: 'Dos marcas, dos amigos, una familia',
  description:
    'Descubre CHAVA HATS × AFE HATS, una colaboración que une identidad, autenticidad y estilo urbano.',
  locale: 'es-MX',
  currency: 'MXN' as const,
  commerceMode: 'demo' as 'demo' | 'live',
  demoMode: true,
  commerce: {
    cartStorageKey: 'chava-afe-hats-cart-v1',
    autoOpenCartOnAdd: false,
    checkoutEnabled: false,
  },
  domain: null as string | null,
  announcement: {
    text: 'CHAVA HATS × AFE HATS — LA COLABORACIÓN',
    enabled: true,
  },
  navigation: [
    { label: 'Inicio', href: '#inicio' },
    { label: 'Colecciones', href: '#colecciones' },
    { label: 'CHAVA HATS', href: '#productos', filterBrand: 'chava' },
    { label: 'AFE HATS', href: '#productos', filterBrand: 'afe' },
    { label: 'Nosotros', href: '#historia' },
  ] satisfies NavItem[],
  footerNavigation: [
    { label: 'Inicio', href: '#inicio' },
    { label: 'Productos', href: '#productos' },
    { label: 'Colecciones', href: '#colecciones' },
    { label: 'Nosotros', href: '#historia' },
  ] satisfies NavItem[],
  supportLinks: [
    { label: 'Preguntas frecuentes', href: null },
    { label: 'Contacto', href: null },
    { label: 'Envíos', href: null },
    { label: 'Devoluciones', href: null },
  ] satisfies ConfigurableLink[],
  socialLinks: [
    { label: 'Instagram', href: null },
    { label: 'Facebook', href: null },
    { label: 'TikTok', href: null },
    { label: 'WhatsApp', href: null },
  ] satisfies ConfigurableLink[],
  legalLinks: [
    { label: 'Aviso de privacidad', href: null },
    { label: 'Términos y condiciones', href: null },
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
