import crypto from 'crypto';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export function getRazorpayCredentials(): RazorpayCredentials {
  const keyId =
    process.env.RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

  if (!keyId || !keySecret) {
    throw new Error(
      'Razorpay API credentials are not configured on the server. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
    );
  }

  return { keyId, keySecret };
}

function getAuthHeader(creds: RazorpayCredentials): string {
  const token = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  return `Basic ${token}`;
}

export interface CreateRazorpayOrderParams {
  amountInRupees: number;
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResponse {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
}

export async function createRazorpayOrder(
  params: CreateRazorpayOrderParams
): Promise<{ order: RazorpayOrderResponse; keyId: string }> {
  const creds = getRazorpayCredentials();

  const amountPaise = Math.round(Number(params.amountInRupees) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    throw new Error('Order amount must be at least ₹1.00 for online payment.');
  }

  const safeReceipt = (params.receipt || `ks_${Date.now()}`).slice(0, 40);

  const response = await fetch(`${RAZORPAY_API_BASE}/orders`, {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(creds),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: params.currency || 'INR',
      receipt: safeReceipt,
      notes: params.notes || {},
    }),
    cache: 'no-store',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      data?.error?.description ||
      data?.error?.reason ||
      data?.message ||
      `Razorpay order creation failed (${response.status})`;
    throw new Error(errMsg);
  }

  return { order: data as RazorpayOrderResponse, keyId: creds.keyId };
}

export function verifyRazorpaySignature(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): boolean {
  const creds = getRazorpayCredentials();
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = params;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expectedSignature = crypto
    .createHmac('sha256', creds.keySecret)
    .update(body)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(razorpay_signature.trim(), 'utf8');

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function fetchRazorpayPayment(paymentId: string): Promise<{
  id: string;
  order_id?: string;
  status?: string;
  method?: string;
  amount?: number;
  currency?: string;
} | null> {
  try {
    const creds = getRazorpayCredentials();
    const response = await fetch(
      `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: getAuthHeader(creds),
        },
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      return null;
    }

    return await response.json();
  } catch {
    return null;
  }
}
