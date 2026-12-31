import crypto from 'crypto';

const DEFAULT_BASE_URL = 'https://api-diotp.diorbit.com';

export const OTP_DIGITS = 6;
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_SESSION_COOKIE = 'koskool_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

// In-memory rate limiters (best-effort per server instance)
interface RateBucket {
  timestamps: number[];
  lastSentAt?: number;
}

const sendByPhone = new Map<string, RateBucket>();
const sendByIp = new Map<string, RateBucket>();
const verifyAttemptsByRequest = new Map<string, number>();

const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_SENDS_PER_PHONE = 5;
const MAX_SENDS_PER_IP = 12;
const MAX_VERIFY_ATTEMPTS = 5;

function getApiKey(): string {
  const key = process.env.DIOTP_API_KEY?.trim();
  if (!key) {
    throw new Error('DiOTP API key is not configured on the server.');
  }
  return key;
}

function getBaseUrl(): string {
  return (process.env.DIOTP_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function getSigningSecret(): string {
  const explicit = process.env.OTP_SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const apiKey = process.env.DIOTP_API_KEY?.trim();
  if (apiKey) {
    return crypto.createHash('sha256').update(`koskool-otp-secret:${apiKey}`).digest('hex');
  }
  throw new Error('OTP_SESSION_SECRET is not configured on the server.');
}

/**
 * Extracts a clean 10-digit Indian mobile number (6-9XXXXXXXXX).
 * Returns null if invalid.
 */
export function normalizeIndianPhone(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }
  return digits;
}

export function formatE164IndianPhone(phone10: string): string {
  return `+91${phone10}`;
}

export function formatDisplayIndianPhone(phone10: string): string {
  return `+91 ${phone10.slice(0, 5)} ${phone10.slice(5)}`;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function pruneBucket(bucket: RateBucket, now: number): number[] {
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
  return bucket.timestamps;
}

export function checkOtpSendRateLimit(phone10: string, ip: string): {
  allowed: boolean;
  error?: string;
  retryAfterSeconds?: number;
} {
  const now = Date.now();

  const phoneBucket = sendByPhone.get(phone10) || { timestamps: [] };
  pruneBucket(phoneBucket, now);

  if (phoneBucket.lastSentAt) {
    const elapsedSec = (now - phoneBucket.lastSentAt) / 1000;
    if (elapsedSec < OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - elapsedSec);
      return {
        allowed: false,
        retryAfterSeconds: wait,
        error: `Please wait ${wait}s before requesting another OTP.`,
      };
    }
  }

  if (phoneBucket.timestamps.length >= MAX_SENDS_PER_PHONE) {
    return {
      allowed: false,
      retryAfterSeconds: 60,
      error: 'Too many OTP requests for this number. Please try again in a few minutes.',
    };
  }

  const ipBucket = sendByIp.get(ip) || { timestamps: [] };
  pruneBucket(ipBucket, now);

  if (ipBucket.timestamps.length >= MAX_SENDS_PER_IP) {
    return {
      allowed: false,
      retryAfterSeconds: 60,
      error: 'Too many OTP requests from this network. Please wait a few minutes and try again.',
    };
  }

  return { allowed: true };
}

export function recordOtpSend(phone10: string, ip: string): void {
  const now = Date.now();

  const phoneBucket = sendByPhone.get(phone10) || { timestamps: [] };
  pruneBucket(phoneBucket, now);
  phoneBucket.timestamps.push(now);
  phoneBucket.lastSentAt = now;
  sendByPhone.set(phone10, phoneBucket);

  const ipBucket = sendByIp.get(ip) || { timestamps: [] };
  pruneBucket(ipBucket, now);
  ipBucket.timestamps.push(now);
  sendByIp.set(ip, ipBucket);
}

export function recordVerifyAttempt(requestId: string): { allowed: boolean; remaining: number } {
  const current = verifyAttemptsByRequest.get(requestId) || 0;
  if (current >= MAX_VERIFY_ATTEMPTS) {
    return { allowed: false, remaining: 0 };
  }
  const next = current + 1;
  verifyAttemptsByRequest.set(requestId, next);
  return { allowed: true, remaining: Math.max(0, MAX_VERIFY_ATTEMPTS - next) };
}

export function clearVerifyAttempts(requestId: string): void {
  verifyAttemptsByRequest.delete(requestId);
}

// ========================================================
// Signed HMAC Tokens (prevents bypassing OTP verification)
// ========================================================
type TokenPurpose = 'pending_otp' | 'verified_phone' | 'session';

interface BaseTokenPayload {
  purpose: TokenPurpose;
  exp: number; // unix seconds
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signData(data: string): string {
  const hmac = crypto.createHmac('sha256', getSigningSecret());
  hmac.update(data);
  return base64UrlEncode(hmac.digest());
}

export function createSignedToken<T extends Record<string, any>>(
  purpose: TokenPurpose,
  payload: T,
  ttlSeconds: number
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = base64UrlEncode(JSON.stringify({ ...payload, purpose, exp }));
  const sig = signData(body);
  return `${body}.${sig}`;
}

export function verifySignedToken<T extends Record<string, any>>(
  token: string,
  expectedPurpose: TokenPurpose
): (T & BaseTokenPayload) | null {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expectedSig = signData(body);

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(base64UrlDecode(body)) as T & BaseTokenPayload;
    if (decoded.purpose !== expectedPurpose) return null;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function derivePhoneAuthPassword(phone10: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`koskool-phone-auth:${phone10}`)
    .digest('hex');
}

export function generateCustomerCode(phone10: string): string {
  const digest = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`koskool-customer-code:${phone10}`)
    .digest('hex')
    .toUpperCase();
  const suffix = digest.slice(0, 6);
  return `KSK-${suffix}`;
}

export function generateDeterministicUuid(seed: string): string {
  const hash = crypto.createHash('sha256').update(`koskool-uid:${seed}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    'a' + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join('-');
}

// ========================================================
// DiOTP HTTP API Wrappers
// ========================================================
export interface DiOtpSendResult {
  success: boolean;
  requestId?: string;
  channel?: string;
  expiresAt?: string;
  error?: string;
  status?: number;
}

export interface DiOtpVerifyResult {
  success: boolean;
  verified?: boolean;
  error?: string;
  status?: number;
}

function extractDiOtpError(data: any, fallback: string): string {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data.error === 'string') return data.error;
  if (typeof data.error?.message === 'string') return data.error.message;
  if (typeof data.message === 'string') return data.message;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail) && data.detail[0]?.msg) return data.detail[0].msg;
  return fallback;
}

export async function sendDiOtp(phone10: string): Promise<DiOtpSendResult> {
  const apiKey = getApiKey();
  const baseUrl = getBaseUrl();

  const res = await fetch(`${baseUrl}/v1/otp/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: phone10,
      country_code: 91,
      digits: OTP_DIGITS,
    }),
    cache: 'no-store',
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const rawMsg = extractDiOtpError(data, 'Could not send OTP right now. Please try again.');
    let friendly = rawMsg;
    if (/test mode|only.*registered|verified number|trial/i.test(rawMsg)) {
      friendly =
        'OTP service is currently in Test Mode and can only send SMS to the registered test number. Please contact support or try again shortly.';
    } else if (/rate|limit|too many/i.test(rawMsg)) {
      friendly = 'Too many OTP requests for this number. Please try again after a while.';
    }
    return {
      success: false,
      status: res.status,
      error: friendly,
    };
  }

  if (!data?.request_id) {
    return {
      success: false,
      status: 502,
      error: 'Unexpected response from SMS provider. Please try again.',
    };
  }

  return {
    success: true,
    requestId: String(data.request_id),
    channel: data.channel || 'sms',
    expiresAt: data.expires_at,
  };
}

