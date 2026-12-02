import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import {
  getMaskedDelhiveryToken,
  getServerDelhiverySettings,
} from '@/lib/delhivery';
import {
  DELHIVERY_INTEGRATION_SUSPENDED,
  DELHIVERY_SUSPENDED_MESSAGE,
  DelhiverySettings,
} from '@/lib/delhiveryTypes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getServerDelhiverySettings();
    const maskedToken = getMaskedDelhiveryToken();

    return NextResponse.json({
      success: true,
      suspended: DELHIVERY_INTEGRATION_SUSPENDED,
      configured: Boolean(maskedToken),
      maskedToken,
      data: settings,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Delhivery settings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (DELHIVERY_INTEGRATION_SUSPENDED) {
    return NextResponse.json(
      {
        success: false,
        suspended: true,
        error: DELHIVERY_SUSPENDED_MESSAGE,
      },
      { status: 503 }
    );
  }
  try {
    const body = (await req.json()) as Partial<DelhiverySettings>;
    const current = await getServerDelhiverySettings();

    const next: DelhiverySettings = {
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
      environment: body.environment === 'staging' ? 'staging' : 'production',
      pickupLocation: String(body.pickupLocation ?? current.pickupLocation).trim() || 'KOSKOOL BAWANA',
      originPin: String(body.originPin ?? current.originPin).replace(/\D/g, '').slice(0, 6) || '110039',
      originCity: String(body.originCity ?? current.originCity).trim() || 'Delhi',
      originState: String(body.originState ?? current.originState).trim() || 'Delhi',
      originAddress: String(body.originAddress ?? current.originAddress).trim() || 'Sector 2, Bawana Industrial Area, Delhi',
      originPhone: String(body.originPhone ?? current.originPhone).trim() || '8130458265',
      sellerName: String(body.sellerName ?? current.sellerName).trim() || 'KOSKOOL Footwear',
      shippingMode: body.shippingMode === 'S' ? 'S' : 'E',
      defaultWeightGrams:
        body.defaultWeightGrams && Number(body.defaultWeightGrams) > 0
          ? Math.round(Number(body.defaultWeightGrams))
          : current.defaultWeightGrams,
      autoManifestOnOrder:
        body.autoManifestOnOrder !== undefined
          ? Boolean(body.autoManifestOnOrder)
          : current.autoManifestOnOrder,
    };

    const { error } = await supabase.from('app_settings').upsert(
      {
        key: 'delhivery_settings',
        value: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );

    if (error) {
      console.warn('Supabase delhivery_settings save warning:', error.message);
    }

    return NextResponse.json({
      success: true,
      data: next,
      maskedToken: getMaskedDelhiveryToken(),
      dbSynced: !error,
      dbWarning: error?.message,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to save Delhivery settings.' },
      { status: 500 }
    );
  }
}
