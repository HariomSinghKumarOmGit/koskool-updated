-- ========================================================
-- KOSKOOL - CUSTOMER INQUIRIES & QUOTATIONS TABLE
-- Execute this in your Supabase SQL Editor:
-- Dashboard -> SQL Editor -> New query -> Paste & Run
-- ========================================================

CREATE TABLE IF NOT EXISTS public.inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name VARCHAR(255) NOT NULL DEFAULT 'Website Visitor',
    email VARCHAR(255) DEFAULT '',
    phone VARCHAR(50),
    inquiry_type VARCHAR(50) DEFAULT 'General',
    subject VARCHAR(255),
    message TEXT NOT NULL,
    quotation_details JSONB,
    is_read BOOLEAN DEFAULT false,
    status VARCHAR(50) DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Resolved')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read inquiries" ON public.inquiries;
CREATE POLICY "Public read inquiries" ON public.inquiries FOR ALL USING (true) WITH CHECK (true);