export async function verifyDiOtp(requestId: string, code: string): Promise<DiOtpVerifyResult> {
  const apiKey = getApiKey();
  const baseUrl = getBaseUrl();

  const res = await fetch(`${baseUrl}/v1/otp/verify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      request_id: requestId,
      code,
    }),
    cache: 'no-store',
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const rawMsg = extractDiOtpError(data, 'Invalid or expired OTP code.');
    let friendly = rawMsg;
    if (/expired/i.test(rawMsg)) {
      friendly = 'This OTP has expired. Please tap Resend OTP for a new code.';
    } else if (/invalid|mismatch|incorrect|wrong/i.test(rawMsg)) {
      friendly = 'Incorrect OTP code. Please check the SMS and try again.';
    } else if (/attempt|locked|too many/i.test(rawMsg)) {
      friendly = 'Too many incorrect attempts. Please request a new OTP.';
    }
    return {
      success: false,
      verified: false,
      status: res.status,
      error: friendly,
    };
  }

  // Some gateways return { verified: false } even on 200
  if (data && typeof data === 'object' && 'verified' in data && data.verified === false) {
    return {
      success: false,
      verified: false,
      status: 400,
      error: 'Incorrect OTP code. Please check the SMS and try again.',
    };
  }

  return {
    success: true,
    verified: true,
  };
}
