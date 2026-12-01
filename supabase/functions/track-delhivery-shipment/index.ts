import {
  corsHeaders,
  getDelhiveryBaseUrl,
  getDelhiveryConfigFromDb,
  getDelhiveryToken,
  getSupabaseAdminClient,
  jsonResponse,
  mapDelhiveryStatus,
} from '../_shared/delhivery.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const cfg = await getDelhiveryConfigFromDb(supabaseAdmin);
    const token = getDelhiveryToken();
    const baseUrl = getDelhiveryBaseUrl(cfg.environment);

    let waybill = '';
    let orderNumber = '';

    if (req.method === 'GET') {
      const url = new URL(req.url);
      waybill = (url.searchParams.get('waybill') || '').trim();
      orderNumber = (url.searchParams.get('orderNumber') || '').trim();
    } else {
      const body = await req.json().catch(() => ({}));
      waybill = String(body?.waybill || '').trim();
      orderNumber = String(body?.orderNumber || '').trim();
    }

    // Batch polling fallback mode when called without parameters (e.g., via pg_cron / scheduled job)
    if (!waybill && !orderNumber) {
      const { data: activeOrders } = await supabaseAdmin
        .from('orders')
        .select('id, order_number, tracking_id, awb_number, status')
        .not('tracking_id', 'is', null)
        .not('status', 'in', '("Delivered","Cancelled","Returned")')
        .limit(25);

      const synced: string[] = [];
      for (const ord of activeOrders || []) {
        const awb = ord.awb_number || ord.tracking_id;
        if (!awb) continue;
        const qs = new URLSearchParams({ waybill: awb, ref_ids: ord.order_number || '' });
        const r = await fetch(`${baseUrl}/api/v1/packages/json/?${qs.toString()}`, {
          headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
        });
        const j = await r.json().catch(() => ({}));
        const shipment = j?.ShipmentData?.[0]?.Shipment;
        if (!shipment) continue;
        const st = shipment.Status || {};
        const rawStatus = st.Status || 'In Transit';
        const mapped = mapDelhiveryStatus(rawStatus, st.StatusType);
        const nowIso = st.StatusDateTime ? new Date(st.StatusDateTime).toISOString() : new Date().toISOString();

        const updates: Record<string, any> = {
          status: mapped,
          shipment_status: rawStatus,
          tracking_notes: `Delhivery Scan: ${rawStatus}${st.StatusLocation ? ` @ ${st.StatusLocation}` : ''}`,
          estimated_delivery_date: shipment.ExpectedDeliveryDate || null,
          updated_at: new Date().toISOString(),
        };
        if (mapped === 'Delivered') updates.delivered_at = nowIso;
        if (mapped === 'Shipped' || mapped === 'Picked Up' || mapped === 'In Transit') {
          updates.shipped_at = nowIso;
        }

        await supabaseAdmin.from('orders').update(updates).eq('id', ord.id);
        synced.push(ord.order_number);
      }
      return jsonResponse({ success: true, mode: 'batch_poll', syncedCount: synced.length, synced });
    }

    const qs = new URLSearchParams({
      waybill,
      ref_ids: orderNumber,
    });
    const resp = await fetch(`${baseUrl}/api/v1/packages/json/?${qs.toString()}`, {
      headers: {
        Authorization: `Token ${token}`,
        'Content-Type': 'application/json',
      },
    });
    const data = await resp.json().catch(() => ({}));
    const shipment = data?.ShipmentData?.[0]?.Shipment;

    console.log('[track-delhivery-shipment]', {
      waybill: waybill || null,
      orderNumber: orderNumber || null,
      httpStatus: resp.status,
      found: Boolean(shipment),
    });

    if (!resp.ok || !shipment) {
      return jsonResponse(
        { success: false, error: 'No Delhivery tracking record found yet.' },
        404
      );
    }

    const statusObj = shipment.Status || {};
    const rawStatus = String(statusObj.Status || 'Manifested');
    const statusType = String(statusObj.StatusType || '');
    const mappedStatus = mapDelhiveryStatus(rawStatus, statusType);
    const awb = String(shipment.AWB || waybill || '');
    const refNo = String(shipment.ReferenceNo || orderNumber || '');
    const scansRaw = Array.isArray(shipment.Scans) ? shipment.Scans : [];
    const scans = scansRaw
      .map((entry: any) => entry?.ScanDetail || entry)
      .filter(Boolean)
      .map((d: any) => ({
        status: d.Scan || '',
        scanType: d.ScanType || '',
        scanDateTime: d.ScanDateTime || '',
        location: d.ScannedLocation || '',
        instructions: d.Instructions || '',
      }));

    // Sync matching order in Supabase (never overwriting payment_status)
    const lookupOr = [
      awb ? `awb_number.eq.${awb},tracking_id.eq.${awb}` : '',
      refNo ? `order_number.eq.${refNo}` : '',
    ]
      .filter(Boolean)
      .join(',');

    if (lookupOr) {
      const { data: ord } = await supabaseAdmin
        .from('orders')
        .select('id, shipped_at, delivered_at')
        .or(lookupOr)
        .limit(1)
        .maybeSingle();

      if (ord) {
        const eventIso = statusObj.StatusDateTime
          ? new Date(statusObj.StatusDateTime).toISOString()
          : new Date().toISOString();
        const note = `Delhivery Scan: ${rawStatus}${statusObj.StatusLocation ? ` @ ${statusObj.StatusLocation}` : ''}${statusObj.Instructions ? ` — ${statusObj.Instructions}` : ''}`;

        const orderUpdate: Record<string, any> = {
          status: mappedStatus,
          shipment_status: rawStatus,
          tracking_notes: note,
          estimated_delivery_date: shipment.ExpectedDeliveryDate || null,
          updated_at: new Date().toISOString(),
        };
        if ((mappedStatus === 'Picked Up' || mappedStatus === 'In Transit' || mappedStatus === 'Shipped') && !ord.shipped_at) {
          orderUpdate.shipped_at = eventIso;
        }
        if (mappedStatus === 'Delivered' && !ord.delivered_at) {
          orderUpdate.delivered_at = eventIso;
        }

        await supabaseAdmin.from('orders').update(orderUpdate).eq('id', ord.id);
      }
    }

    return jsonResponse({
      success: true,
      data: {
        waybill: awb,
        referenceNo: refNo,
        currentStatus: rawStatus,
        statusType,
        statusDateTime: statusObj.StatusDateTime || '',
        statusLocation: statusObj.StatusLocation || '',
        instructions: statusObj.Instructions || '',
        origin: shipment.Origin || '',
        destination: shipment.Destination || '',
        expectedDeliveryDate: shipment.ExpectedDeliveryDate || '',
        mappedOrderStatus: mappedStatus,
        scans,
      },
    });
  } catch (err: any) {
    console.error('[track-delhivery-shipment] error:', err?.message);
    return jsonResponse({ success: false, error: err?.message || 'Tracking error' }, 500);
  }
});
