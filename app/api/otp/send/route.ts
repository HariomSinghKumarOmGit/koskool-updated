import { NextResponse } from 'next/server';
import {
  checkOtpSendRateLimit,
  createSignedToken,
  formatDisplayIndianPhone,
  getClientIp,
  normalizeIndianPhone,
  OTP_DIGITS,
  OTP_RESEND_COOLDOWN_SECONDS,
  recordOtpSend,
  sendDiOtp,
} from '@/lib/diotp';

export const runtime = 'nodejs';

const ADMIN_LOGIN_PHONE = '9911209851';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const phone10 = normalizeIndianPhone(body?.phone);

    if (!phone10) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please enter a valid 10-digit Indian mobile number.',
        },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const rate = checkOtpSendRateLimit(phone10, ip);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: rate.error,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    if (phone10 === ADMIN_LOGIN_PHONE) {
      const otpToken = createSignedToken(
        'pending_otp',
        {
          requestId: 'admin_pin_login',
          phone: phone10,
          isAdminPin: true,
        },
        600
      );

      return NextResponse.json({
        success: true,
        otpToken,
        phone: phone10,
        formattedPhone: formatDisplayIndianPhone(phone10),
        digits: OTP_DIGITS,
        cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      });
    }

    const result = await sendDiOtp(phone10);
    if (!result.success || !result.requestId) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Failed to send OTP. Please try again.',
        },
        { status: result.status && result.status >= 400 && result.status < 600 ? result.status : 502 }
      );
    }

    recordOtpSend(phone10, ip);

    // Signed token binds the DiOTP request_id to this exact phone number (10 min expiry)
    const otpToken = createSignedToken(
      'pending_otp',
      {
        requestId: result.requestId,
        phone: phone10,
      },
      600
    );

    return NextResponse.json({
      success: true,
      otpToken,
      phone: phone10,
      formattedPhone: formatDisplayIndianPhone(phone10),
      digits: OTP_DIGITS,
      expiresAt: result.expiresAt,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    });
  } catch (err: any) {
    console.error('[OTP Send Error]', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Unable to send OTP right now. Please try again later.',
      },
      { status: 500 }
    );
  }
}
