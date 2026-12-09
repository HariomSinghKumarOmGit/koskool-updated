import { createNextRouteHandler } from '@/lib/supabase-keepalive/node';

const handler = createNextRouteHandler({
  supabaseUrl: process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  checkMode: (process.env.KEEP_ALIVE_CHECK_MODE as 'read' | 'endpoint' | 'rpc' | 'auto' | 'write') || 'auto',
});

export const dynamic = 'force-dynamic';
export const GET = handler.GET;
export const POST = handler.POST;
