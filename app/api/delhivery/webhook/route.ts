import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { mapDelhiveryStatusToOrderStatus } from '@/lib/delhivery';
import {
  DELHIVERY_INTEGRATION_SUSPENDED,
  DELHIVERY_SUSPENDED_MESSAGE,
} from '@/lib/delhiveryTypes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorizedWebhook(req: NextRequest): boolean {
  const secret = (process.env.DELHIVERY_WEBHOOK_SECRET || '').trim();
  if (!secret) return true;

  const querySecret = req.nextUrl.searchParams.get('secret') || '';
  const headerSecret = req.headers.get('x-delhivery-webhook-secret') || '';
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^(Bearer|Token)\s+/i, '').trim();

  return querySecret === secret || headerSecret === secret || token === secret;
}

export async function POST(req: NextRequest) {
  if (DELHIVERY_INTEGRATION_SUSPENDED) {
    return NextResponse.json(
      { success: false, suspended: true, error: DELHIVERY_SUSPENDED_MESSAGE },
      { status: 503 }
    );
  }
  try {
    if (!isAuthorizedWebhook(req)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized webhook request.' },
        { status: 401 }
      );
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
      return NextResponse.json(
        { success: false, error: 'Webhook payload missing AWB and ReferenceNo.' },
        { status: 400 }
      );
    }

    const lookupParts: string[] = [];
    if (awb) lookupParts.push(`awb_number.eq.${awb}`, `tracking_id.eq.${awb}`);
    if (refNo) lookupParts.push(`order_number.eq.${refNo}`);

    const { data: order, error: findErr } = await supabase
      .from('orders')
      .select('id, order_number, shipped_at, delivered_at')
      .or(lookupParts.join(','))
      .limit(1)
      .maybeSingle();

    if (findErr || !order) {
      return NextResponse.json(
        { status: 'ignored', reason: 'Matching order not found in Supabase.' },
        { status: 200 }
      );
    }

    const mappedStatus = mapDelhiveryStatusToOrderStatus(rawStatus || 'In Transit', statusType);
    const note = `Delhivery: ${rawStatus || mappedStatus}${statusLocation ? ` @ ${statusLocation}` : ''}${instructions ? ` — ${instructions}` : ''}`;

    // Never overwrite payment_status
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

    const { error: updErr } = await supabase.from('orders').update(updates).eq('id', order.id);
    if (updErr) {
      await supabase
        .from('orders')
        .update({
          status: mappedStatus,
          tracking_notes: note,
          ...(awb ? { tracking_id: awb } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);
    }

    await supabase.from('order_tracking_updates').insert([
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
      await supabase.from('shipment_tracking_history').insert([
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
      // ignore if table not yet migrated
    }

    return NextResponse.json({
      status: 'success',
      orderNumber: order.order_number,
      mappedStatus,
    });
  } catch (error: any) {
    console.error('Delhivery webhook route error:', error?.message);
    return NextResponse.json(
      { success: false, error: error?.message || 'Webhook processing failed.' },
      { status: 500 }
    );
  }
}
