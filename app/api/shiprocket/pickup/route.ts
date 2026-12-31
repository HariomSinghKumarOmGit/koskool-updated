import { NextRequest, NextResponse } from 'next/server';
import {
  isShiprocketConfigured,
  scheduleShiprocketPickup,
} from '@/lib/shiprocket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Shiprocket credentials are not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const rawIds = Array.isArray(body?.shipmentIds)
      ? body.shipmentIds
      : body?.shipmentId
      ? [body.shipmentId]
      : [];

    if (rawIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'shipmentId or shipmentIds array is required.' },
        { status: 400 }
      );
    }

    const pickupDate = Array.isArray(body?.pickupDate)
      ? body.pickupDate
      : typeof body?.pickupDate === 'string' && body.pickupDate.trim()
      ? [body.pickupDate.trim()]
      : undefined;

    const result = await scheduleShiprocketPickup({
      shipmentIds: rawIds,
      pickupDate,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.responseMessage || result.error || 'Failed to schedule Shiprocket pickup.',
          data: result,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Pickup scheduling failed.' },
      { status: 500 }
    );
  }
}
