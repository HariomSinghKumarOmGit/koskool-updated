-- ========================================================
-- KOSKOOL - Phone OTP Authentication Migration (DiOTP)
-- Execute this file in your Supabase SQL Editor:
-- Dashboard -> SQL Editor -> New query -> Paste & Run
-- ========================================================

-- 1. Add phone verification & customer code fields to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS customer_code VARCHAR(32);

-- 2. Unique index for customer_code (ignores NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_customer_code
  ON public.profiles(customer_code)
  WHERE customer_code IS NOT NULL;

-- 3. Fast lookup index for phone numbers
CREATE INDEX IF NOT EXISTS idx_profiles_phone
  ON public.profiles(phone);

-- 4. Allow updating customer_code / phone_verified from auth trigger metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    auth_user_id,
    email,
    name,
    phone,
    phone_verified,
    phone_verified_at,
    customer_code,
    role
  )
  VALUES (
    new.id,
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    COALESCE(new.raw_user_meta_data->>'phone', ''),
    COALESCE((new.raw_user_meta_data->>'phone_verified')::boolean, false),
    CASE
      WHEN COALESCE((new.raw_user_meta_data->>'phone_verified')::boolean, false)
      THEN NOW()
      ELSE NULL
    END,
    NULLIF(new.raw_user_meta_data->>'customer_code', ''),
    CASE WHEN new.email = 'admin@gmail.com' THEN 'admin' ELSE 'customer' END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(NULLIF(EXCLUDED.name, ''), profiles.name),
    phone = COALESCE(NULLIF(EXCLUDED.phone, ''), profiles.phone),
    phone_verified = COALESCE(EXCLUDED.phone_verified, profiles.phone_verified),
    phone_verified_at = COALESCE(EXCLUDED.phone_verified_at, profiles.phone_verified_at),
    customer_code = COALESCE(EXCLUDED.customer_code, profiles.customer_code),
    updated_at = NOW();
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
