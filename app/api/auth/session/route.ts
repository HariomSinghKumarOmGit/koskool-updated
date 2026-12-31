import { NextRequest, NextResponse } from 'next/server';
import { OTP_SESSION_COOKIE, verifySignedToken } from '@/lib/diotp';
import type { PhoneSessionUser } from '@/lib/phoneAuthServer';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get(OTP_SESSION_COOKIE)?.value;
    if (!token) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    const decoded = verifySignedToken<{ user: PhoneSessionUser }>(token, 'session');
    if (!decoded?.user?.id) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    return NextResponse.json({
      authenticated: true,
      user: decoded.user,
    });
  } catch {
    return NextResponse.json({ authenticated: false, user: null });
  }
}
