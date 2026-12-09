export function formatPrice(price: number | null, currency: 'MXN' | 'USD' = 'USD'): string {
  if (price === null) {
    return 'Precio por confirmar';
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: price % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatCents(cents: number, currency: 'USD' | 'MXN' = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
