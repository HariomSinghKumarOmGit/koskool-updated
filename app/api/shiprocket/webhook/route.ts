import { NextRequest, NextResponse } from 'next/server';
import {
  buildShiprocketTrackingUrl,
  mapShiprocketStatusToOrderStatus,
  persistShiprocketTrackingScans,
} from '@/lib/shiprocket';
import { ShiprocketTrackingActivity } from '@/lib/shiprocketTypes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorizedWebhook(req: NextRequest): boolean {
  const secret = (process.env.SHIPROCKET_WEBHOOK_SECRET || '').trim();
  if (!secret) return true;

  const querySecret = req.nextUrl.searchParams.get('secret') || '';
  const tokenHeader = req.headers.get('x-api-key') || '';
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.replace(/^(Bearer|Token)\s+/i, '').trim();

  return querySecret === secret || tokenHeader === secret || bearerToken === secret;
}

export async function POST(req: NextRequest) {
  try {
    if (!isAuthorizedWebhook(req)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized webhook request.' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const awb = String(body?.awb || body?.awb_code || '').trim();
    const orderNumber = String(body?.order_id || body?.channel_order_id || '').trim();
    const rawStatus = String(body?.current_status || body?.shipment_status || '').trim();
    const statusId = body?.current_status_id ?? body?.shipment_status_id;
    const courierName = String(body?.courier_name || 'Shiprocket').trim();
    const etd = body?.etd || body?.edd || undefined;
    const scansRaw = Array.isArray(body?.scans) ? body.scans : [];

    if (!awb && !orderNumber) {
      return NextResponse.json(
        { success: false, error: 'Webhook payload missing awb and order_id.' },
        { status: 400 }
      );
    }

    const activities: ShiprocketTrackingActivity[] = scansRaw.map((s: any) => ({
      date: String(s?.date || ''),
      status: String(s?.['sr-status-label'] || s?.status || rawStatus || ''),
      activity: String(s?.activity || rawStatus || ''),
      location: String(s?.location || body?.current_location || ''),
      srStatus: s?.['sr-status'] ?? statusId,
      srStatusLabel: s?.['sr-status-label'],
    }));

    // Ensure current_location is preserved even if webhook omits scans[]
    if (activities.length === 0 && (body?.current_location || rawStatus)) {
      activities.push({
        date: new Date().toISOString(),
        status: rawStatus || 'In Transit',
        activity: rawStatus || 'Status updated',
        location: String(body?.current_location || ''),
        srStatus: statusId,
      });
    }

    const mappedStatus = mapShiprocketStatusToOrderStatus(
      rawStatus || activities[0]?.activity || 'In Transit',
      statusId
    );

    const persisted = await persistShiprocketTrackingScans({
      orderNumber: orderNumber || undefined,
      awb: awb || undefined,
      courierName,
      currentStatus: rawStatus || mappedStatus,
      mappedOrderStatus: mappedStatus,
      etd: etd ? String(etd) : undefined,
      deliveredDate: body?.delivered_date ? String(body.delivered_date) : undefined,
      trackingUrl: awb ? buildShiprocketTrackingUrl(awb) : undefined,
      activities,
      rawPayload: body,
    });

    if (!persisted.synced) {
      return NextResponse.json(
        { status: 'ignored', reason: 'Matching order not found in Supabase.' },
        { status: 200 }
      );
    }

    return NextResponse.json({
      success: true,
      orderNumber,
      mappedStatus,
      awb,
      insertedScans: persisted.insertedScans,
      latestLocation: activities[0]?.location || null,
    });
  } catch (error: any) {
    console.error('Shiprocket webhook error:', error?.message);
    return NextResponse.json(
      { success: false, error: error?.message || 'Webhook processing error.' },
      { status: 500 }
    );
  }
}
