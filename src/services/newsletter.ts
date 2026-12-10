import type { Language } from '@/i18n/translations';

export interface NewsletterResult {
  mode: 'demo' | 'live';
  message: string;
  welcomeEmailSent?: boolean;
  alreadySubscribed?: boolean;
  memberNumber?: number | null;
}

export async function subscribeNewsletter(
  email: string,
  language: Language = 'en'
): Promise<NewsletterResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    throw new Error(
      language === 'es'
        ? 'Ingresa un correo electrónico válido.'
        : 'Enter a valid email address.'
    );
  }

  try {
    const res = await fetch('/api/orders?action=newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalized, source: 'home_newsletter', language }),
    });

    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as Partial<NewsletterResult>;
      return {
        mode: 'live',
        welcomeEmailSent: Boolean(data.welcomeEmailSent),
        alreadySubscribed: Boolean(data.alreadySubscribed),
        memberNumber: typeof data.memberNumber === 'number' ? data.memberNumber : null,
        message:
          data.message ||
          (language === 'es'
            ? 'Suscripción confirmada para los próximos lanzamientos de CHAVA HATS × AFE HATS.'
            : 'You are subscribed to CHAVA HATS × AFE HATS drop alerts.'),
      };
    }

    if (res.status !== 503) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        errData.error ||
          (language === 'es'
            ? 'No se pudo completar la suscripción.'
            : 'Could not complete your subscription.')
      );
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  return {
    mode: 'demo',
    message:
      language === 'es'
        ? 'Modo demostración activo: configura Supabase en el servidor para guardar suscriptores reales.'
        : 'Demo mode active: configure Supabase on the server to store real subscribers.',
  };
}
