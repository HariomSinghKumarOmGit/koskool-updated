import { createKeepAlive } from '@/lib/supabase-keepalive/node';

export const dynamic = 'force-dynamic';

async function handleCron(request: Request) {
  const secret = process.env.KEEP_ALIVE_CRON_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (secret && authHeader !== `Bearer ${secret}`) {
    return Response.json(
      {
        success: false,
        message: 'Unauthorized: Invalid or missing authorization header',
      },
      { status: 401 }
    );
  }

  try {
    const ka = createKeepAlive({
      component: 'vercel-cron',
      runOnStart: false,
      supabaseUrl: process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      checkMode: (process.env.KEEP_ALIVE_CHECK_MODE as 'read' | 'endpoint' | 'rpc' | 'auto' | 'write') || 'auto',
    });

    const result = await ka.checkNow({ source: 'vercel-cron' });

    return Response.json(
      {
        success: result.ok,
        projectStatus: result.projectStatus,
        httpStatus: result.httpStatus ?? null,
        durationMs: result.durationMs,
        mode: result.mode ?? null,
        target: result.target ?? null,
        warning: result.warning ?? null,
        errorCode: result.errorCode ?? null,
        error: result.errorMessage ?? null,
        timestamp: result.timestamp,
      },
      { status: result.ok ? 200 : 503 }
    );
  } catch (error) {
    return Response.json(
      {
        success: false,
        message: 'Serverless execution error',
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
