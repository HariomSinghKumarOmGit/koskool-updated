import { supabase } from '@/lib/supabase';
import {
  DEFAULT_SHIPROCKET_SETTINGS,
  ShiprocketAutoFulfillResult,
  ShiprocketAwbResult,
  ShiprocketCourierOption,
  ShiprocketCourierStrategy,
  ShiprocketMappedOrderStatus,
  ShiprocketOrderCreateResult,
  ShiprocketPickupLocation,
  ShiprocketPickupResult,
  ShiprocketServiceabilityResult,
  ShiprocketSettings,
  ShiprocketTrackingActivity,
  ShiprocketTrackingResult,
} from '@/lib/shiprocketTypes';

const SHIPROCKET_BASE_URL = 'https://apiv2.shiprocket.in/v1/external';
const TOKEN_TTL_MS = 9 * 24 * 60 * 60 * 1000; // Shiprocket tokens expire in 10 days; refresh after 9 days

interface CachedToken {
  token: string;
  fetchedAt: number;
  email: string;
}

// Persist across hot reloads in dev & across warm serverless invocations
const globalForShiprocket = globalThis as typeof globalThis & {
  __shiprocketTokenCache?: CachedToken | null;
};

export function getShiprocketCredentials(): { email: string; password: string } {
  const email = (process.env.SHIPROCKET_EMAIL || '').trim();
  const password = (process.env.SHIPROCKET_PASSWORD || '').trim();
  return { email, password };
}

export function isShiprocketConfigured(): boolean {
  const { email, password } = getShiprocketCredentials();
  return Boolean(email && password);
}

export function getMaskedShiprocketConfig(): {
  configured: boolean;
  email: string | null;
  hasPassword: boolean;
  pickupLocation: string;
  originPin: string;
  autoShipEnv: boolean;
} {
  const { email, password } = getShiprocketCredentials();
  return {
    configured: Boolean(email && password),
    email: email || null,
    hasPassword: Boolean(password),
    pickupLocation: (process.env.SHIPROCKET_PICKUP_LOCATION || '').trim() || 'work',
    originPin: (process.env.SHIPROCKET_ORIGIN_PIN || '').trim() || '110039',
    autoShipEnv: process.env.SHIPROCKET_AUTO_SHIP !== 'false',
  };
}

export async function getShiprocketWalletBalance(): Promise<number | null> {
  try {
    const data = await shiprocketFetch<any>('/account/details/wallet-balance');
    const raw = data?.data?.balance_amount ?? data?.balance_amount;
    if (raw === undefined || raw === null || raw === '') return null;
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  } catch {
    return null;
  }
}

export async function getServerShiprocketSettings(): Promise<ShiprocketSettings> {
  const envDefaults: ShiprocketSettings = {
    ...DEFAULT_SHIPROCKET_SETTINGS,
    autoShipOnOrder: process.env.SHIPROCKET_AUTO_SHIP !== 'false',
    pickupLocation:
      (process.env.SHIPROCKET_PICKUP_LOCATION || '').trim() ||
      DEFAULT_SHIPROCKET_SETTINGS.pickupLocation,
    originPin:
      (process.env.SHIPROCKET_ORIGIN_PIN || '').trim() ||
      DEFAULT_SHIPROCKET_SETTINGS.originPin,
  };

  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'shiprocket_settings')
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const val = data.value as Partial<ShiprocketSettings>;
      const strategy: ShiprocketCourierStrategy =
        val.preferredCourierStrategy === 'cheapest' || val.preferredCourierStrategy === 'fastest'
          ? val.preferredCourierStrategy
          : 'recommended';
      return {
        enabled: val.enabled !== false,
        autoShipOnOrder:
          val.autoShipOnOrder !== undefined ? Boolean(val.autoShipOnOrder) : envDefaults.autoShipOnOrder,
        pickupLocation: (val.pickupLocation || envDefaults.pickupLocation).trim(),
        originPin: (val.originPin || envDefaults.originPin).replace(/\D/g, '').slice(0, 6) || '110039',
        preferredCourierStrategy: strategy,
        defaultWeightKg:
          val.defaultWeightKg && Number(val.defaultWeightKg) > 0
            ? Number(val.defaultWeightKg)
            : envDefaults.defaultWeightKg,
        defaultLengthCm:
          val.defaultLengthCm && Number(val.defaultLengthCm) > 0
            ? Number(val.defaultLengthCm)
            : envDefaults.defaultLengthCm,
        defaultBreadthCm:
          val.defaultBreadthCm && Number(val.defaultBreadthCm) > 0
            ? Number(val.defaultBreadthCm)
            : envDefaults.defaultBreadthCm,
        defaultHeightCm:
          val.defaultHeightCm && Number(val.defaultHeightCm) > 0
            ? Number(val.defaultHeightCm)
            : envDefaults.defaultHeightCm,
        hsnCode: (val.hsnCode || envDefaults.hsnCode).trim() || '6402',
      };
    }
  } catch (err) {
    console.warn('getServerShiprocketSettings fallback:', err);
  }

  return envDefaults;
}

