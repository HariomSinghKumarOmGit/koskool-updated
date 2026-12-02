import { NextRequest, NextResponse } from 'next/server';
import { trackDelhiveryShipment } from '@/lib/delhivery';
import {
  DELHIVERY_INTEGRATION_SUSPENDED,
  DELHIVERY_SUSPENDED_MESSAGE,
} from '@/lib/delhiveryTypes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (DELHIVERY_INTEGRATION_SUSPENDED) {
    return NextResponse.json(
      { success: false, suspended: true, error: DELHIVERY_SUSPENDED_MESSAGE },
      { status: 503 }
    );
  }
  try {
    const waybill = req.nextUrl.searchParams.get('waybill') || undefined;
    const orderNumber = req.nextUrl.searchParams.get('orderNumber') || undefined;

    if (!waybill && !orderNumber) {
      return NextResponse.json(
        { success: false, error: 'Provide either waybill or orderNumber query parameter.' },
        { status: 400 }
      );
    }

    const tracking = await trackDelhiveryShipment({ waybill, orderNumber });
    if (!tracking) {
      return NextResponse.json(
        {
          success: false,
          error: 'No Delhivery shipment record found for this AWB / Order ID yet.',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: tracking,
    });
  } catch (error: any) {
    console.error('Delhivery tracking error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to fetch Delhivery tracking status.',
      },
      { status: 500 }
    );
  }
}
