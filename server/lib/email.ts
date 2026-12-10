import { Resend } from 'resend';
import { getServerEnv } from './env.js';
import { getSupabaseAdmin } from './supabase.js';

export type EmailTemplateType =
  | 'order_confirmed'
  | 'payment_confirmed'
  | 'order_processing'
  | 'order_shipped'
  | 'tracking_added'
  | 'order_cancelled'
  | 'refund_processed'
  | 'admin_new_order'
  | 'admin_low_stock'
  | 'contact_inquiry'
  | 'newsletter_welcome'
  | 'drop_broadcast';

export interface SendTrackedEmailParams {
  idempotencyKey: string;
  orderId?: string | null;
  recipientEmail: string;
  templateType: EmailTemplateType;
  subject: string;
  html: string;
  replyTo?: string;
}

export interface SendTrackedEmailResult {
  sent: boolean;
  skippedDuplicate?: boolean;
  providerMessageId?: string | null;
  error?: string;
}

export async function sendTrackedEmail(
  params: SendTrackedEmailParams
): Promise<SendTrackedEmailResult> {
  const env = getServerEnv();
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from('email_logs')
    .select('id, status, attempts, provider_message_id')
    .eq('idempotency_key', params.idempotencyKey)
    .maybeSingle();

  if (existing && existing.status === 'sent') {
    return {
      sent: true,
      skippedDuplicate: true,
      providerMessageId: existing.provider_message_id ? String(existing.provider_message_id) : null,
    };
  }

  if (!env.resendApiKey || !env.storeEmail) {
    const errMsg = 'RESEND_API_KEY or STORE_EMAIL is not configured.';
    await upsertEmailLog({
      existingId: existing?.id,
      attempts: (existing?.attempts ?? 0) + 1,
      status: 'failed',
      errorMessage: errMsg,
      params,
    });
    return { sent: false, error: errMsg };
  }

  const resend = new Resend(env.resendApiKey);
  try {
    const { data, error } = await resend.emails.send({
      from: `${env.storeName} <${env.storeEmail}>`,
      to: [params.recipientEmail],
      subject: params.subject,
      html: params.html,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    });

    if (error) {
      await upsertEmailLog({
        existingId: existing?.id,
        attempts: (existing?.attempts ?? 0) + 1,
        status: 'failed',
        errorMessage: error.message,
        params,
      });
      return { sent: false, error: error.message };
    }

    const messageId = data?.id ?? null;
    await upsertEmailLog({
      existingId: existing?.id,
      attempts: (existing?.attempts ?? 0) + 1,
      status: 'sent',
      providerMessageId: messageId,
      params,
    });
    return { sent: true, providerMessageId: messageId };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown Resend error';
    await upsertEmailLog({
      existingId: existing?.id,
      attempts: (existing?.attempts ?? 0) + 1,
      status: 'failed',
      errorMessage: errMsg,
      params,
    });
    return { sent: false, error: errMsg };
  }
}

async function upsertEmailLog(input: {
  existingId?: string;
  attempts: number;
  status: 'sent' | 'failed';
  providerMessageId?: string | null;
  errorMessage?: string | null;
  params: SendTrackedEmailParams;
}): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    if (input.existingId) {
      await supabase
        .from('email_logs')
        .update({
          status: input.status,
          attempts: input.attempts,
          provider_message_id: input.providerMessageId ?? null,
          error_message: input.errorMessage ?? null,
          last_attempt_at: new Date().toISOString(),
        })
        .eq('id', input.existingId);
    } else {
      await supabase.from('email_logs').insert({
        idempotency_key: input.params.idempotencyKey,
        order_id: input.params.orderId ?? null,
        recipient_email: input.params.recipientEmail,
        template_type: input.params.templateType,
        subject: input.params.subject,
        status: input.status,
        provider_message_id: input.providerMessageId ?? null,
        error_message: input.errorMessage ?? null,
        attempts: input.attempts,
      });
    }
  } catch (err) {
    console.error('[email] Failed to persist email_logs:', err);
  }
}
