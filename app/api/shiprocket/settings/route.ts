import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import {
  getMaskedShiprocketConfig,
  getServerShiprocketSettings,
} from '@/lib/shiprocket';
import { ShiprocketSettings } from '@/lib/shiprocketTypes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getServerShiprocketSettings();
    const config = getMaskedShiprocketConfig();
    return NextResponse.json({
      success: true,
      data: settings,
      config,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Shiprocket settings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const current = await getServerShiprocketSettings();

    const next: ShiprocketSettings = {
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
      autoShipOnOrder:
        body.autoShipOnOrder !== undefined ? Boolean(body.autoShipOnOrder) : current.autoShipOnOrder,
      pickupLocation:
        typeof body.pickupLocation === 'string' && body.pickupLocation.trim()
          ? body.pickupLocation.trim()
          : current.pickupLocation,
      originPin:
        typeof body.originPin === 'string' && /^\d{6}$/.test(body.originPin.replace(/\D/g, '').slice(0, 6))
          ? body.originPin.replace(/\D/g, '').slice(0, 6)
          : current.originPin,
      preferredCourierStrategy:
        body.preferredCourierStrategy === 'cheapest' ||
        body.preferredCourierStrategy === 'fastest' ||
        body.preferredCourierStrategy === 'recommended'
          ? body.preferredCourierStrategy
          : current.preferredCourierStrategy,
      defaultWeightKg:
        Number(body.defaultWeightKg) > 0 ? Number(body.defaultWeightKg) : current.defaultWeightKg,
      defaultLengthCm:
        Number(body.defaultLengthCm) > 0 ? Number(body.defaultLengthCm) : current.defaultLengthCm,
      defaultBreadthCm:
        Number(body.defaultBreadthCm) > 0 ? Number(body.defaultBreadthCm) : current.defaultBreadthCm,
      defaultHeightCm:
        Number(body.defaultHeightCm) > 0 ? Number(body.defaultHeightCm) : current.defaultHeightCm,
      hsnCode:
        typeof body.hsnCode === 'string' && body.hsnCode.trim()
          ? body.hsnCode.trim()
          : current.hsnCode,
    };

    const { error } = await supabase.from('app_settings').upsert(
      { key: 'shiprocket_settings', value: next, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: next,
      config: getMaskedShiprocketConfig(),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to save Shiprocket settings.' },
      { status: 500 }
    );
  }
}
