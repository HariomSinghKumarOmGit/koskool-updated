-- Add size_prices JSONB column to products table for per-size pricing
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS size_prices JSONB DEFAULT '{}'::jsonb;
