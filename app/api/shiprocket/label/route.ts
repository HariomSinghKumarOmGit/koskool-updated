import { NextRequest, NextResponse } from 'next/server';
import {
  generateShiprocketInvoice,
  generateShiprocketLabel,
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
    const type = body?.type === 'invoice' ? 'invoice' : 'label';

    if (type === 'invoice') {
      const orderIds = Array.isArray(body?.orderIds)
        ? body.orderIds
        : body?.orderId
        ? [body.orderId]
        : [];
      const result = await generateShiprocketInvoice(orderIds);
      return NextResponse.json({ success: result.success, data: result });
    }

    const shipmentIds = Array.isArray(body?.shipmentIds)
      ? body.shipmentIds
      : body?.shipmentId
      ? [body.shipmentId]
      : [];
    const result = await generateShiprocketLabel(shipmentIds);
    return NextResponse.json({ success: result.success, data: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate Shiprocket document.' },
      { status: 500 }
    );
  }
}
