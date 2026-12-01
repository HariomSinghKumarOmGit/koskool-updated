import {
  corsHeaders,
  getSupabaseAdminClient,
  jsonResponse,
  mapDelhiveryStatus,
} from '../_shared/delhivery.ts';

function verifyWebhookSecret(req: Request): boolean {
  const configuredSecret = (Deno.env.get('DELHIVERY_WEBHOOK_SECRET') || '').trim();
  // If no webhook secret is configured yet, allow authenticated/signed testing only if explicitly unset
  if (!configuredSecret) return true;

  const url = new URL(req.url);
  const querySecret = url.searchParams.get('secret') || '';
  const headerSecret = req.headers.get('x-delhivery-webhook-secret') || '';
  const authHeader = req.headers.get('Authorization') || '';
  const bearerOrToken = authHeader.replace(/^(Bearer|Token)\s+/i, '').trim();

  return (
    querySecret === configuredSecret ||
    headerSecret === configuredSecret ||
    bearerOrToken === configuredSecret
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  try {
    if (!verifyWebhookSecret(req)) {
      return jsonResponse({ success: false, error: 'Unauthorized webhook caller.' }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const shipment =
      body?.Shipment ||
      body?.ShipmentData?.[0]?.Shipment ||
      body;

    const awb = String(shipment?.AWB || shipment?.waybill || '').trim();
    const refNo = String(shipment?.ReferenceNo || shipment?.order || '').trim();
    const statusObj = shipment?.Status || {};
    const rawStatus = String(statusObj?.Status || shipment?.status || '').trim();
    const statusType = String(statusObj?.StatusType || '').trim();
    const statusLocation = String(statusObj?.StatusLocation || shipment?.location || '').trim();
    const instructions = String(statusObj?.Instructions || shipment?.instructions || '').trim();
    const statusTime = statusObj?.StatusDateTime
      ? new Date(statusObj.StatusDateTime).toISOString()
      : new Date().toISOString();
    const edd = shipment?.ExpectedDeliveryDate || null;

    if (!awb && !refNo) {
      return jsonResponse(
        { success: false, error: 'Webhook payload missing AWB and ReferenceNo.' },
        400
      );
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const lookupParts: string[] = [];
    if (awb) {
      lookupParts.push(`awb_number.eq.${awb}`, `tracking_id.eq.${awb}`);
    }
    if (refNo) {
      lookupParts.push(`order_number.eq.${refNo}`);
    }

    const { data: order, error: findErr } = await supabaseAdmin
      .from('orders')
      .select('id, order_number, status, shipped_at, delivered_at')
      .or(lookupParts.join(','))
      .limit(1)
      .maybeSingle();

    if (findErr || !order) {
      console.log('[delhivery-webhook] Order not matched:', { awb, refNo });
      return jsonResponse({ status: 'ignored', reason: 'Matching order not found' }, 200);
    }

    const mappedStatus = mapDelhiveryStatus(rawStatus || 'In Transit', statusType);
    const note = `Delhivery: ${rawStatus || mappedStatus}${statusLocation ? ` @ ${statusLocation}` : ''}${instructions ? ` — ${instructions}` : ''}`;

    // Update order WITHOUT touching payment_status
    const updates: Record<string, any> = {
      status: mappedStatus,
      shipment_status: rawStatus || mappedStatus,
      tracking_notes: note,
      delivery_provider: 'Delhivery One',
      courier_name: 'Delhivery One',
      updated_at: new Date().toISOString(),
    };
    if (awb) {
      updates.awb_number = awb;
      updates.tracking_id = awb;
      updates.tracking_url = `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;
    }
    if (edd) updates.estimated_delivery_date = String(edd);
    if ((mappedStatus === 'Picked Up' || mappedStatus === 'In Transit' || mappedStatus === 'Shipped') && !order.shipped_at) {
      updates.shipped_at = statusTime;
    }
    if (mappedStatus === 'Delivered' && !order.delivered_at) {
      updates.delivered_at = statusTime;
    }

    const { error: updErr } = await supabaseAdmin
      .from('orders')
      .update(updates)
      .eq('id', order.id);

    if (updErr) {
      // Fallback for pre-migration columns
      await supabaseAdmin
        .from('orders')
        .update({
          status: mappedStatus,
          tracking_notes: note,
          ...(awb ? { tracking_id: awb } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);
    }

    // Insert into order_tracking_updates & shipment_tracking_history
    await supabaseAdmin.from('order_tracking_updates').insert([
      {
        order_id: order.id,
        status: mappedStatus,
        courier_name: 'Delhivery One',
        tracking_id: awb || null,
        notes: note,
        update_time: statusTime,
      },
    ]);

    try {
      await supabaseAdmin.from('shipment_tracking_history').insert([
        {
          order_id: order.id,
          awb_number: awb || null,
          delivery_provider: 'Delhivery One',
          status: mappedStatus,
          raw_status: rawStatus || mappedStatus,
          status_location: statusLocation || null,
          instructions: instructions || null,
          event_time: statusTime,
          raw_payload: body,
        },
      ]);
    } catch {
      // ignore if migration not yet applied
    }

    console.log('[delhivery-webhook] Synced:', {
      orderNumber: order.order_number,
      awb,
      rawStatus,
      mappedStatus,
    });

    return jsonResponse({ status: 'success', orderNumber: order.order_number, mappedStatus }, 200);
  } catch (err: any) {
    console.error('[delhivery-webhook] error:', err?.message);
    return jsonResponse({ success: false, error: err?.message || 'Webhook error' }, 500);
  }
});
