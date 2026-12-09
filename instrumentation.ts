export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { initNextJsKeepAlive } = await import('@/lib/supabase-keepalive/node');
    await initNextJsKeepAlive({
      supabaseUrl: process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      checkMode: (process.env.KEEP_ALIVE_CHECK_MODE as 'read' | 'endpoint' | 'rpc' | 'auto' | 'write') || 'auto',
    });
  }
}