export async function getShiprocketToken(forceRefresh = false): Promise<string> {
  const { email, password } = getShiprocketCredentials();
  if (!email) {
    throw new Error(
      'SHIPROCKET_EMAIL is not configured. Add your Shiprocket API User Email ID to .env.local (SHIPROCKET_EMAIL) and restart the server.'
    );
  }
  if (!password) {
    throw new Error(
      'SHIPROCKET_PASSWORD is not configured. Add your Shiprocket API User password to .env.local (SHIPROCKET_PASSWORD) and restart the server.'
    );
  }

  const cached = globalForShiprocket.__shiprocketTokenCache;
  if (
    !forceRefresh &&
    cached &&
    cached.email === email &&
    Date.now() - cached.fetchedAt < TOKEN_TTL_MS &&
    cached.token
  ) {
    return cached.token;
  }

  const response = await fetch(`${SHIPROCKET_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.token) {
    const msg =
      data?.message ||
      data?.error ||
      (data?.errors ? JSON.stringify(data.errors) : '') ||
      `Shiprocket auth failed (HTTP ${response.status})`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }

  globalForShiprocket.__shiprocketTokenCache = {
    token: String(data.token),
    fetchedAt: Date.now(),
    email,
  };

  return String(data.token);
}

async function shiprocketFetch<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    allowRetryOn401?: boolean;
  } = {}
): Promise<T> {
  const allowRetry = options.allowRetryOn401 !== false;
  const token = await getShiprocketToken(false);
  const url = `${SHIPROCKET_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const doRequest = async (bearer: string) => {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });
    const text = await res.text();
    let parsed: any = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { rawText: text };
    }
    return { res, parsed };
  };

  let { res, parsed } = await doRequest(token);

  if (res.status === 401 && allowRetry) {
    const freshToken = await getShiprocketToken(true);
    ({ res, parsed } = await doRequest(freshToken));
  }

  if (!res.ok) {
    const fieldErrors =
      parsed?.errors && typeof parsed.errors === 'object'
        ? Object.entries(parsed.errors)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
            .join(' | ')
        : '';
    const errMsg =
      fieldErrors ||
      parsed?.message ||
      parsed?.error ||
      `Shiprocket API returned HTTP ${res.status}`;
    throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
  }

  return parsed as T;
}

export async function getShiprocketPickupLocations(): Promise<ShiprocketPickupLocation[]> {
  const data = await shiprocketFetch<any>('/settings/company/pickup');
  const locations = data?.data?.shipping_address;
  return Array.isArray(locations) ? locations : [];
}

export async function resolvePickupLocationName(preferred?: string): Promise<{
  pickupLocation: string;
  originPin: string;
}> {
  const settings = await getServerShiprocketSettings();
  const desired = (preferred || settings.pickupLocation || '').trim();

  try {
    const locations = await getShiprocketPickupLocations();
    if (locations.length > 0) {
      const exact = locations.find(
        (loc) => loc.pickup_location?.toLowerCase() === desired.toLowerCase()
      );
      if (exact) {
        return {
          pickupLocation: exact.pickup_location,
          originPin: String(exact.pin_code || settings.originPin || '110039').replace(/\D/g, '').slice(0, 6),
        };
      }
      const primary = locations.find((loc) => Number(loc.is_primary_location) === 1) || locations[0];
      if (primary?.pickup_location) {
        return {
          pickupLocation: primary.pickup_location,
          originPin: String(primary.pin_code || settings.originPin || '110039').replace(/\D/g, '').slice(0, 6),
        };
      }
    }
  } catch (err) {
    console.warn('Could not fetch Shiprocket pickup locations, using configured name:', err);
  }

  return {
    pickupLocation: desired || 'work',
    originPin: settings.originPin || '110039',
  };
}

export async function checkShiprocketServiceability(params: {
  deliveryPostcode: string;
  pickupPostcode?: string;
  weightKg?: number;
  cod?: boolean;
  declaredValue?: number;
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
  orderId?: string | number;
}): Promise<ShiprocketServiceabilityResult> {
  const settings = await getServerShiprocketSettings();
  const dPin = String(params.deliveryPostcode || '').replace(/\D/g, '').slice(0, 6);
  const pPin = String(params.pickupPostcode || settings.originPin || '110039')
    .replace(/\D/g, '')
    .slice(0, 6);

  if (!/^\d{6}$/.test(dPin)) {
    throw new Error('Please provide a valid 6-digit Indian delivery PIN code.');
  }
  if (!/^\d{6}$/.test(pPin)) {
    throw new Error('Please provide a valid 6-digit pickup PIN code.');
  }

  const weightKg = Math.max(0.1, Number(params.weightKg || settings.defaultWeightKg || 0.6));
  const qs = new URLSearchParams({
    pickup_postcode: pPin,
    delivery_postcode: dPin,
    weight: String(weightKg),
    cod: params.cod ? '1' : '0',
  });
  if (params.declaredValue && Number(params.declaredValue) > 0) {
    qs.set('declared_value', String(Math.round(Number(params.declaredValue))));
  }
  if (params.lengthCm) qs.set('length', String(params.lengthCm));
  if (params.breadthCm) qs.set('breadth', String(params.breadthCm));
  if (params.heightCm) qs.set('height', String(params.heightCm));
  if (params.orderId) qs.set('order_id', String(params.orderId));

  const data = await shiprocketFetch<any>(`/courier/serviceability/?${qs.toString()}`);
  const companiesRaw = data?.data?.available_courier_companies;
  const recommendedId = data?.data?.recommended_courier_company_id
    ? Number(data.data.recommended_courier_company_id)
    : null;

  if (!Array.isArray(companiesRaw) || companiesRaw.length === 0) {
    return {
      pickupPostcode: pPin,
      deliveryPostcode: dPin,
      serviceable: false,
      codAvailable: false,
      recommendedCourierId: null,
      recommendedCourierName: '',
      lowestRate: null,
      fastestEtd: '',
      couriers: [],
      remarks: data?.message || 'No Shiprocket courier partner services this PIN code currently.',
    };
  }

  const couriers: ShiprocketCourierOption[] = companiesRaw
    .map((c: any) => ({
      courierCompanyId: Number(c.courier_company_id),
      courierName: String(c.courier_name || ''),
      rate: Number(c.rate ?? c.freight_charge ?? 0),
      codCharges: Number(c.cod_charges ?? 0),
      freightCharge: Number(c.freight_charge ?? 0),
      estimatedDeliveryDays: String(c.estimated_delivery_days || ''),
      etd: String(c.etd || ''),
      rating: Number(c.rating || 0),
      codAvailable: Number(c.cod) === 1,
      isRecommended: recommendedId !== null && Number(c.courier_company_id) === recommendedId,
      chargeWeight: Number(c.charge_weight ?? weightKg),
    }))
    .sort((a, b) => a.rate - b.rate);

  const recommended =
    couriers.find((c) => c.isRecommended) ||
    couriers[0];

  const fastest = [...couriers].sort((a, b) => {
    const da = parseInt(a.estimatedDeliveryDays, 10) || 999;
    const db = parseInt(b.estimatedDeliveryDays, 10) || 999;
    return da - db;
  })[0];

  return {
    pickupPostcode: pPin,
    deliveryPostcode: dPin,
    serviceable: true,
    codAvailable: couriers.some((c) => c.codAvailable),
    recommendedCourierId: recommended?.courierCompanyId ?? null,
    recommendedCourierName: recommended?.courierName || '',
    lowestRate: couriers[0]?.rate ?? null,
    fastestEtd: fastest?.etd || fastest?.estimatedDeliveryDays || '',
    couriers,
  };
}

