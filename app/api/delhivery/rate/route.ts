import { NextRequest, NextResponse } from 'next/server';
import { calculateDelhiveryRate } from '@/lib/delhivery';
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
    const destinationPin = req.nextUrl.searchParams.get('destinationPin') || '';
    const originPin = req.nextUrl.searchParams.get('originPin') || undefined;
    const weightGrams = Number(req.nextUrl.searchParams.get('weightGrams') || 0) || undefined;
    const paymentModeRaw = req.nextUrl.searchParams.get('paymentMode') || 'Pre-paid';
    const paymentMode = paymentModeRaw.toUpperCase() === 'COD' ? 'COD' : 'Pre-paid';
    const codAmount = Number(req.nextUrl.searchParams.get('codAmount') || 0) || undefined;
    const modeRaw = req.nextUrl.searchParams.get('mode');
    const shippingMode = modeRaw === 'S' ? 'S' : modeRaw === 'E' ? 'E' : undefined;

    const rate = await calculateDelhiveryRate({
      originPin,
      destinationPin,
      weightGrams,
      paymentMode,
      codAmount,
      shippingMode,
    });

    return NextResponse.json({
      success: true,
      data: rate,
    });
  } catch (error: any) {
    console.error('Delhivery rate calculation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to calculate Delhivery freight charges.',
      },
      { status: 400 }
    );
  }
}
