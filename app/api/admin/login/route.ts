import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  createSignedToken,
  OTP_SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from '@/lib/diotp';

export const runtime = 'nodejs';

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD || '';

    if (!envEmail || !envPassword) {
      return NextResponse.json(
        {
          success: false,
          error: 'Admin credentials are not configured on the server.',
        },
        { status: 500 }
      );
    }

    if (!email || !password || !safeEquals(email, envEmail) || !safeEquals(password, envPassword)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid admin ID or password.',
        },
        { status: 401 }
      );
    }

    const adminUser = {
      id: 'admin-super-01',
      email: envEmail,
      name: 'KOSKOOL Manager',
      phone: '',
      phone_verified: true,
      role: 'admin' as const,
      is_verified: true,
      email_confirmed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    const sessionToken = createSignedToken(
      'session',
      { user: adminUser },
      SESSION_MAX_AGE_SECONDS
    );

    const res = NextResponse.json({
      success: true,
      user: adminUser,
    });

    res.cookies.set(OTP_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    res.cookies.set('koskool_role', 'admin', {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return res;
  } catch (err: any) {
    console.error('[Admin Login Error]', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Unable to sign in right now. Please try again.',
      },
      { status: 500 }
    );
  }
}
