import { NextRequest, NextResponse } from 'next/server';
import { createRazorpayOrder } from '@/lib/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const amount = Number(body?.amount);
    const currency = typeof body?.currency === 'string' && body.currency ? body.currency : 'INR';
    const receipt = typeof body?.receipt === 'string' ? body.receipt : `ks_${Date.now()}`;

    if (!Number.isFinite(amount) || amount < 1) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment amount. Minimum amount is ₹1.' },
        { status: 400 }
      );
    }

    const sanitizedNotes: Record<string, string> = {};
    if (body?.notes && typeof body.notes === 'object') {
      for (const [k, v] of Object.entries(body.notes)) {
        if (v !== undefined && v !== null) {
          sanitizedNotes[String(k).slice(0, 40)] = String(v).slice(0, 250);
        }
      }
    }

    const { order, keyId } = await createRazorpayOrder({
      amountInRupees: amount,
      currency,
      receipt,
      notes: sanitizedNotes,
    });

    return NextResponse.json({
      success: true,
      keyId,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
        status: order.status,
      },
    });
  } catch (error: any) {
    console.error('Razorpay create-order error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to initiate Razorpay payment order.',
      },
      { status: 500 }
    );
  }
}
