import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  derivePhoneAuthPassword,
  formatE164IndianPhone,
  generateCustomerCode,
  generateDeterministicUuid,
} from '@/lib/diotp';

export interface PhoneSessionUser {
  id: string;
  customer_code: string;
  email: string;
  name: string;
  phone: string;
  phone_verified: boolean;
  role: 'customer' | 'admin';
  is_verified: boolean;
  created_at?: string;
}

function getSupabaseServerClient(): { client: SupabaseClient; isAdmin: boolean } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://srndqucwzvtfsjyagheg.supabase.co';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_-dSCW-4VMKWJbj4TOZUDog_Vp3GWj6b';

  return {
    client: createClient(url, serviceKey || anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }),
    isAdmin: Boolean(serviceKey),
  };
}

/**
 * Finds an existing profile row matching an Indian 10-digit mobile number.
 */
export async function findProfileByPhone(phone10: string): Promise<any | null> {
  const { client } = getSupabaseServerClient();
  const e164 = formatE164IndianPhone(phone10);
  const candidates = [e164, phone10, `91${phone10}`, `+91 ${phone10.slice(0, 5)} ${phone10.slice(5)}`];

  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .in('phone', candidates)
      .limit(1);

    if (!error && Array.isArray(data) && data.length > 0) {
      return data[0];
    }
  } catch {
    // Non-blocking: RLS or missing rows
  }

  return null;
}

/**
 * Safely upserts a customer profile, gracefully falling back if optional migration
 * columns (`phone_verified`, `phone_verified_at`, `customer_code`) do not exist yet.
 */
async function upsertProfileSafe(
  client: SupabaseClient,
  record: {
    id: string;
    email: string;
    name: string;
    phone: string;
    customer_code: string;
    phone_verified: boolean;
  }
): Promise<boolean> {
  const now = new Date().toISOString();

  // Attempt 1: with new phone OTP columns
  try {
    const { error } = await client.from('profiles').upsert([
      {
        id: record.id,
        auth_user_id: record.id,
        email: record.email,
        name: record.name,
        phone: record.phone,
        role: 'customer',
        customer_code: record.customer_code,
        phone_verified: record.phone_verified,
        phone_verified_at: record.phone_verified ? now : null,
        updated_at: now,
      },
    ]);
    if (!error) return true;

    // If schema doesn't have the new columns yet, retry with base columns
    if (/column|schema cache/i.test(error.message || '')) {
      const { error: fallbackError } = await client.from('profiles').upsert([
        {
          id: record.id,
          auth_user_id: record.id,
          email: record.email,
          name: record.name,
          phone: record.phone,
          role: 'customer',
          updated_at: now,
        },
      ]);
      return !fallbackError;
    }
  } catch {
    // non-blocking
  }
  return false;
}

/**
 * Ensures a verified customer profile exists and (when Supabase allows instant auth)
 * returns a live Supabase session alongside the PhoneSessionUser.
 */
