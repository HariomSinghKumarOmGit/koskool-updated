-- ========================================================
-- KOSKOOL - ADD PRODUCT DETAILS, TRADE INFO & FAQS COLUMNS
-- Execute this in your Supabase SQL Editor:
-- Dashboard -> SQL Editor -> New query -> Paste & Run
-- ========================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS trade_info JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS faqs JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS additional_info TEXT,
  ADD COLUMN IF NOT EXISTS shipping_info TEXT;

COMMENT ON COLUMN public.products.specifications IS 'Array of {label, value} specification rows shown in View Details';
COMMENT ON COLUMN public.products.trade_info IS 'Array of {label, value} trade/bulk info rows shown in View Details';
COMMENT ON COLUMN public.products.faqs IS 'Array of {question, answer} FAQ items shown in Product FAQs accordion';
