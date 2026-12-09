-- Universal Supabase Keep-Alive: Minimal Read-Only Health-Check Table
-- Run this once in your Supabase SQL Editor (https://supabase.com/dashboard).
-- Uses least-privilege Row Level Security (RLS) so the public anon key can ONLY read.

CREATE TABLE IF NOT EXISTS public.keepalive_health (
  id SMALLINT PRIMARY KEY DEFAULT 1,
  label TEXT NOT NULL DEFAULT 'ok',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT keepalive_health_singleton CHECK (id = 1)
);

-- Seed a single lightweight row (idempotent)
INSERT INTO public.keepalive_health (id, label)
VALUES (1, 'ok')
ON CONFLICT (id) DO NOTHING;

-- Enable Row Level Security (least privilege)
ALTER TABLE public.keepalive_health ENABLE ROW LEVEL SECURITY;

-- Allow read-only SELECT for anon and authenticated roles (no INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "Allow read-only health check" ON public.keepalive_health;
CREATE POLICY "Allow read-only health check"
  ON public.keepalive_health
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Optional: Read-only RPC alternative (used only when KEEP_ALIVE_CHECK_MODE=rpc)
CREATE OR REPLACE FUNCTION public.keepalive_ping()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT jsonb_build_object(
    'status', 'ok',
    'utc_now', timezone('utc', now())
  );
$$;

GRANT EXECUTE ON FUNCTION public.keepalive_ping() TO anon, authenticated;
