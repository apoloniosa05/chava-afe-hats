export interface NewsletterResult {
  mode: 'demo' | 'live';
  message: string;
}

/**
 * Capa de servicio preparada para conectar un proveedor real de newsletter
 * (Resend, Mailchimp, Klaviyo, etc.). En modo demostración no registra ni envía correos.
 */
export async function subscribeNewsletter(email: string): Promise<NewsletterResult> {
  const normalized = email.trim().toLowerCase();

  if (!normalized) {
    throw new Error('Ingresa un correo electrónico válido.');
  }

  return {
    mode: 'demo',
    message:
      'Modo demostración activo: este formulario aún no está conectado a un servicio de correo, por lo que tu dirección no fue registrada.',
  };
}
