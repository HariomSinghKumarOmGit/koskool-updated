import { NextRequest, NextResponse } from 'next/server';
import { cancelDelhiveryShipment } from '@/lib/delhivery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const waybill = String(body?.waybill || '').trim();
    if (!waybill) {
      return NextResponse.json(
        { success: false, error: 'Waybill number is required to cancel shipment.' },
        { status: 400 }
      );
    }

    const res = await cancelDelhiveryShipment(waybill);
    return NextResponse.json({
      success: true,
      data: res,
    });
  } catch (error: any) {
    console.error('Delhivery cancel error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to cancel Delhivery shipment.',
      },
      { status: 500 }
    );
  }
}