function selectBestCourier(
  couriers: ShiprocketCourierOption[],
  strategy: ShiprocketCourierStrategy,
  isCod: boolean
): ShiprocketCourierOption | null {
  if (!couriers || couriers.length === 0) return null;
  const eligible = isCod ? couriers.filter((c) => c.codAvailable) : couriers;
  const pool = eligible.length > 0 ? eligible : couriers;

  if (strategy === 'recommended') {
    const rec = pool.find((c) => c.isRecommended);
    if (rec) return rec;
  }

  if (strategy === 'fastest') {
    return [...pool].sort((a, b) => {
      const da = parseInt(a.estimatedDeliveryDays, 10) || 999;
      const db = parseInt(b.estimatedDeliveryDays, 10) || 999;
      if (da !== db) return da - db;
      return a.rate - b.rate;
    })[0];
  }

  // cheapest (default fallback)
  return [...pool].sort((a, b) => a.rate - b.rate)[0];
}

function sanitizePhone10(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits || '9999999999';
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const clean = String(fullName || 'Customer').trim().replace(/\s+/g, ' ');
  const parts = clean.split(' ');
  const firstName = parts[0] || 'Customer';
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

function formatShiprocketOrderDate(dateInput?: string): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  // Convert to IST (UTC+5:30) YYYY-MM-DD HH:mm
  const ist = new Date(safe.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 16).replace('T', ' ');
}

export interface CreateShiprocketOrderInput {
  orderNumber: string;
  orderDate?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  deliveryAddress: string;
  address2?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  paymentMethod: string;
  items: Array<{
    id?: string;
    sku?: string;
    name: string;
    price: number;
    quantity: number;
    selectedSize?: string;
    selectedColour?: string;
  }>;
  subtotal: number;
  discountAmount?: number;
  shippingCost?: number;
  totalAmount?: number;
  promoCode?: string;
  pickupLocation?: string;
  weightKg?: number;
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
  comment?: string;
}

export async function createShiprocketOrder(
  input: CreateShiprocketOrderInput
): Promise<ShiprocketOrderCreateResult> {
  const settings = await getServerShiprocketSettings();
  const { pickupLocation } = await resolvePickupLocationName(input.pickupLocation);

  const cleanPin = String(input.pincode || '').replace(/\D/g, '').slice(0, 6);
  if (!/^\d{6}$/.test(cleanPin)) {
    throw new Error(`Invalid destination PIN code "${input.pincode}". Shiprocket requires 6 digits.`);
  }

  const { firstName, lastName } = splitName(input.customerName);
  const isCod = String(input.paymentMethod || '').toLowerCase() === 'cod';
  const totalUnits = Math.max(
    1,
    input.items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0)
  );

  // Build order_items using exact unit selling prices; pass promo discount at order level via total_discount
  const orderItems =
    input.items.length > 0
      ? input.items.map((item, idx) => {
          const qty = Math.max(1, Number(item.quantity) || 1);
          const unitPrice = Math.max(0, Number(item.price) || 0);
          const variantBits = [
            item.selectedSize ? `Size ${item.selectedSize}` : '',
            item.selectedColour || '',
          ].filter(Boolean);
          const itemName = variantBits.length > 0
            ? `${item.name} (${variantBits.join(', ')})`
            : item.name;
          const skuBase = (item.sku || item.id || `KS-${idx + 1}`)
            .replace(/[^a-zA-Z0-9_-]/g, '')
            .slice(0, 32);
          const sizeTag = item.selectedSize
            ? `-${String(item.selectedSize).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}`
            : '';

          return {
            name: itemName.slice(0, 120),
            sku: `${skuBase || `ITEM${idx + 1}`}${sizeTag}`.slice(0, 50),
            units: qty,
            selling_price: unitPrice,
            discount: 0,
            tax: 0,
            hsn: Number(settings.hsnCode) || 6402,
          };
        })
      : [
          {
            name: 'KOSKOOL School Footwear',
            sku: 'KS-ORDER',
            units: 1,
            selling_price: Math.max(0, Number(input.subtotal || input.totalAmount || 0)),
            discount: 0,
            tax: 0,
            hsn: Number(settings.hsnCode) || 6402,
          },
        ];

  const itemsSum = orderItems.reduce((sum, i) => sum + i.selling_price * i.units, 0);
  const subTotal = Math.max(0, Math.round((Number(input.subtotal) > 0 ? Number(input.subtotal) : itemsSum) * 100) / 100);
  const totalDiscount = Math.max(0, Math.round(Number(input.discountAmount || 0) * 100) / 100);
  const shippingCharges = Math.max(0, Math.round(Number(input.shippingCost || 0) * 100) / 100);

  // Per Shiprocket adhoc API: Net COD collectible = (sub_total + shipping_charges) - total_discount
  const commentParts: string[] = [];
  if (input.promoCode) commentParts.push(`Promo: ${input.promoCode} (-₹${totalDiscount})`);
  if (input.comment) commentParts.push(input.comment);

  const cleanAddress = (input.deliveryAddress || '').trim();
  const safeAddress = cleanAddress.length >= 3 ? cleanAddress.slice(0, 190) : `${cleanAddress || 'Address'}, ${input.city || 'Delhi'}`.slice(0, 190);

  const payload = {
    order_id: input.orderNumber,
    order_date: formatShiprocketOrderDate(input.orderDate),
    pickup_location: pickupLocation,
    channel_id: '',
    comment: commentParts.join(' | ').slice(0, 200),
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: safeAddress,
    billing_address_2: (input.address2 || '').trim().slice(0, 190),
    billing_city: (input.city || 'Delhi').trim(),
    billing_pincode: Number(cleanPin),
    billing_state: (input.state || 'Delhi').trim(),
    billing_country: input.country || 'India',
    billing_email:
      input.customerEmail && input.customerEmail.includes('@')
        ? input.customerEmail.trim()
        : 'orders@koskool.com',
    billing_phone: sanitizePhone10(input.customerPhone),
    shipping_is_billing: true,
    order_items: orderItems,
    payment_method: isCod ? 'COD' : 'Prepaid',
    shipping_charges: shippingCharges,
    giftwrap_charges: 0,
    transaction_charges: 0,
    total_discount: totalDiscount,
    sub_total: subTotal,
    length: Math.max(1, Number(input.lengthCm || settings.defaultLengthCm || 32)),
    breadth: Math.max(1, Number(input.breadthCm || settings.defaultBreadthCm || 25)),
    height: Math.max(1, Number(input.heightCm || settings.defaultHeightCm || 12)),
    weight: Math.max(0.1, Number(input.weightKg || settings.defaultWeightKg * totalUnits || 0.6)),
  };

  const data = await shiprocketFetch<any>('/orders/create/adhoc', {
    method: 'POST',
    body: payload,
  });

  if (!data?.shipment_id && !data?.order_id) {
    return {
      success: false,
      error: data?.message || 'Shiprocket did not return order_id or shipment_id.',
      raw: data,
    };
  }

  return {
    success: true,
    orderId: data.order_id,
    shipmentId: data.shipment_id,
    status: data.status || 'NEW',
    statusCode: data.status_code,
    onboardingCompletedNow: data.onboarding_completed_now,
    awbCode: data.awb_code || undefined,
    courierCompanyId: data.courier_company_id ? Number(data.courier_company_id) : undefined,
    courierName: data.courier_name || undefined,
    raw: data,
  };
}

