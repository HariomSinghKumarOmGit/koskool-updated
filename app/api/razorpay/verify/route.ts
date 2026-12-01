import { NextRequest, NextResponse } from 'next/server';
import { fetchRazorpayPayment, verifyRazorpaySignature } from '@/lib/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const razorpay_order_id = String(body?.razorpay_order_id || '').trim();
    const razorpay_payment_id = String(body?.razorpay_payment_id || '').trim();
    const razorpay_signature = String(body?.razorpay_signature || '').trim();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: 'Missing Razorpay payment verification parameters.',
        },
        { status: 400 }
      );
    }

    const isSignatureValid = verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!isSignatureValid) {
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: 'Invalid Razorpay payment signature. Payment could not be verified.',
        },
        { status: 400 }
      );
    }

    // Cross-check payment record with Razorpay API when reachable
    const payment = await fetchRazorpayPayment(razorpay_payment_id);
    if (payment) {
      if (payment.order_id && payment.order_id !== razorpay_order_id) {
        return NextResponse.json(
          {
            success: false,
            verified: false,
            error: 'Razorpay payment order mismatch.',
          },
          { status: 400 }
        );
      }
      if (payment.status === 'failed') {
        return NextResponse.json(
          {
            success: false,
            verified: false,
            error: 'Razorpay reported this payment as failed.',
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      verified: true,
      razorpay_order_id,
      razorpay_payment_id,
      method: payment?.method || 'online',
      status: payment?.status || 'captured',
    });
  } catch (error: any) {
    console.error('Razorpay verify error:', error);
    return NextResponse.json(
      {
        success: false,
        verified: false,
        error: error?.message || 'Payment verification failed.',
      },
      { status: 500 }
    );
  }
}
