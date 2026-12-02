import { NextRequest, NextResponse } from 'next/server';
import { editDelhiveryShipment } from '@/lib/delhivery';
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
    const waybill = String(body?.waybill || '').trim();
    if (!waybill) {
      return NextResponse.json(
        { success: false, error: 'Waybill number is required to edit shipment.' },
        { status: 400 }
      );
    }

    const pt =
      body?.pt === 'COD'
        ? 'COD'
        : body?.pt === 'Pre-paid' || body?.pt === 'Prepaid'
        ? 'Pre-paid'
        : undefined;

    const res = await editDelhiveryShipment({
      waybill,
      pt,
      cod: body?.cod !== undefined ? Number(body.cod) : undefined,
      gm: body?.gm !== undefined ? Number(body.gm) : undefined,
      shipment_height:
        body?.shipment_height !== undefined ? Number(body.shipment_height) : undefined,
      shipment_width:
        body?.shipment_width !== undefined ? Number(body.shipment_width) : undefined,
      shipment_length:
        body?.shipment_length !== undefined ? Number(body.shipment_length) : undefined,
      name: body?.name ? String(body.name) : undefined,
      add: body?.add ? String(body.add) : undefined,
      phone: body?.phone ? String(body.phone) : undefined,
    });

    return NextResponse.json({
      success: true,
      data: res,
    });
  } catch (error: any) {
    console.error('Delhivery shipment edit error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to update Delhivery shipment.',
      },
      { status: 500 }
    );
  }
}