export async function assignShiprocketAwb(params: {
  shipmentId: string | number;
  courierId?: number;
}): Promise<ShiprocketAwbResult> {
  const payload: Record<string, any> = {
    shipment_id: Number(params.shipmentId) || params.shipmentId,
  };
  if (params.courierId) {
    payload.courier_id = Number(params.courierId);
  }

  const data = await shiprocketFetch<any>('/courier/assign/awb', {
    method: 'POST',
    body: payload,
  });

  const respData = data?.response?.data || data?.data || data;
  const awbCode = respData?.awb_code ? String(respData.awb_code).trim() : '';

  if (data?.awb_assign_status === 0 || !awbCode) {
    const errText =
      data?.response?.data?.awb_assign_error ||
      data?.message ||
      respData?.message ||
      'Shiprocket could not assign an AWB for this shipment.';
    return {
      success: false,
      shipmentId: params.shipmentId,
      error: errText,
      raw: data,
    };
  }

  return {
    success: true,
    awbCode,
    courierCompanyId: respData?.courier_company_id ? Number(respData.courier_company_id) : params.courierId,
    courierName: respData?.courier_name ? String(respData.courier_name) : undefined,
    shipmentId: respData?.shipment_id || params.shipmentId,
    pickupScheduledDate: respData?.pickup_scheduled_date || undefined,
    raw: data,
  };
}

export async function scheduleShiprocketPickup(params: {
  shipmentIds: Array<string | number>;
  pickupDate?: string[];
}): Promise<ShiprocketPickupResult> {
  const numericIds = params.shipmentIds
    .map((id) => Number(id))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (numericIds.length === 0) {
    return {
      success: false,
      error: 'Valid numeric Shiprocket shipment_id is required to schedule pickup.',
    };
  }

  const payload: Record<string, any> = {
    shipment_id: numericIds,
  };
  if (params.pickupDate && params.pickupDate.length > 0) {
    payload.pickup_date = params.pickupDate;
  }

  const data = await shiprocketFetch<any>('/courier/generate/pickup', {
    method: 'POST',
    body: payload,
  });

  const pickupStatus = data?.pickup_status ?? data?.response?.pickup_status;
  const scheduledDate = data?.response?.pickup_scheduled_date || data?.pickup_scheduled_date || '';
  const tokenNo = data?.response?.pickup_token_number || '';
  const responseMsg = data?.response?.data || data?.message || '';

  return {
    success: pickupStatus === 1 || String(pickupStatus) === '1' || Boolean(scheduledDate),
    pickupStatus,
    pickupScheduledDate: scheduledDate || undefined,
    pickupTokenNumber: tokenNo ? String(tokenNo) : undefined,
    responseMessage: typeof responseMsg === 'string' ? responseMsg : JSON.stringify(responseMsg),
    raw: data,
  };
}

export function buildShiprocketTrackingUrl(awb?: string): string {
  if (!awb) return '';
  return `https://shiprocket.co/tracking/${encodeURIComponent(awb.trim())}`;
}

