import { NextRequest, NextResponse } from 'next/server';
import {
  getServerDelhiverySettings,
  registerDelhiveryWarehouse,
} from '@/lib/delhivery';
import {
  DELHIVERY_INTEGRATION_SUSPENDED,
  DELHIVERY_SUSPENDED_MESSAGE,
} from '@/lib/delhiveryTypes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (DELHIVERY_INTEGRATION_SUSPENDED) {
    return NextResponse.json(
      { success: false, suspended: true, error: DELHIVERY_SUSPENDED_MESSAGE },
      { status: 503 }
    );
  }
  try {
    const body = await req.json();
    const settings = await getServerDelhiverySettings();

    const name = String(body?.name || settings.pickupLocation || '').trim();
    const phone = String(body?.phone || settings.originPhone || '').trim();
    const address = String(body?.address || settings.originAddress || '').trim();
    const city = String(body?.city || settings.originCity || 'Delhi').trim();
    const state = String(body?.state || settings.originState || 'Delhi').trim();
    const pin = String(body?.pin || settings.originPin || '110039').trim();

    if (!name || !phone || !address || !pin) {
      return NextResponse.json(
        {
          success: false,
          error: 'Warehouse name, 10-digit phone, address, and 6-digit PIN are required.',
        },
        { status: 400 }
      );
    }

    const result = await registerDelhiveryWarehouse({
      name,
      phone,
      address,
      city,
      state,
      pin,
      email: body?.email,
      contactPerson: body?.contactPerson,
      registeredName: body?.registeredName,
      returnAddress: body?.returnAddress,
      environment: body?.environment === 'staging' ? 'staging' : settings.environment,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Delhivery warehouse registration error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to register pickup warehouse with Delhivery.',
      },
      { status: 500 }
    );
  }
}
