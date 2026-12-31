import { NextResponse } from 'next/server';
import {
  getMaskedShiprocketConfig,
  getShiprocketPickupLocations,
  getShiprocketToken,
  getShiprocketWalletBalance,
} from '@/lib/shiprocket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const config = getMaskedShiprocketConfig();
  if (!config.configured) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        config,
        error: !config.email
          ? 'SHIPROCKET_EMAIL is missing in .env.local. Add your Shiprocket API User Email ID and restart.'
          : 'SHIPROCKET_PASSWORD is missing in .env.local.',
      },
      { status: 400 }
    );
  }

  try {
    await getShiprocketToken(true);
    let pickupLocations: Array<{
      id: number;
      pickup_location: string;
      pin_code?: string;
      city?: string;
      state?: string;
      is_primary_location?: number;
      phone_verified?: number;
    }> = [];
    const [locsResult, walletBalance] = await Promise.all([
      getShiprocketPickupLocations().catch(() => []),
      getShiprocketWalletBalance(),
    ]);

    pickupLocations = locsResult.map((l) => ({
      id: l.id,
      pickup_location: l.pickup_location,
      pin_code: l.pin_code,
      city: l.city,
      state: l.state,
      is_primary_location: l.is_primary_location,
      phone_verified: l.phone_verified,
    }));

    return NextResponse.json({
      success: true,
      configured: true,
      authenticated: true,
      config,
      walletBalance,
      pickupLocations,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        configured: true,
        authenticated: false,
        config,
        error: error?.message || 'Shiprocket authentication failed.',
      },
      { status: 401 }
    );
  }
}
