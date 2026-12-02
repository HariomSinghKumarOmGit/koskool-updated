import { NextRequest, NextResponse } from 'next/server';
import { createDelhiveryShipment } from '@/lib/delhivery';
import {
  DELHIVERY_INTEGRATION_SUSPENDED,
  DELHIVERY_SUSPENDED_MESSAGE,
} from '@/lib/delhiveryTypes';
import { supabase } from '@/lib/supabase';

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

    const orderId = String(body?.orderId || '').trim();
    const orderNumber = String(body?.orderNumber || '').trim();
    const customerName = String(body?.customerName || '').trim();
    const customerPhone = String(body?.customerPhone || '').trim();
    const deliveryAddress = String(body?.deliveryAddress || '').trim();
    const city = String(body?.city || 'Delhi').trim();
    const state = String(body?.state || 'Delhi').trim();
    const pincode = String(body?.pincode || '').trim();
    const paymentMethod = String(body?.paymentMethod || 'Pre-paid').trim();
    const totalAmount = Number(body?.totalAmount || 0);
    const itemsSummary = String(body?.itemsSummary || 'KOSKOOL School Footwear').trim();
    const quantity = Number(body?.quantity || 1);
    const weightGrams = body?.weightGrams ? Number(body.weightGrams) : undefined;
    const pickupLocation = body?.pickupLocation ? String(body.pickupLocation).trim() : undefined;
    const shippingMode = body?.shippingMode === 'S' ? 'S' : body?.shippingMode === 'E' ? 'E' : undefined;
    const waybill = body?.waybill ? String(body.waybill).trim() : undefined;

    if (!orderNumber || !customerName || !customerPhone || !deliveryAddress || !pincode) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Missing required shipment fields (orderNumber, customerName, customerPhone, deliveryAddress, pincode).',
        },
        { status: 400 }
      );
    }

    // Duplicate shipment guard against Supabase orders table
    try {
      const lookup = orderId
        ? await supabase.from('orders').select('id, order_number, tracking_id, awb_number, status, shipment_status').eq('id', orderId).maybeSingle()
        : await supabase.from('orders').select('id, order_number, tracking_id, awb_number, status, shipment_status').ilike('order_number', orderNumber).maybeSingle();

      const existing = lookup.data;
      const existingAwb = existing?.awb_number || existing?.tracking_id;
      if (existingAwb && existing?.status !== 'Cancelled' && existing?.shipment_status !== 'Cancelled') {
        return NextResponse.json(
          {
            success: false,
            error: `Duplicate shipment prevented: Order ${existing.order_number} already has active AWB ${existingAwb}.`,
          },
          { status: 409 }
        );
      }
    } catch {
      // proceed if pre-migration or local-only test order
    }

    const result = await createDelhiveryShipment({
      orderNumber,
      customerName,
      customerPhone,
      deliveryAddress,
      city,
      state,
      pincode,
      paymentMethod,
      totalAmount,
      itemsSummary,
      quantity,
      weightGrams,
      pickupLocation,
      shippingMode,
      waybill,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Delhivery shipment creation failed.',
          data: result,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        trackingUrl: result.waybill
          ? `https://www.delhivery.com/track/package/${encodeURIComponent(result.waybill)}`
          : undefined,
      },
    });
  } catch (error: any) {
    console.error('Delhivery shipment create error:', error?.message);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to create Delhivery shipment.',
      },
      { status: 500 }
    );
  }
}
