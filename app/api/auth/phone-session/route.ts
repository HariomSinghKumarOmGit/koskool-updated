import { NextResponse } from 'next/server';
import {
  createSignedToken,
  OTP_SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  verifySignedToken,
} from '@/lib/diotp';
import { createOrLoadPhoneUser } from '@/lib/phoneAuthServer';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const verifiedToken = typeof body?.verifiedToken === 'string' ? body.verifiedToken : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    const verified = verifySignedToken<{ phone: string; verifiedAt: string; isAdmin?: boolean }>(
      verifiedToken,
      'verified_phone'
    );

    if (!verified?.phone) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phone verification expired. Please verify your mobile number again.',
        },
        { status: 401 }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please enter a valid email address or leave it blank.',
        },
        { status: 400 }
      );
    }

    const isAdminPinSession = Boolean(verified.isAdmin && verified.phone === '9911209851');

    const { user: loadedUser, supabaseSession } = await createOrLoadPhoneUser({
      phone10: verified.phone,
      name: name || (isAdminPinSession ? 'Store Admin' : undefined),
      email: email || undefined,
    });

    const user = isAdminPinSession
      ? {
          ...loadedUser,
          role: 'admin' as const,
          name: loadedUser.name && loadedUser.name !== 'KOSKOOL Customer' ? loadedUser.name : 'Store Admin',
        }
      : loadedUser;

    const sessionToken = createSignedToken(
      'session',
      { user },
      SESSION_MAX_AGE_SECONDS
    );

    const res = NextResponse.json({
      success: true,
      user,
      supabaseSession,
    });

    res.cookies.set(OTP_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return res;
  } catch (err: any) {
    console.error('[Phone Session Error]', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Could not complete sign in. Please try again.',
      },
      { status: 500 }
    );
  }
}
