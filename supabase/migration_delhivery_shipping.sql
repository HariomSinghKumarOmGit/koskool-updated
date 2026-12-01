-- =====================================================================
-- KOSKOOL SUPABASE MIGRATION: DELHIVERY ONE SHIPMENT & REALTIME TRACKING
-- Safe, additive migration (does not modify or delete existing data).
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

-- 1. Ensure base tracking & Delhivery shipment fields exist on public.orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_id VARCHAR(100);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_name VARCHAR(100);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_notes TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_provider VARCHAR(100);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipment_id VARCHAR(120);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS awb_number VARCHAR(100);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipment_status VARCHAR(80);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_url TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS estimated_delivery_date VARCHAR(100);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_orders_awb_number ON public.orders(awb_number);
CREATE INDEX IF NOT EXISTS idx_orders_tracking_id ON public.orders(tracking_id);

-- 2. Create dedicated shipment_tracking_history table
CREATE TABLE IF NOT EXISTS public.shipment_tracking_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    awb_number VARCHAR(100),
    delivery_provider VARCHAR(100) DEFAULT 'Delhivery One',
    status VARCHAR(80) NOT NULL,
    raw_status VARCHAR(120),
    status_location VARCHAR(255),
    instructions TEXT,
    event_time TIMESTAMPTZ DEFAULT NOW(),
    raw_payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipment_tracking_order_id ON public.shipment_tracking_history(order_id);
CREATE INDEX IF NOT EXISTS idx_shipment_tracking_awb ON public.shipment_tracking_history(awb_number);
CREATE INDEX IF NOT EXISTS idx_shipment_tracking_event_time ON public.shipment_tracking_history(event_time DESC);

-- 3. Row Level Security for shipment_tracking_history
ALTER TABLE public.shipment_tracking_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers can view own shipment history" ON public.shipment_tracking_history;
CREATE POLICY "Customers can view own shipment history"
ON public.shipment_tracking_history
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = shipment_tracking_history.order_id
        AND (
            orders.user_id = auth.uid()
            OR auth.jwt() ->> 'email' = 'admin@gmail.com'
        )
    )
);

DROP POLICY IF EXISTS "Admin can manage shipment history" ON public.shipment_tracking_history;
CREATE POLICY "Admin can manage shipment history"
ON public.shipment_tracking_history
FOR ALL
USING (auth.jwt() ->> 'email' = 'admin@gmail.com')
WITH CHECK (auth.jwt() ->> 'email' = 'admin@gmail.com');

-- 4. Enable Supabase Realtime safely (skips if already added or table missing)
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_tracking_updates;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shipment_tracking_history;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
