import { NextRequest, NextResponse } from 'next/server';
import {
  cancelShiprocketOrders,
  isShiprocketConfigured,
} from '@/lib/shiprocket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Shiprocket credentials are not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const orderIds = Array.isArray(body?.orderIds)
      ? body.orderIds
      : body?.orderId
      ? [body.orderId]
      : [];

    if (orderIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Shiprocket orderId or orderIds array is required.' },
        { status: 400 }
      );
    }

    const result = await cancelShiprocketOrders(orderIds);
    return NextResponse.json({ success: result.success, data: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to cancel Shiprocket order.' },
      { status: 500 }
    );
  }
}
