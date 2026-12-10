export interface ServerEnv {
  appUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  stripeSecretKey: string;
  stripeWebhookSecret: string;
  resendApiKey: string;
  storeName: string;
  storeEmail: string;
  cronSecret: string;
  shippoApiKey: string;
  shippoWebhookSecret: string;
  commerceMode: 'demo' | 'live';
}

function readEnv(key: string): string {
  return process.env[key]?.trim() ?? '';
}

export function getServerEnv(): ServerEnv {
  const appUrl =
    readEnv('APP_URL') ||
    readEnv('NEXT_PUBLIC_APP_URL') ||
    readEnv('VITE_SITE_URL') ||
    (readEnv('VERCEL_URL') ? `https://${readEnv('VERCEL_URL')}` : 'http://localhost:5173');

  const supabaseUrl =
    readEnv('SUPABASE_URL') ||
    readEnv('NEXT_PUBLIC_SUPABASE_URL') ||
    readEnv('VITE_SUPABASE_URL');

  const supabaseAnonKey =
    readEnv('SUPABASE_ANON_KEY') ||
    readEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
    readEnv('VITE_SUPABASE_PUBLISHABLE_KEY');

  const commerceModeRaw = readEnv('VITE_COMMERCE_MODE').toLowerCase();

  return {
    appUrl: appUrl.replace(/\/+$/, ''),
    supabaseUrl: supabaseUrl.replace(/\/+$/, ''),
    supabaseAnonKey,
    supabaseServiceRoleKey: readEnv('SUPABASE_SERVICE_ROLE_KEY'),
    stripeSecretKey: readEnv('STRIPE_SECRET_KEY'),
    stripeWebhookSecret: readEnv('STRIPE_WEBHOOK_SECRET'),
    resendApiKey: readEnv('RESEND_API_KEY'),
    storeName: readEnv('STORE_NAME') || 'CHAVA HATS × AFE HATS',
    storeEmail: readEnv('STORE_EMAIL'),
    cronSecret: readEnv('CRON_SECRET'),
    shippoApiKey: readEnv('SHIPPO_API_KEY'),
    shippoWebhookSecret: readEnv('SHIPPO_WEBHOOK_SECRET'),
    commerceMode: commerceModeRaw === 'live' ? 'live' : 'demo',
  };
}

export function getStripeMode(env: ServerEnv = getServerEnv()): 'test' | 'live' | 'unconfigured' {
  if (!env.stripeSecretKey) return 'unconfigured';
  if (env.stripeSecretKey.startsWith('sk_live_') || env.stripeSecretKey.startsWith('rk_live_')) {
    return 'live';
  }
  return 'test';
}

export function isSupabaseAdminConfigured(env: ServerEnv = getServerEnv()): boolean {
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

export function getShippoMode(env: ServerEnv = getServerEnv()): 'test' | 'live' | 'unconfigured' {
  if (!env.shippoApiKey) return 'unconfigured';
  if (env.shippoApiKey.startsWith('shippo_test_')) return 'test';
  return 'live';
}

export function isShippoConfigured(env: ServerEnv = getServerEnv()): boolean {
  return Boolean(env.shippoApiKey);
}
