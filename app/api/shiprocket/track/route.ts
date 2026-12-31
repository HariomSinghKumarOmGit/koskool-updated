import { NextRequest, NextResponse } from 'next/server';
import {
  isShiprocketConfigured,
  persistShiprocketTrackingScans,
  trackShiprocketShipment,
} from '@/lib/shiprocket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        error: 'Shiprocket credentials are not fully configured.',
      },
      { status: 503 }
    );
  }

  try {
    const awb = req.nextUrl.searchParams.get('awb') || '';
    const shipmentId = req.nextUrl.searchParams.get('shipmentId') || '';
    const orderNumber = req.nextUrl.searchParams.get('orderNumber') || '';
    const sync = req.nextUrl.searchParams.get('sync') === 'true';

    if (!awb && !shipmentId && !orderNumber) {
      return NextResponse.json(
        {
          success: false,
          error: 'Provide awb, shipmentId, or orderNumber query parameter.',
        },
        { status: 400 }
      );
    }

    const result = await trackShiprocketShipment({
      awb: awb || undefined,
      shipmentId: shipmentId || undefined,
      orderNumber: orderNumber || undefined,
    });

    if (!result) {
      return NextResponse.json({
        success: true,
        data: null,
        message: 'No tracking updates available from Shiprocket yet.',
      });
    }

    // Persist live scan locations & current hub into Supabase orders + shipment_tracking_history
    if (sync && (result.awb || orderNumber)) {
      try {
        await persistShiprocketTrackingScans({
          orderNumber: orderNumber || undefined,
          awb: result.awb || awb || undefined,
          courierName: result.courierName,
          currentStatus: result.currentStatus,
          mappedOrderStatus: result.mappedOrderStatus,
          etd: result.etd,
          deliveredDate: result.deliveredDate,
          trackingUrl: result.trackingUrl,
          activities: result.activities,
          rawPayload: result.raw,
        });
      } catch {
        // don't fail live tracking response if persistence fails
      }
    }

    const latestScan = result.activities[0];
    return NextResponse.json({
      success: true,
      data: {
        ...result,
        currentLocation: latestScan?.location || result.origin || '',
        latestActivity: latestScan?.activity || result.currentStatus || '',
      },
    });
  } catch (error: any) {
    console.error('Shiprocket track error:', error?.message);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to fetch Shiprocket tracking status.',
      },
      { status: 400 }
    );
  }
}
