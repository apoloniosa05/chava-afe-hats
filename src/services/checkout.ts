import { SITE_CONFIG } from '@/config/site';
import type { CartItem } from '@/types/cart';

export interface CheckoutInitResult {
  available: boolean;
  message: string;
}

/**
 * Punto de integración preparado para conectar un checkout real en el servidor
 * cuando se habilite el modo comercial (`SITE_CONFIG.commerceMode === 'live'`).
 */
export function initiateCheckout(items: CartItem[]): CheckoutInitResult {
  if (items.length === 0) {
    return {
      available: false,
      message: 'Tu bolsa está vacía.',
    };
  }

  if (!SITE_CONFIG.commerce.checkoutEnabled || SITE_CONFIG.commerceMode === 'demo') {
    return {
      available: false,
      message:
        'Función de compra en preparación: el checkout oficial se habilitará cuando se confirmen precios e inventario.',
    };
  }

  return {
    available: true,
    message: 'Redirigiendo al proceso de compra oficial.',
  };
}
