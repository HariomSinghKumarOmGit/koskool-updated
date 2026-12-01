-- ============================================================
-- MIGRATION: Per-Product Shipping Charges, Global Shipping Settings,
-- and Free Shipping Coupons (All Products or Specific Product)
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- 1. Add per-product shipping override column (NULL = use global default; 0 = free; >0 = custom ₹)
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS shipping_charge NUMERIC(10, 2) DEFAULT NULL;

-- 2. Extend promo_codes for Free Shipping & Product-Specific Free Shipping
ALTER TABLE public.promo_codes
ADD COLUMN IF NOT EXISTS free_shipping BOOLEAN DEFAULT false;

ALTER TABLE public.promo_codes
ADD COLUMN IF NOT EXISTS shipping_scope VARCHAR(30) DEFAULT 'all';

ALTER TABLE public.promo_codes
ADD COLUMN IF NOT EXISTS applicable_product_ids TEXT[] DEFAULT '{}';

ALTER TABLE public.promo_codes
DROP CONSTRAINT IF EXISTS promo_codes_discount_type_check;

ALTER TABLE public.promo_codes
ADD CONSTRAINT promo_codes_discount_type_check
CHECK (discount_type IN ('percentage', 'fixed', 'free_shipping'));

-- 3. Ensure app_settings exists and seed default global shipping settings
CREATE TABLE IF NOT EXISTS public.app_settings (
    key        VARCHAR(100) PRIMARY KEY,
    value      JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read app_settings" ON public.app_settings;
CREATE POLICY "Public read app_settings" ON public.app_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public write app_settings" ON public.app_settings;
CREATE POLICY "Public write app_settings" ON public.app_settings FOR ALL USING (true) WITH CHECK (true);

INSERT INTO public.app_settings (key, value)
VALUES (
  'shipping_settings',
  '{"shippingEnabled": true, "defaultShippingCharge": 100, "freeShippingThreshold": 500}'::jsonb
)
ON CONFLICT (key) DO NOTHING;
