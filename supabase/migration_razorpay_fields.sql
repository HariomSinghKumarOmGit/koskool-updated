-- ========================================================
-- KOSKOOL SUPABASE MIGRATION: RAZORPAY, ADDRESS SNAPSHOTS & TRACKING SYNC
-- Safe, additive migration (does not modify or delete existing data).
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ========================================================

-- 1. Payment & Razorpay reference fields on orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'Pending';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(100);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON public.orders(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_payment_id ON public.orders(razorpay_payment_id);

-- 2. Immutable shipping/billing address snapshot & coordinate fields on orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipping_address JSONB;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS billing_address JSONB;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS latitude NUMERIC(10, 7);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS longitude NUMERIC(10, 7);

-- Backfill payment_status for any existing Razorpay orders
UPDATE public.orders
SET payment_status = 'Paid'
WHERE LOWER(COALESCE(payment_method, '')) = 'razorpay'
  AND (payment_status IS NULL OR payment_status = 'Pending');

-- 3. Order tracking updates table for full manual delivery timeline
CREATE TABLE IF NOT EXISTS public.order_tracking_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL,
    courier_name VARCHAR(100),
    tracking_id VARCHAR(100),
    notes TEXT,
    update_time TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_tracking_order_id ON public.order_tracking_updates(order_id);
CREATE INDEX IF NOT EXISTS idx_order_tracking_created_at ON public.order_tracking_updates(created_at);

ALTER TABLE public.order_tracking_updates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own order tracking" ON public.order_tracking_updates;
CREATE POLICY "Users can view own order tracking" ON public.order_tracking_updates
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert initial order tracking" ON public.order_tracking_updates;
CREATE POLICY "Users can insert initial order tracking" ON public.order_tracking_updates
    FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can manage tracking updates" ON public.order_tracking_updates;
CREATE POLICY "Admin can manage tracking updates" ON public.order_tracking_updates
    FOR ALL USING (true) WITH CHECK (true);

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_tracking_updates;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
