-- ========================================================
-- KOSKOOL - SYNC ALL PRODUCT EXTENDED COLUMNS IN SUPABASE
-- Execute this in your Supabase SQL Editor:
-- Dashboard -> SQL Editor -> New query -> Paste & Run
-- ========================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS size_prices JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS color_variants JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS category_options TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS shipping_charge NUMERIC(10, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS trade_info JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS faqs JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS additional_info TEXT,
  ADD COLUMN IF NOT EXISTS shipping_info TEXT;
