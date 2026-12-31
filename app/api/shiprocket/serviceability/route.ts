import { NextRequest, NextResponse } from 'next/server';
import {
  checkShiprocketServiceability,
  isShiprocketConfigured,
  resolvePickupLocationName,
} from '@/lib/shiprocket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        error: 'Shiprocket credentials are not fully configured (missing SHIPROCKET_EMAIL or SHIPROCKET_PASSWORD).',
      },
      { status: 503 }
    );
  }

  try {
    const pincode = req.nextUrl.searchParams.get('pincode') || '';
    const pickupParam = req.nextUrl.searchParams.get('pickupPostcode') || '';
    const weightParam = req.nextUrl.searchParams.get('weightKg');
    const codParam = req.nextUrl.searchParams.get('cod');
    const declaredValueParam = req.nextUrl.searchParams.get('declaredValue');

    const { originPin } = await resolvePickupLocationName();
    const result = await checkShiprocketServiceability({
      deliveryPostcode: pincode,
      pickupPostcode: pickupParam || originPin,
      weightKg: weightParam ? Number(weightParam) : undefined,
      cod: codParam === '1' || codParam === 'true',
      declaredValue: declaredValueParam ? Number(declaredValueParam) : undefined,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Shiprocket serviceability error:', error?.message);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to verify pincode serviceability via Shiprocket.',
      },
      { status: 400 }
    );
  }
}
