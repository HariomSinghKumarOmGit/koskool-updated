import { NextResponse } from 'next/server';
import {
  clearVerifyAttempts,
  createSignedToken,
  formatE164IndianPhone,
  OTP_DIGITS,
  recordVerifyAttempt,
  verifyDiOtp,
  verifySignedToken,
} from '@/lib/diotp';
import { findProfileByPhone } from '@/lib/phoneAuthServer';
import { verifyAdminPin } from '@/lib/adminAuth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const otpToken = typeof body?.otpToken === 'string' ? body.otpToken : '';
    const code = typeof body?.code === 'string' ? body.code.replace(/\D/g, '') : '';

    const pending = verifySignedToken<{
      requestId: string;
      phone: string;
      isAdminPin?: boolean;
      adminSlot?: number;
    }>(otpToken, 'pending_otp');

    if (!pending?.requestId || !pending?.phone) {
      return NextResponse.json(
        {
          success: false,
          error: 'OTP session expired. Please request a new OTP.',
        },
        { status: 400 }
      );
    }

    if (code.length !== OTP_DIGITS) {
      return NextResponse.json(
        {
          success: false,
          error: `Please enter the complete ${OTP_DIGITS}-digit OTP code.`,
        },
        { status: 400 }
      );
    }

    const attempt = recordVerifyAttempt(pending.requestId);
    if (!attempt.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Too many incorrect attempts. Please tap Resend OTP for a new code.',
        },
        { status: 429 }
      );
    }

    if (pending.isAdminPin) {
      const verifiedAdmin = verifyAdminPin(pending.phone, code);
      if (!verifiedAdmin) {
        return NextResponse.json(
          {
            success: false,
            error: 'Incorrect PIN. Please try again.',
            attemptsRemaining: attempt.remaining,
          },
          { status: 400 }
        );
      }

      clearVerifyAttempts(pending.requestId);

      const verifiedToken = createSignedToken(
        'verified_phone',
        {
          phone: verifiedAdmin.id,
          verifiedAt: new Date().toISOString(),
          isAdmin: true,
          adminSlot: verifiedAdmin.slot,
        },
        900
      );

      return NextResponse.json({
        success: true,
        verifiedToken,
        phone: verifiedAdmin.id,
        e164Phone: formatE164IndianPhone(verifiedAdmin.id),
        isNewUser: false,
        existingProfile: {
          name: `Admin ${verifiedAdmin.slot}`,
          email: '',
        },
      });
    }

    const verifyResult = await verifyDiOtp(pending.requestId, code);
    if (!verifyResult.success || !verifyResult.verified) {
      return NextResponse.json(
        {
          success: false,
          error: verifyResult.error || 'Incorrect OTP code. Please try again.',
          attemptsRemaining: attempt.remaining,
        },
        { status: verifyResult.status && verifyResult.status >= 400 && verifyResult.status < 500 ? verifyResult.status : 400 }
      );
    }

    clearVerifyAttempts(pending.requestId);

    // Issue short-lived signed token proving this phone passed OTP (15 min to finish profile step)
    const verifiedToken = createSignedToken(
      'verified_phone',
      {
        phone: pending.phone,
        verifiedAt: new Date().toISOString(),
      },
      900
    );

    const existingProfile = await findProfileByPhone(pending.phone);
    const hasName = Boolean(
      existingProfile?.name &&
        existingProfile.name.trim() &&
        existingProfile.name.trim().toLowerCase() !== 'koskool customer' &&
        existingProfile.name.trim().toLowerCase() !== 'valued customer'
    );

    return NextResponse.json({
      success: true,
      verifiedToken,
      phone: pending.phone,
      e164Phone: formatE164IndianPhone(pending.phone),
      isNewUser: !existingProfile || !hasName,
      existingProfile: existingProfile
        ? {
            name: existingProfile.name || '',
            email:
              existingProfile.email && !String(existingProfile.email).endsWith('@phone.koskool.in')
                ? existingProfile.email
                : '',
            customer_code: existingProfile.customer_code || undefined,
          }
        : null,
    });
  } catch (err: any) {
    console.error('[OTP Verify Error]', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Unable to verify OTP right now. Please try again.',
      },
      { status: 500 }
    );
  }
}
