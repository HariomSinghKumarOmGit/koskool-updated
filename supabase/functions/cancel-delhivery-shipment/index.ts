import {
  corsHeaders,
  getDelhiveryBaseUrl,
  getDelhiveryConfigFromDb,
  getDelhiveryToken,
  getSupabaseAdminClient,
  jsonResponse,
  requireAdminUser,
} from '../_shared/delhivery.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const authCheck = await requireAdminUser(req, supabaseAdmin);
    if (!authCheck.ok) {
      return jsonResponse({ success: false, error: authCheck.error }, authCheck.status);
    }

    const body = await req.json().catch(() => ({}));
    const waybill = String(body?.waybill || '').trim();
    if (!waybill) {
      return jsonResponse({ success: false, error: 'Waybill / AWB number is required.' }, 400);
    }

    const cfg = await getDelhiveryConfigFromDb(supabaseAdmin);
    const token = getDelhiveryToken();
    const baseUrl = getDelhiveryBaseUrl(cfg.environment);

    const resp = await fetch(`${baseUrl}/api/p/edit`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        waybill,
        cancellation: 'true',
      }),
    });

    const data = await resp.json().catch(() => ({}));
    console.log('[cancel-delhivery-shipment]', {
      waybill,
      httpStatus: resp.status,
      status: data?.status ?? null,
    });

    if (!resp.ok) {
      return jsonResponse(
        { success: false, error: data?.error || data?.rmk || 'Delhivery cancellation failed.' },
        resp.status
      );
    }

    const nowIso = new Date().toISOString();
    const note = `Delhivery shipment AWB ${waybill} cancelled by administrator.`;

    const { data: ord } = await supabaseAdmin
      .from('orders')
      .select('id')
      .or(`awb_number.eq.${waybill},tracking_id.eq.${waybill}`)
      .limit(1)
      .maybeSingle();

    if (ord) {
      // Never overwrite payment_status
      await supabaseAdmin
        .from('orders')
        .update({
          status: 'Cancelled',
          shipment_status: 'Cancelled',
          tracking_notes: note,
          updated_at: nowIso,
        })
        .eq('id', ord.id);

      await supabaseAdmin.from('order_tracking_updates').insert([
        {
          order_id: ord.id,
          status: 'Cancelled',
          courier_name: 'Delhivery One',
          tracking_id: waybill,
          notes: note,
          update_time: nowIso,
        },
      ]);

      try {
        await supabaseAdmin.from('shipment_tracking_history').insert([
          {
            order_id: ord.id,
            awb_number: waybill,
            delivery_provider: 'Delhivery One',
            status: 'Cancelled',
            raw_status: 'Cancelled',
            instructions: note,
            event_time: nowIso,
          },
        ]);
      } catch {
        // ignore
      }
    }

    return jsonResponse({ success: true, data });
  } catch (err: any) {
    console.error('[cancel-delhivery-shipment] error:', err?.message);
    return jsonResponse({ success: false, error: err?.message || 'Cancellation failed' }, 500);
  }
});
