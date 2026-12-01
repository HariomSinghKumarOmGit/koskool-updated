// Shared Delhivery One B2C utilities for Supabase Edge Functions (Deno runtime)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-delhivery-webhook-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

export function getSupabaseAdminClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.');
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
}

export async function requireAdminUser(req: Request, supabaseAdmin: ReturnType<typeof createClient>) {
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { ok: false as const, status: 401, error: 'Missing Authorization Bearer token.' };
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    return { ok: false as const, status: 401, error: 'Invalid or expired Supabase session token.' };
  }

  const email = (data.user.email || '').toLowerCase();
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  const isAdmin = email === 'admin@gmail.com' || profile?.role === 'admin' || profile?.role === 'staff';
  if (!isAdmin) {
    return { ok: false as const, status: 403, error: 'Admin privileges required for this action.' };
  }

  return { ok: true as const, user: data.user };
}

export function getDelhiveryToken(): string {
  const token = (Deno.env.get('DELHIVERY_API_TOKEN') || '').trim();
  if (!token) {
    throw new Error('DELHIVERY_API_TOKEN secret is not configured in Supabase.');
  }
  return token;
}

export function getDelhiveryBaseUrl(env?: string): string {
  const target = (env || Deno.env.get('DELHIVERY_ENV') || 'production').toLowerCase();
  return target === 'staging'
    ? 'https://staging-express.delhivery.com'
    : 'https://track.delhivery.com';
}

export function sanitizePhone10(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function mapDelhiveryStatus(delhiveryStatus: string, statusType?: string): string {
  const s = String(delhiveryStatus || '').toLowerCase();
  const t = String(statusType || '').toLowerCase();

  if (s.includes('cancel') || t === 'cn') return 'Cancelled';
  if (t === 'rt' || s.includes('rto')) {
    if (s.includes('deliver') || s.includes('return')) return 'Returned';
    return 'RTO Initiated';
  }
  if (s.includes('returned')) return 'Returned';
  if (s.includes('undeliver') || s.includes('not delivered') || s.includes('failed')) {
    return 'Failed Delivery';
  }
  if ((s.includes('deliver') || t === 'dl') && !s.includes('out for')) {
    return 'Delivered';
  }
  if (s.includes('out for delivery') || s.includes('dispatched')) return 'Out for Delivery';
  if (s.includes('in transit') || s.includes('reached') || s.includes('left') || s.includes('pending')) {
    return 'In Transit';
  }
  if (s.includes('picked up') || s.includes('pickup done')) return 'Picked Up';
  if (s.includes('not picked') || s.includes('manifest')) return 'Ready to Ship';
  if (t === 'ud') return 'In Transit';
  return 'Shipped';
}

export async function getDelhiveryConfigFromDb(supabaseAdmin: ReturnType<typeof createClient>) {
  const defaults = {
    environment: Deno.env.get('DELHIVERY_ENV') === 'staging' ? 'staging' : 'production',
    pickupLocation: (Deno.env.get('DELHIVERY_PICKUP_LOCATION') || 'KOSKOOL BAWANA').trim(),
    originPin: (Deno.env.get('DELHIVERY_ORIGIN_PIN') || '110039').trim(),
    originCity: 'Delhi',
    originState: 'Delhi',
    originAddress: 'Sector 2, Bawana Industrial Area, Delhi',
    originPhone: '8130458265',
    sellerName: 'KOSKOOL Footwear',
    shippingMode: 'E',
    defaultWeightGrams: 600,
  };

  try {
    const { data } = await supabaseAdmin
      .from('app_settings')
      .select('value')
      .eq('key', 'delhivery_settings')
      .maybeSingle();

    if (data?.value && typeof data.value === 'object') {
      const v = data.value as Record<string, any>;
      return {
        environment: v.environment === 'staging' ? 'staging' : defaults.environment,
        pickupLocation: String(v.pickupLocation || defaults.pickupLocation).trim(),
        originPin: String(v.originPin || defaults.originPin).trim(),
        originCity: String(v.originCity || defaults.originCity).trim(),
        originState: String(v.originState || defaults.originState).trim(),
        originAddress: String(v.originAddress || defaults.originAddress).trim(),
        originPhone: String(v.originPhone || defaults.originPhone).trim(),
        sellerName: String(v.sellerName || defaults.sellerName).trim(),
        shippingMode: v.shippingMode === 'S' ? 'S' : 'E',
        defaultWeightGrams: Number(v.defaultWeightGrams) > 0 ? Number(v.defaultWeightGrams) : 600,
      };
    }
  } catch {
    // use defaults
  }
  return defaults;
}