export async function createOrLoadPhoneUser(params: {
  phone10: string;
  name?: string;
  email?: string;
}): Promise<{
  user: PhoneSessionUser;
  supabaseSession: { access_token: string; refresh_token: string } | null;
}> {
  const { phone10 } = params;
  const e164 = formatE164IndianPhone(phone10);
  const existingProfile = await findProfileByPhone(phone10);
  const { client, isAdmin } = getSupabaseServerClient();

  const syntheticEmail = `${phone10}@phone.koskool.in`;
  const userEmail = (params.email?.trim() || existingProfile?.email || '').toLowerCase();
  const displayName = (params.name?.trim() || existingProfile?.name || 'KOSKOOL Customer').trim();
  const customerCode = existingProfile?.customer_code || generateCustomerCode(phone10);
  const derivedPassword = derivePhoneAuthPassword(phone10);

  let userId = existingProfile?.id || generateDeterministicUuid(e164);
  let supabaseSession: { access_token: string; refresh_token: string } | null = null;
  const authEmail = existingProfile?.email && existingProfile.email.includes('@')
    ? existingProfile.email
    : userEmail || syntheticEmail;

  // 1. If service role key is configured, use Supabase Admin API cleanly
  if (isAdmin) {
    try {
      const { data: listData } = await client.auth.admin.listUsers({ perPage: 1000 });
      const existingAuth = listData?.users?.find(
        (u) =>
          u.email?.toLowerCase() === syntheticEmail ||
          u.user_metadata?.phone === e164 ||
          u.phone === e164
      );

      if (existingAuth) {
        userId = existingAuth.id;
        await client.auth.admin.updateUserById(existingAuth.id, {
          phone: e164,
          phone_confirm: true,
          password: derivedPassword,
          user_metadata: {
            ...existingAuth.user_metadata,
            name: displayName,
            phone: e164,
            phone_verified: true,
            customer_code: customerCode,
            contact_email: userEmail,
          },
        });
      } else {
        const { data: created } = await client.auth.admin.createUser({
          email: syntheticEmail,
          email_confirm: true,
          phone: e164,
          phone_confirm: true,
          password: derivedPassword,
          user_metadata: {
            name: displayName,
            phone: e164,
            phone_verified: true,
            customer_code: customerCode,
            contact_email: userEmail,
          },
        });
        if (created?.user?.id) {
          userId = created.user.id;
        }
      }

      const { data: signInData } = await client.auth.signInWithPassword({
        email: existingAuth?.email || syntheticEmail,
        password: derivedPassword,
      });
      if (signInData?.session) {
        supabaseSession = {
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
        };
      }
    } catch (err) {
      console.warn('Supabase admin phone auth fallback:', err);
    }
  } else {
    // 2. Without service role key: try signing in / signing up with derived server-only secret
    try {
      const { data: signInData } = await client.auth.signInWithPassword({
        email: syntheticEmail,
        password: derivedPassword,
      });

      if (signInData?.user && signInData.session) {
        userId = signInData.user.id;
        supabaseSession = {
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
        };
      } else {
        const { data: signUpData } = await client.auth.signUp({
          email: syntheticEmail,
          password: derivedPassword,
          options: {
            data: {
              name: displayName,
              phone: e164,
              phone_verified: true,
              customer_code: customerCode,
              contact_email: userEmail,
            },
          },
        });

        if (signUpData?.user) {
          userId = signUpData.user.id;
          if (signUpData.session) {
            supabaseSession = {
              access_token: signUpData.session.access_token,
              refresh_token: signUpData.session.refresh_token,
            };
          }
        }
      }
    } catch {
      // Non-blocking: signed HttpOnly cookie session still authenticates the user
    }
  }

  // Persist/sync profile record (best-effort; succeeds when RLS permits or service key is set)
  await upsertProfileSafe(client, {
    id: userId,
    email: userEmail || authEmail,
    name: displayName,
    phone: e164,
    customer_code: customerCode,
    phone_verified: true,
  });

  const user: PhoneSessionUser = {
    id: userId,
    customer_code: customerCode,
    email: userEmail && !userEmail.endsWith('@phone.koskool.in') ? userEmail : '',
    name: displayName,
    phone: e164,
    phone_verified: true,
    role: existingProfile?.role === 'admin' ? 'admin' : 'customer',
    is_verified: true,
    created_at: existingProfile?.created_at || new Date().toISOString(),
  };

  return { user, supabaseSession };
}

export async function updatePhoneUserProfile(params: {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  customer_code: string;
}): Promise<void> {
  const { client } = getSupabaseServerClient();
  const updateData: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (params.name !== undefined) updateData.name = params.name;
  if (params.email !== undefined) updateData.email = params.email;

  try {
    await client.from('profiles').update(updateData).eq('id', params.id);
  } catch {
    // Non-blocking if RLS blocks anon update
  }
}
