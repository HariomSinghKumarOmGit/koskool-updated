import { NextRequest, NextResponse } from 'next/server';
import {
  checkDelhiveryServiceability,
  getServerDelhiverySettings,
} from '@/lib/delhivery';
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
    const pincode = req.nextUrl.searchParams.get('pincode') || '';
    const settings = await getServerDelhiverySettings();
    const result = await checkDelhiveryServiceability(pincode, settings.environment);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Delhivery serviceability error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to verify Delhivery pincode serviceability.',
      },
      { status: 400 }
    );
  }
}
