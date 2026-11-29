export function formatPrice(price: number | null, currency: 'MXN' | 'USD' = 'MXN'): string {
  if (price === null) {
    return 'Precio por confirmar';
  }

  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}
