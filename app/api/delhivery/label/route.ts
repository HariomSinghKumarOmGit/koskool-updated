import { NextRequest, NextResponse } from 'next/server';
import { fetchDelhiveryPackingSlip } from '@/lib/delhivery';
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
    const waybill = req.nextUrl.searchParams.get('waybill') || '';
    if (!waybill.trim()) {
      return NextResponse.json(
        { success: false, error: 'Waybill parameter is required.' },
        { status: 400 }
      );
    }

    const slip = await fetchDelhiveryPackingSlip(waybill);
    return NextResponse.json({
      success: true,
      data: slip,
    });
  } catch (error: any) {
    console.error('Delhivery label fetch error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to fetch Delhivery packing slip.',
      },
      { status: 500 }
    );
  }
}
