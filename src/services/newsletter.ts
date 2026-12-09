export interface NewsletterResult {
  mode: 'demo' | 'live';
  message: string;
}

export async function subscribeNewsletter(email: string): Promise<NewsletterResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    throw new Error('Ingresa un correo electrónico válido.');
  }

  try {
    const res = await fetch('/api/orders?action=newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalized, source: 'home_newsletter' }),
    });

    if (res.ok) {
      const data = (await res.json()) as NewsletterResult;
      return data;
    }

    if (res.status !== 503) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || 'No se pudo completar la suscripción.');
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  return {
    mode: 'demo',
    message:
      'Modo demostración activo: configura Supabase en el servidor para almacenar suscriptores reales.',
  };
}
