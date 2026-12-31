import { NextRequest, NextResponse } from 'next/server';
import {
  autoFulfillShiprocketOrder,
  getServerShiprocketSettings,
  isShiprocketConfigured,
} from '@/lib/shiprocket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const settings = await getServerShiprocketSettings();

    const isAutoTrigger = Boolean(body?.auto);
    if (isAutoTrigger && (!settings.enabled || !settings.autoShipOnOrder)) {
      return NextResponse.json({
        success: false,
        skipped: true,
        reason: !settings.enabled
          ? 'Shiprocket integration is disabled in settings.'
          : 'Auto-ship on order is disabled in settings.',
      });
    }

    if (!isShiprocketConfigured()) {
      return NextResponse.json(
        {
          success: false,
          configured: false,
          error: 'Shiprocket credentials are not configured yet (add SHIPROCKET_EMAIL in .env.local).',
        },
        { status: 503 }
      );
    }

    const orderNumber = String(body?.orderNumber || '').trim();
    const customerName = String(body?.customerName || '').trim();
    const customerPhone = String(body?.customerPhone || '').trim();
    const deliveryAddress = String(body?.deliveryAddress || '').trim();
    const city = String(body?.city || 'Delhi').trim();
    const state = String(body?.state || 'Delhi').trim();
    const pincode = String(body?.pincode || '').trim();
    const paymentMethod = String(body?.paymentMethod || 'cod').trim();

    if (!orderNumber || !customerName || !customerPhone || !deliveryAddress || !pincode) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required order fields (orderNumber, customerName, customerPhone, deliveryAddress, pincode).',
        },
        { status: 400 }
      );
    }

    const items = Array.isArray(body?.items) ? body.items : [];
    const result = await autoFulfillShiprocketOrder({
      orderId: body?.orderId ? String(body.orderId).trim() : undefined,
      orderNumber,
      orderDate: body?.orderDate ? String(body.orderDate) : undefined,
      customerName,
      customerEmail: body?.customerEmail ? String(body.customerEmail).trim() : undefined,
      customerPhone,
      deliveryAddress,
      address2: body?.address2 ? String(body.address2).trim() : undefined,
      city,
      state,
      pincode,
      paymentMethod,
      items,
      subtotal: Number(body?.subtotal || 0),
      discountAmount: Number(body?.discountAmount || 0),
      shippingCost: Number(body?.shippingCost || 0),
      totalAmount: Number(body?.totalAmount || 0),
      promoCode: body?.promoCode ? String(body.promoCode).trim() : undefined,
      preferredCourierId: body?.preferredCourierId ? Number(body.preferredCourierId) : undefined,
      forceRetry: Boolean(body?.forceRetry),
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Auto-fulfillment via Shiprocket failed.',
          data: result,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Shiprocket auto-ship error:', error?.message);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unexpected error during Shiprocket auto-shipment.',
      },
      { status: 500 }
    );
  }
}
