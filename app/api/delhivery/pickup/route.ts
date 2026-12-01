import { NextRequest, NextResponse } from 'next/server';
import { createDelhiveryPickupRequest } from '@/lib/delhivery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pickupDate =
      String(body?.pickupDate || '').trim() ||
      new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const pickupTime = String(body?.pickupTime || '14:00:00').trim();
    const pickupLocation = body?.pickupLocation ? String(body.pickupLocation).trim() : undefined;
    const expectedPackageCount = Number(body?.expectedPackageCount || 1);

    const res = await createDelhiveryPickupRequest({
      pickupDate,
      pickupTime,
      pickupLocation,
      expectedPackageCount,
    });

    return NextResponse.json({
      success: true,
      data: res,
    });
  } catch (error: any) {
    console.error('Delhivery pickup request error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to schedule Delhivery pickup request.',
      },
      { status: 500 }
    );
  }
}
