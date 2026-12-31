import { NextRequest, NextResponse } from 'next/server';
import {
  createSignedToken,
  OTP_SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  verifySignedToken,
} from '@/lib/diotp';
import { PhoneSessionUser, updatePhoneUserProfile } from '@/lib/phoneAuthServer';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(OTP_SESSION_COOKIE)?.value;
    if (!token) {
      return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
    }

    const decoded = verifySignedToken<{ user: PhoneSessionUser }>(token, 'session');
    if (!decoded?.user?.id) {
      return NextResponse.json({ success: false, error: 'Session expired' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const name = typeof body?.name === 'string' ? body.name.trim() : decoded.user.name;
    const email =
      typeof body?.email === 'string' ? body.email.trim().toLowerCase() : decoded.user.email;

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const updatedUser: PhoneSessionUser = {
      ...decoded.user,
      name: name || decoded.user.name,
      email,
    };

    await updatePhoneUserProfile({
      id: updatedUser.id,
      phone: updatedUser.phone,
      customer_code: updatedUser.customer_code,
      name: updatedUser.name,
      email: updatedUser.email || undefined,
    });

    const newToken = createSignedToken('session', { user: updatedUser }, SESSION_MAX_AGE_SECONDS);
    const res = NextResponse.json({ success: true, user: updatedUser });
    res.cookies.set(OTP_SESSION_COOKIE, newToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err: any) {
    console.error('[Profile Update Error]', err);
    return NextResponse.json(
      { success: false, error: 'Could not update profile.' },
      { status: 500 }
    );
  }
}