export function mapShiprocketStatusToOrderStatus(
  statusText: string,
  statusId?: number | string
): ShiprocketMappedOrderStatus {
  const id = Number(statusId);
  const s = String(statusText || '').toLowerCase();

  // Common Shiprocket status IDs
  if (id === 7) return 'Delivered';
  if (id === 8 || id === 12 || id === 13 || id === 14 || id === 16 || id === 45) return 'Cancelled';
  if (id === 9 || id === 10 || id === 15 || id === 22) return 'RTO Initiated';
  if (id === 17) return 'Out for Delivery';
  if (id === 18 || id === 20 || id === 42) return 'In Transit';
  if (id === 19) return 'Picked Up';
  if (id === 3 || id === 4 || id === 5 || id === 11) return 'Ready to Ship';
  if (id === 2 || id === 6) return 'Shipped';

  if (s.includes('cancel')) return 'Cancelled';
  if (s.includes('rto delivered') || s.includes('returned')) return 'Returned';
  if (s.includes('rto')) return 'RTO Initiated';
  if (s.includes('undeliver') || s.includes('failed') || s.includes('ndr')) return 'Failed Delivery';
  if (s.includes('delivered') && !s.includes('out for')) return 'Delivered';
  if (s.includes('out for delivery')) return 'Out for Delivery';
  if (s.includes('in transit') || s.includes('reached') || s.includes('dispatched')) return 'In Transit';
  if (s.includes('picked up')) return 'Picked Up';
  if (s.includes('pickup scheduled') || s.includes('pickup queued') || s.includes('manifest') || s.includes('awb assigned')) {
    return 'Ready to Ship';
  }
  if (s.includes('shipped')) return 'Shipped';
  if (s.includes('new') || s.includes('processing')) return 'Processing';

  return 'Shipped';
}

export async function trackShiprocketShipment(params: {
  awb?: string;
  shipmentId?: string | number;
  orderNumber?: string;
}): Promise<ShiprocketTrackingResult | null> {
  let data: any = null;

  if (params.awb?.trim()) {
    data = await shiprocketFetch<any>(
      `/courier/track/awb/${encodeURIComponent(params.awb.trim())}`
    );
  } else if (params.shipmentId) {
    data = await shiprocketFetch<any>(
      `/courier/track/shipment/${encodeURIComponent(String(params.shipmentId))}`
    );
  } else if (params.orderNumber?.trim()) {
    data = await shiprocketFetch<any>(
      `/courier/track?order_id=${encodeURIComponent(params.orderNumber.trim())}`
    );
  } else {
    throw new Error('AWB, Shipment ID, or Order Number is required for Shiprocket tracking.');
  }

  const root =
    data?.tracking_data ||
    (Array.isArray(data) && data[0]?.tracking_data) ||
    data?.[0]?.tracking_data ||
    (params.orderNumber && data?.[params.orderNumber]?.tracking_data) ||
    data;

  const shipmentTrack = Array.isArray(root?.shipment_track) ? root.shipment_track[0] : root?.shipment_track;
  if (!shipmentTrack && !root?.track_status) {
    return null;
  }

  const activitiesRaw = Array.isArray(root?.shipment_track_activities)
    ? root.shipment_track_activities
    : [];

  const activities: ShiprocketTrackingActivity[] = activitiesRaw.map((a: any) => ({
    date: String(a.date || ''),
    status: String(a['sr-status-label'] || a.status || a.activity || ''),
    activity: String(a.activity || ''),
    location: String(a.location || ''),
    srStatus: a['sr-status'],
    srStatusLabel: a['sr-status-label'],
  }));

  const awb = String(shipmentTrack?.awb_code || params.awb || '').trim();
  const currentStatus = String(
    shipmentTrack?.current_status ||
      activities[0]?.status ||
      (root?.shipment_status ? `Status ${root.shipment_status}` : 'Processing')
  ).trim();
  const currentStatusId = root?.shipment_status ? Number(root.shipment_status) : undefined;

  return {
    awb,
    orderId: shipmentTrack?.order_id,
    shipmentId: shipmentTrack?.shipment_id || params.shipmentId,
    courierName: String(shipmentTrack?.courier_name || 'Shiprocket'),
    currentStatus,
    currentStatusId,
    mappedOrderStatus: mapShiprocketStatusToOrderStatus(currentStatus, currentStatusId),
    etd: String(root?.etd || shipmentTrack?.edd || ''),
    deliveredDate: shipmentTrack?.delivered_date || undefined,
    origin: shipmentTrack?.origin || undefined,
    destination: shipmentTrack?.destination || undefined,
    trackingUrl: root?.track_url || buildShiprocketTrackingUrl(awb),
    activities,
    raw: data,
  };
}

function safeIsoDate(raw?: string): string {
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  // Try Shiprocket "YYYY-MM-DD HH:mm:ss" as IST
  const m = String(raw).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)$/);
  if (m) {
    const ist = new Date(`${m[1]}T${m[2].length === 5 ? `${m[2]}:00` : m[2]}+05:30`);
    if (!Number.isNaN(ist.getTime())) return ist.toISOString();
  }
  return new Date().toISOString();
}

/**
 * Syncs Shiprocket live status & every real scan location checkpoint into Supabase
 * (`orders` + deduplicated `shipment_tracking_history`).
 */
