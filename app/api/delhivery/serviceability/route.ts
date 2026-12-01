import { NextRequest, NextResponse } from 'next/server';
import {
  checkDelhiveryServiceability,
  getServerDelhiverySettings,
} from '@/lib/delhivery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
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