export async function persistShiprocketTrackingScans(params: {
  orderId?: string;
  orderNumber?: string;
  awb?: string;
  courierName?: string;
  currentStatus: string;
  mappedOrderStatus: ShiprocketMappedOrderStatus;
  etd?: string;
  deliveredDate?: string;
  trackingUrl?: string;
  activities?: ShiprocketTrackingActivity[];
  rawPayload?: any;
}): Promise<{ synced: boolean; orderId?: string; insertedScans: number }> {
  let order: any = null;
  if (params.orderId && /^[0-9a-f]{8}-/i.test(params.orderId)) {
    const { data } = await supabase
      .from('orders')
      .select('id, order_number, status, shipped_at, delivered_at')
      .eq('id', params.orderId)
      .maybeSingle();
    order = data;
  } else {
    const lookupParts: string[] = [];
    if (params.awb?.trim()) {
      const cleanAwb = params.awb.trim();
      lookupParts.push(`awb_number.eq.${cleanAwb}`, `tracking_id.eq.${cleanAwb}`);
    }
    if (params.orderNumber?.trim()) {
      lookupParts.push(`order_number.eq.${params.orderNumber.trim()}`);
    }
    if (lookupParts.length === 0) return { synced: false, insertedScans: 0 };

    const { data } = await supabase
      .from('orders')
      .select('id, order_number, status, shipped_at, delivered_at')
      .or(lookupParts.join(','))
      .limit(1)
      .maybeSingle();
    order = data;
  }

  if (!order?.id) {
    return { synced: false, insertedScans: 0 };
  }

  const activities = Array.isArray(params.activities) ? params.activities : [];
  const latest = activities[0];
  const latestLocation = latest?.location?.trim() || '';
  const latestActivity = latest?.activity?.trim() || '';
  const nowIso = new Date().toISOString();
  const courierLabel = params.courierName || 'Shiprocket';
  const noteParts = [`Shiprocket (${courierLabel}): ${params.currentStatus || params.mappedOrderStatus}`];
  if (latestLocation) noteParts.push(`@ ${latestLocation}`);
  if (latestActivity && latestActivity !== params.currentStatus) noteParts.push(`— ${latestActivity}`);
  const note = noteParts.join(' ');

  const updates: Record<string, any> = {
    status: params.mappedOrderStatus,
    shipment_status: params.currentStatus || params.mappedOrderStatus,
    courier_name: courierLabel,
    delivery_provider: 'Shiprocket',
    tracking_notes: note,
    updated_at: nowIso,
  };
  if (params.awb?.trim()) {
    updates.awb_number = params.awb.trim();
    updates.tracking_id = params.awb.trim();
    updates.tracking_url = params.trackingUrl || buildShiprocketTrackingUrl(params.awb);
  } else if (params.trackingUrl) {
    updates.tracking_url = params.trackingUrl;
  }
  if (params.etd) {
    updates.estimated_delivery_date = String(params.etd);
  }
  if (
    ['Picked Up', 'In Transit', 'Shipped', 'Out for Delivery'].includes(params.mappedOrderStatus) &&
    !order.shipped_at
  ) {
    updates.shipped_at = latest?.date ? safeIsoDate(latest.date) : nowIso;
  }
  if (params.mappedOrderStatus === 'Delivered' && !order.delivered_at) {
    updates.delivered_at = params.deliveredDate ? safeIsoDate(params.deliveredDate) : nowIso;
  }

  await supabase.from('orders').update(updates).eq('id', order.id);

  // Deduplicate & insert all live location checkpoints into shipment_tracking_history
  let insertedScans = 0;
  try {
    const { data: existingRows } = await supabase
      .from('shipment_tracking_history')
      .select('raw_status, status_location, event_time')
      .eq('order_id', order.id);

    const existingKeys = new Set<string>(
      (existingRows || []).map((r: any) => {
        const ts = new Date(r.event_time || 0).getTime();
        const bucket = Number.isFinite(ts) ? Math.floor(ts / 60000) : 0;
        return `${String(r.raw_status || '').trim().toLowerCase()}|${String(r.status_location || '').trim().toLowerCase()}|${bucket}`;
      })
    );

    const toInsert: any[] = [];
    const candidateScans =
      activities.length > 0
        ? activities
        : [
            {
              date: nowIso,
              status: params.currentStatus || params.mappedOrderStatus,
              activity: latestActivity || params.currentStatus || params.mappedOrderStatus,
              location: latestLocation,
            },
          ];

    for (const scan of candidateScans.slice(0, 40)) {
      const eventIso = safeIsoDate(scan.date);
      const rawStatus = String(scan.srStatusLabel || scan.status || params.currentStatus || '').trim();
      const loc = String(scan.location || '').trim();
      const ts = new Date(eventIso).getTime();
      const bucket = Number.isFinite(ts) ? Math.floor(ts / 60000) : 0;
      const key = `${rawStatus.toLowerCase()}|${loc.toLowerCase()}|${bucket}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      toInsert.push({
        order_id: order.id,
        awb_number: params.awb?.trim() || null,
        delivery_provider: courierLabel,
        status: mapShiprocketStatusToOrderStatus(rawStatus || params.currentStatus, scan.srStatus),
        raw_status: rawStatus || params.mappedOrderStatus,
        status_location: loc || null,
        instructions: scan.activity
          ? `${scan.activity}${loc ? ` (${loc})` : ''}`
          : note,
        event_time: eventIso,
        raw_payload: scan,
      });
    }

    if (toInsert.length > 0) {
      const { error: insErr } = await supabase.from('shipment_tracking_history').insert(toInsert);
      if (!insErr) insertedScans = toInsert.length;
    }
  } catch {
    // ignore gracefully if RLS/table unavailable
  }

  return { synced: true, orderId: order.id, insertedScans };
}

export async function generateShiprocketLabel(shipmentIds: Array<string | number>): Promise<{
  success: boolean;
  labelUrl?: string;
  raw: any;
}> {
  const numericIds = shipmentIds.map((id) => Number(id)).filter((n) => Number.isFinite(n) && n > 0);
  if (numericIds.length === 0) {
    throw new Error('Valid Shiprocket shipment_id is required to generate label.');
  }
  const data = await shiprocketFetch<any>('/courier/generate/label', {
    method: 'POST',
    body: { shipment_id: numericIds },
  });
  return {
    success: Boolean(data?.label_created || data?.label_url),
    labelUrl: data?.label_url || undefined,
    raw: data,
  };
}

export async function generateShiprocketInvoice(orderIds: Array<string | number>): Promise<{
  success: boolean;
  invoiceUrl?: string;
  raw: any;
}> {
  const numericIds = orderIds.map((id) => Number(id)).filter((n) => Number.isFinite(n) && n > 0);
  if (numericIds.length === 0) {
    throw new Error('Valid Shiprocket order_id is required to generate invoice.');
  }
  const data = await shiprocketFetch<any>('/orders/print/invoice', {
    method: 'POST',
    body: { ids: numericIds },
  });
  return {
    success: Boolean(data?.is_invoice_created || data?.invoice_url),
    invoiceUrl: data?.invoice_url || undefined,
    raw: data,
  };
}

export async function cancelShiprocketOrders(orderIds: Array<string | number>): Promise<{
  success: boolean;
  raw: any;
}> {
  const numericIds = orderIds.map((id) => Number(id)).filter((n) => Number.isFinite(n) && n > 0);
  if (numericIds.length === 0) {
    throw new Error('Valid Shiprocket order_id is required to cancel order.');
  }
  const data = await shiprocketFetch<any>('/orders/cancel', {
    method: 'POST',
    body: { ids: numericIds },
  });
  return {
    success: Number(data?.status_code) === 200 || data?.status === 1 || true,
    raw: data,
  };
}

/**
 * Full zero-manual-intervention fulfillment pipeline:
 * 1. Checks Supabase duplicate guard
 * 2. Creates Shiprocket order (preserving promo discount & shipping cost)
 * 3. Checks serviceability & auto-selects best courier
 * 4. Assigns AWB
 * 5. Schedules pickup
 * 6. Saves tracking details & history back into Supabase
 */
export async function autoFulfillShiprocketOrder(params: {
  orderId?: string;
  orderNumber: string;
  orderDate?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  deliveryAddress: string;
  address2?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: string;
  items: CreateShiprocketOrderInput['items'];
  subtotal: number;
  discountAmount?: number;
  shippingCost?: number;
  totalAmount?: number;
  promoCode?: string;
  preferredCourierId?: number;
  forceRetry?: boolean;
}): Promise<ShiprocketAutoFulfillResult> {
  const warnings: string[] = [];
  const settings = await getServerShiprocketSettings();

  if (!isShiprocketConfigured()) {
    return {
      success: false,
      stage: 'failed',
      mappedOrderStatus: 'Confirmed',
      shipmentStatus: 'Awaiting Shiprocket Credentials',
      warnings,
      error: 'SHIPROCKET_EMAIL or SHIPROCKET_PASSWORD is not configured in .env.local.',
    };
  }

  // 1. Duplicate shipment guard against Supabase
  let existingOrderRow: any = null;
  try {
    const query = params.orderId && /^[0-9a-f]{8}-/i.test(params.orderId)
      ? supabase
          .from('orders')
          .select('id, order_number, awb_number, tracking_id, shipment_id, courier_name, tracking_url, estimated_delivery_date, status, shipment_status')
          .eq('id', params.orderId)
          .maybeSingle()
      : supabase
          .from('orders')
          .select('id, order_number, awb_number, tracking_id, shipment_id, courier_name, tracking_url, estimated_delivery_date, status, shipment_status')
          .ilike('order_number', params.orderNumber)
          .maybeSingle();

    const { data } = await query;
    existingOrderRow = data;

    if (
      !params.forceRetry &&
      existingOrderRow &&
      (existingOrderRow.awb_number || existingOrderRow.tracking_id) &&
      existingOrderRow.status !== 'Cancelled'
    ) {
      const existingAwb = existingOrderRow.awb_number || existingOrderRow.tracking_id;
      return {
        success: true,
        stage: 'duplicate',
        shipmentId: existingOrderRow.shipment_id || undefined,
        awbCode: existingAwb,
        courierName: existingOrderRow.courier_name || 'Shiprocket',
        trackingUrl: existingOrderRow.tracking_url || buildShiprocketTrackingUrl(existingAwb),
        estimatedDeliveryDate: existingOrderRow.estimated_delivery_date || undefined,
        mappedOrderStatus: 'Ready to Ship',
        shipmentStatus: existingOrderRow.shipment_status || 'AWB Already Assigned',
        warnings: ['Shipment already fulfilled previously; duplicate creation prevented.'],
      };
    }
  } catch {
    // Continue gracefully if lookup fails
  }

  // 2. Create Shiprocket Order (or reuse existing shipment_id if retrying AWB/pickup)
  let shiprocketOrderId: string | number | undefined;
  let shipmentId: string | number | undefined =
    existingOrderRow?.shipment_id && existingOrderRow?.status !== 'Cancelled'
      ? existingOrderRow.shipment_id
      : undefined;

  if (!shipmentId) {
    try {
      const created = await createShiprocketOrder({
        orderNumber: params.orderNumber,
        orderDate: params.orderDate,
        customerName: params.customerName,
        customerEmail: params.customerEmail,
        customerPhone: params.customerPhone,
        deliveryAddress: params.deliveryAddress,
        address2: params.address2,
        city: params.city,
        state: params.state,
        pincode: params.pincode,
        paymentMethod: params.paymentMethod,
        items: params.items,
        subtotal: params.subtotal,
        discountAmount: params.discountAmount,
        shippingCost: params.shippingCost,
        totalAmount: params.totalAmount,
        promoCode: params.promoCode,
      });

      if (!created.success || !created.shipmentId) {
        return {
          success: false,
          stage: 'failed',
          mappedOrderStatus: 'Confirmed',
          shipmentStatus: 'Shiprocket Order Creation Failed',
          warnings,
          error: created.error || 'Failed to create Shiprocket order.',
        };
      }

      shiprocketOrderId = created.orderId;
      shipmentId = created.shipmentId;
    } catch (err: any) {
      return {
        success: false,
        stage: 'failed',
        mappedOrderStatus: 'Confirmed',
        shipmentStatus: 'Shiprocket Order Creation Failed',
        warnings,
        error: err?.message || 'Failed to create Shiprocket order.',
      };
    }
  }

  // 3. Auto-select best courier from serviceability
  const isCod = String(params.paymentMethod || '').toLowerCase() === 'cod';
  const totalUnits = Math.max(
    1,
    params.items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0)
  );
  let chosenCourierId: number | undefined = params.preferredCourierId;
  let estimatedDeliveryDate = '';
  let chosenCourierName = '';

  if (!chosenCourierId) {
    try {
      const { originPin } = await resolvePickupLocationName();
      const serviceability = await checkShiprocketServiceability({
        pickupPostcode: originPin,
        deliveryPostcode: params.pincode,
        weightKg: Math.max(0.1, settings.defaultWeightKg * totalUnits),
        cod: isCod,
        declaredValue: Math.max(1, Number(params.totalAmount || params.subtotal || 0)),
        orderId: shiprocketOrderId,
      });

      if (serviceability.serviceable) {
        const best = selectBestCourier(
          serviceability.couriers,
          settings.preferredCourierStrategy,
          isCod
        );
        if (best) {
          chosenCourierId = best.courierCompanyId;
          chosenCourierName = best.courierName;
          estimatedDeliveryDate = best.etd || (best.estimatedDeliveryDays ? `${best.estimatedDeliveryDays} days` : '');
        }
      } else {
        warnings.push(serviceability.remarks || 'No courier returned during serviceability check; attempting auto-assign.');
      }
    } catch (err: any) {
      warnings.push(`Serviceability check warning: ${err?.message || 'unknown error'}`);
    }
  }

  // 4. Auto-assign AWB
  let awbCode = '';
  let courierCompanyId: number | undefined = chosenCourierId;
  let courierName = chosenCourierName || 'Shiprocket';
  let pickupScheduledDate: string | undefined;
  let pickupTokenNumber: string | undefined;
  let stage: ShiprocketAutoFulfillResult['stage'] = 'order_created';
  let shipmentStatus = 'Order Created on Shiprocket';
  let mappedOrderStatus: ShiprocketMappedOrderStatus = 'Processing';

  try {
    const awbRes = await assignShiprocketAwb({
      shipmentId: shipmentId!,
      courierId: chosenCourierId,
    });

    if (awbRes.success && awbRes.awbCode) {
      awbCode = awbRes.awbCode;
      courierCompanyId = awbRes.courierCompanyId || courierCompanyId;
      courierName = awbRes.courierName || courierName;
      pickupScheduledDate = awbRes.pickupScheduledDate;
      stage = 'awb_assigned';
      shipmentStatus = `AWB Assigned (${courierName})`;
      mappedOrderStatus = 'Ready to Ship';
    } else {
      warnings.push(awbRes.error || 'AWB could not be assigned automatically (check wallet balance / KYC / pickup location).');
    }
  } catch (err: any) {
    warnings.push(`AWB assignment warning: ${err?.message || 'unknown error'}`);
  }

  // 5. Auto-schedule Pickup (only when AWB is assigned)
  if (awbCode && shipmentId) {
    try {
      const pickupRes = await scheduleShiprocketPickup({
        shipmentIds: [shipmentId],
      });
      if (pickupRes.success) {
        pickupScheduledDate = pickupRes.pickupScheduledDate || pickupScheduledDate;
        pickupTokenNumber = pickupRes.pickupTokenNumber;
        stage = 'completed';
        shipmentStatus = pickupScheduledDate
          ? `Pickup Scheduled (${pickupScheduledDate})`
          : `AWB Assigned & Pickup Queued (${courierName})`;
        mappedOrderStatus = 'Ready to Ship';
      } else {
        warnings.push(
          pickupRes.responseMessage ||
            pickupRes.error ||
            'Pickup could not be scheduled automatically right now.'
        );
      }
    } catch (err: any) {
      warnings.push(`Pickup scheduling warning: ${err?.message || 'unknown error'}`);
    }
  }

  const trackingUrl = awbCode ? buildShiprocketTrackingUrl(awbCode) : undefined;
  const dbOrderId = existingOrderRow?.id || (params.orderId && /^[0-9a-f]{8}-/i.test(params.orderId) ? params.orderId : null);

  // 6. Persist shipment details back into Supabase orders + tracking tables
  if (dbOrderId) {
    const nowIso = new Date().toISOString();
    const noteText = awbCode
      ? `Shiprocket auto-dispatched via ${courierName} • AWB: ${awbCode}${
          pickupScheduledDate ? ` • Pickup: ${pickupScheduledDate}` : ''
        }${estimatedDeliveryDate ? ` • ETD: ${estimatedDeliveryDate}` : ''}.`
      : `Shiprocket order created (Shipment ID: ${shipmentId}). ${warnings.join(' ')}`.trim();

    const updatePayload: Record<string, any> = {
      status: mappedOrderStatus,
      delivery_provider: 'Shiprocket',
      courier_name: courierName,
      shipment_id: String(shipmentId),
      shipment_status: shipmentStatus,
      tracking_notes: noteText,
      updated_at: nowIso,
    };
    if (awbCode) {
      updatePayload.awb_number = awbCode;
      updatePayload.tracking_id = awbCode;
      updatePayload.tracking_url = trackingUrl;
    }
    if (estimatedDeliveryDate) {
      updatePayload.estimated_delivery_date = estimatedDeliveryDate;
    }

    const { error: updErr } = await supabase
      .from('orders')
      .update(updatePayload)
      .eq('id', dbOrderId);

    if (updErr) {
      // Fallback for older schema
      await supabase
        .from('orders')
        .update({
          status: mappedOrderStatus,
          courier_name: courierName,
          tracking_notes: noteText,
          ...(awbCode ? { tracking_id: awbCode } : {}),
          updated_at: nowIso,
        })
        .eq('id', dbOrderId);
    }

    try {
      await supabase.from('shipment_tracking_history').insert([
        {
          order_id: dbOrderId,
          awb_number: awbCode || null,
          delivery_provider: courierName || 'Shiprocket',
          status: mappedOrderStatus,
          raw_status: shipmentStatus,
          status_location: 'Bawana Industrial Area, North West Delhi - 110039',
          instructions: noteText,
          event_time: nowIso,
          raw_payload: {
            shiprocketOrderId,
            shipmentId,
            awbCode,
            courierCompanyId,
            courierName,
            pickupScheduledDate,
            pickupTokenNumber,
            warnings,
          },
        },
      ]);
    } catch {
      // ignore if table not migrated
    }
  }

  return {
    success: true,
    stage,
    shiprocketOrderId,
    shipmentId,
    awbCode: awbCode || undefined,
    courierCompanyId,
    courierName,
    trackingUrl,
    estimatedDeliveryDate: estimatedDeliveryDate || undefined,
    pickupScheduledDate,
    pickupTokenNumber,
    mappedOrderStatus,
    shipmentStatus,
    warnings,
  };
}
