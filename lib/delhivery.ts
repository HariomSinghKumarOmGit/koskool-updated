import { supabase } from '@/lib/supabase';
import {
  DEFAULT_DELHIVERY_SETTINGS,
  DELHIVERY_INTEGRATION_SUSPENDED,
  DELHIVERY_SUSPENDED_MESSAGE,
  DelhiveryManifestResult,
  DelhiveryRateResult,
  DelhiveryServiceabilityResult,
  DelhiverySettings,
  DelhiveryShippingMode,
  DelhiveryTrackingResult,
} from '@/lib/delhiveryTypes';

const PROD_BASE = 'https://track.delhivery.com';
const STAGING_BASE = 'https://staging-express.delhivery.com';

export function isDelhiverySuspended(): boolean {
  return DELHIVERY_INTEGRATION_SUSPENDED;
}

export function assertDelhiveryActive(): void {
  if (DELHIVERY_INTEGRATION_SUSPENDED) {
    throw new Error(DELHIVERY_SUSPENDED_MESSAGE);
  }
}

export function getDelhiveryToken(): string {
  const token = (process.env.DELHIVERY_API_TOKEN || '').trim();
  if (!token) {
    throw new Error(
      'DELHIVERY_API_TOKEN is not configured on the server. Add it to .env.local and restart the server.'
    );
  }
  return token;
}

export function getMaskedDelhiveryToken(): string | null {
  const token = (process.env.DELHIVERY_API_TOKEN || '').trim();
  if (!token) return null;
  if (token.length <= 8) return '••••••••';
  return `${token.slice(0, 4)}••••••••${token.slice(-5)}`;
}

export function getDelhiveryBaseUrl(env?: DelhiverySettings['environment']): string {
  const effectiveEnv =
    env ||
    (process.env.DELHIVERY_ENV === 'staging' ? 'staging' : 'production');
  return effectiveEnv === 'staging' ? STAGING_BASE : PROD_BASE;
}

export async function getServerDelhiverySettings(): Promise<DelhiverySettings> {
  const envDefaults: DelhiverySettings = {
    ...DEFAULT_DELHIVERY_SETTINGS,
    environment:
      process.env.DELHIVERY_ENV === 'staging' ? 'staging' : DEFAULT_DELHIVERY_SETTINGS.environment,
    pickupLocation:
      (process.env.DELHIVERY_PICKUP_LOCATION || '').trim() ||
      DEFAULT_DELHIVERY_SETTINGS.pickupLocation,
    originPin:
      (process.env.DELHIVERY_ORIGIN_PIN || '').trim() ||
      DEFAULT_DELHIVERY_SETTINGS.originPin,
  };

  if (DELHIVERY_INTEGRATION_SUSPENDED) {
    return {
      ...envDefaults,
      enabled: false,
      autoManifestOnOrder: false,
    };
  }

  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'delhivery_settings')
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const val = data.value as Partial<DelhiverySettings>;
      return {
        enabled: val.enabled !== false,
        environment: val.environment === 'staging' ? 'staging' : 'production',
        pickupLocation: (val.pickupLocation || envDefaults.pickupLocation).trim(),
        originPin: (val.originPin || envDefaults.originPin).trim(),
        originCity: (val.originCity || envDefaults.originCity).trim(),
        originState: (val.originState || envDefaults.originState).trim(),
        originAddress: (val.originAddress || envDefaults.originAddress).trim(),
        originPhone: (val.originPhone || envDefaults.originPhone).trim(),
        sellerName: (val.sellerName || envDefaults.sellerName).trim(),
        shippingMode: val.shippingMode === 'S' ? 'S' : 'E',
        defaultWeightGrams:
          val.defaultWeightGrams && Number(val.defaultWeightGrams) > 0
            ? Math.round(Number(val.defaultWeightGrams))
            : envDefaults.defaultWeightGrams,
        autoManifestOnOrder: Boolean(val.autoManifestOnOrder),
      };
    }
  } catch (err) {
    console.warn('getServerDelhiverySettings fallback:', err);
  }

  return envDefaults;
}

async function delhiveryFetch<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT';
    headers?: Record<string, string>;
    body?: string;
    environment?: DelhiverySettings['environment'];
  } = {}
): Promise<T> {
  assertDelhiveryActive();
  const token = getDelhiveryToken();
  const baseUrl = getDelhiveryBaseUrl(options.environment);
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Token ${token}`,
      Accept: 'application/json',
      ...(options.headers || {}),
    },
    body: options.body,
    cache: 'no-store',
  });

  const text = await response.text();
  let parsed: any = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { rawText: text };
  }

  if (!response.ok) {
    const errMsg =
      parsed?.rmk ||
      parsed?.message ||
      parsed?.error ||
      parsed?.detail ||
      `Delhivery API returned HTTP ${response.status}`;
    throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
  }

  return parsed as T;
}

export async function checkDelhiveryServiceability(
  pincode: string,
  environment?: DelhiverySettings['environment']
): Promise<DelhiveryServiceabilityResult> {
  const cleanPin = String(pincode || '').replace(/\D/g, '').slice(0, 6);
  if (!/^\d{6}$/.test(cleanPin)) {
    throw new Error('Please provide a valid 6-digit Indian PIN code.');
  }

  const data = await delhiveryFetch<any>(
    `/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(cleanPin)}`,
    { environment }
  );

  const codes = Array.isArray(data?.delivery_codes) ? data.delivery_codes : [];
  if (codes.length === 0 || !codes[0]?.postal_code) {
    return {
      pincode: cleanPin,
      serviceable: false,
      prepaid: false,
      cod: false,
      pickup: false,
      cash: false,
      isOda: false,
      district: '',
      stateCode: '',
      sortCode: '',
      centerName: '',
      remarks: 'PIN code is not currently serviceable in Delhivery network.',
    };
  }

  const pc = codes[0].postal_code;
  const prepaid = String(pc.pre_paid || '').toUpperCase() === 'Y';
  const cod = String(pc.cod || '').toUpperCase() === 'Y';
  const pickup = String(pc.pickup || '').toUpperCase() === 'Y';
  const cash = String(pc.cash || '').toUpperCase() === 'Y';
  const isOda = String(pc.is_oda || '').toUpperCase() === 'Y';
  const centers = Array.isArray(pc.center) ? pc.center : [];
  const centerName = centers[0]?.cn || pc.inc || '';

  return {
    pincode: cleanPin,
    serviceable: prepaid || cod,
    prepaid,
    cod,
    pickup,
    cash,
    isOda,
    district: pc.district || '',
    stateCode: pc.state_code || '',
    sortCode: pc.sort_code || '',
    centerName,
    remarks: pc.remarks || '',
  };
}

export async function calculateDelhiveryRate(params: {
  originPin?: string;
  destinationPin: string;
  weightGrams?: number;
  paymentMode?: 'Pre-paid' | 'COD';
  codAmount?: number;
  shippingMode?: DelhiveryShippingMode;
  environment?: DelhiverySettings['environment'];
}): Promise<DelhiveryRateResult> {
  const settings = await getServerDelhiverySettings();
  const oPin = (params.originPin || settings.originPin || '110039').replace(/\D/g, '').slice(0, 6);
  const dPin = String(params.destinationPin || '').replace(/\D/g, '').slice(0, 6);
  if (!/^\d{6}$/.test(dPin)) {
    throw new Error('Valid 6-digit destination PIN code is required.');
  }

  const cgm = Math.max(50, Math.round(Number(params.weightGrams) || settings.defaultWeightGrams || 500));
  const md = params.shippingMode || settings.shippingMode || 'E';
  const pt = params.paymentMode === 'COD' ? 'COD' : 'Pre-paid';

  const qs = new URLSearchParams({
    md,
    ss: 'Delivered',
    cgm: String(cgm),
    o_pin: oPin,
    d_pin: dPin,
    pt,
  });

  if (pt === 'COD' && params.codAmount && Number(params.codAmount) > 0) {
    qs.set('cod', String(Math.round(Number(params.codAmount))));
  }

  const data = await delhiveryFetch<any>(
    `/api/kinko/v1/invoice/charges/.json?${qs.toString()}`,
    { environment: params.environment || settings.environment }
  );

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') {
    throw new Error('Delhivery did not return freight charge details for this route.');
  }

  return {
    zone: row.zone || '',
    status: row.status || 'Delivered',
    chargedWeightGrams: Number(row.charged_weight || cgm),
    grossAmount: Number(row.gross_amount || 0),
    totalAmount: Number(row.total_amount || 0),
    dlCharge: Number(row.charge_DL || 0),
    codCharge: Number(row.charge_COD || 0),
    fscCharge: Number(row.charge_FSC || 0),
    peakCharge: Number(row.charge_PEAK || 0),
    taxData: row.tax_data || {},
  };
}

export async function fetchDelhiveryWaybill(
  count = 1,
  environment?: DelhiverySettings['environment']
): Promise<string[]> {
  const safeCount = Math.min(50, Math.max(1, Math.round(count)));
  const data = await delhiveryFetch<string | string[]>(
    `/waybill/api/fetch/json/?count=${safeCount}`,
    { environment }
  );
  if (Array.isArray(data)) return data.map(String);
  if (typeof data === 'string') {
    return data
      .split(',')
      .map((s) => s.replace(/["\s]/g, ''))
      .filter(Boolean);
  }
  return [];
}

export interface CreateShipmentOrderInput {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  paymentMethod: string;
  totalAmount: number;
  itemsSummary: string;
  quantity: number;
  weightGrams?: number;
  pickupLocation?: string;
  shippingMode?: DelhiveryShippingMode;
  waybill?: string;
}

function sanitizePhone10(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export async function createDelhiveryShipment(
  input: CreateShipmentOrderInput
): Promise<DelhiveryManifestResult> {
  const settings = await getServerDelhiverySettings();
  const pickupName = (input.pickupLocation || settings.pickupLocation || '').trim();
  if (!pickupName) {
    throw new Error(
      'Delhivery Pickup Location (Warehouse Name) is not configured. Please set it in Admin > Settings.'
    );
  }

  const cleanPin = String(input.pincode || '').replace(/\D/g, '').slice(0, 6);
  if (!/^\d{6}$/.test(cleanPin)) {
    throw new Error(`Invalid destination PIN code "${input.pincode}". Delhivery requires 6 digits.`);
  }

  const isCod = String(input.paymentMethod || '').toLowerCase() === 'cod';
  const paymentMode = isCod ? 'COD' : 'Pre-paid';
  const codAmount = isCod ? Math.max(0, Number(input.totalAmount || 0)) : 0;
  const totalAmount = Math.max(0, Number(input.totalAmount || 0));
  const weightGrams = Math.max(
    100,
    Math.round(Number(input.weightGrams) || settings.defaultWeightGrams || 600)
  );

  const shipmentObj: Record<string, any> = {
    name: input.customerName || 'Customer',
    add: input.deliveryAddress || 'Address',
    pin: cleanPin,
    city: input.city || 'Delhi',
    state: input.state || 'Delhi',
    country: input.country || 'India',
    phone: sanitizePhone10(input.customerPhone),
    order: input.orderNumber,
    payment_mode: paymentMode,
    return_pin: settings.originPin,
    return_city: settings.originCity,
    return_phone: sanitizePhone10(settings.originPhone),
    return_add: settings.originAddress,
    return_state: settings.originState,
    return_country: 'India',
    products_desc: (input.itemsSummary || 'KOSKOOL School Footwear & Supplies').slice(0, 200),
    hsn_code: '6402',
    cod_amount: codAmount,
    order_date: new Date().toISOString().slice(0, 19).replace('T', ' '),
    total_amount: totalAmount,
    seller_add: settings.originAddress,
    seller_name: settings.sellerName,
    seller_inv: input.orderNumber,
    quantity: String(Math.max(1, Number(input.quantity) || 1)),
    waybill: input.waybill || '',
    shipment_width: '25',
    shipment_height: '12',
    shipment_length: '32',
    weight: String(weightGrams),
    seller_gst_tin: '',
    shipping_mode: input.shippingMode === 'S' ? 'Surface' : 'Express',
    address_type: 'home',
  };

  const payload = {
    shipments: [shipmentObj],
    pickup_location: {
      name: pickupName,
    },
  };

  const formBody = new URLSearchParams({
    format: 'json',
    data: JSON.stringify(payload),
  }).toString();

  const data = await delhiveryFetch<any>('/api/cmu/create.json', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody,
    environment: settings.environment,
  });

  const pkg = Array.isArray(data?.packages) ? data.packages[0] : undefined;
  const pkgSuccess =
    Boolean(data?.success) &&
    (!pkg || String(pkg?.status || '').toLowerCase() === 'success');

  const remarksArr: string[] = Array.isArray(pkg?.remarks)
    ? pkg.remarks.map(String)
    : pkg?.remarks
    ? [String(pkg.remarks)]
    : [];

  if (!pkgSuccess) {
    const errText =
      remarksArr.join('; ') ||
      data?.rmk ||
      (typeof data?.error === 'string' ? data.error : '') ||
      'Delhivery rejected shipment manifestation.';
    return {
      success: false,
      waybill: pkg?.waybill || undefined,
      refnum: pkg?.refnum || input.orderNumber,
      uploadWbn: data?.upload_wbn || undefined,
      status: pkg?.status || 'Fail',
      remarks: remarksArr,
      error: errText,
      raw: data,
    };
  }

  return {
    success: true,
    waybill: pkg?.waybill || input.waybill,
    refnum: pkg?.refnum || input.orderNumber,
    uploadWbn: data?.upload_wbn || undefined,
    status: pkg?.status || 'Success',
    remarks: remarksArr,
    raw: data,
  };
}

export function mapDelhiveryStatusToOrderStatus(
  delhiveryStatus: string,
  statusType?: string
): DelhiveryTrackingResult['mappedOrderStatus'] {
  const s = String(delhiveryStatus || '').toLowerCase();
  const t = String(statusType || '').toLowerCase();

  if (s.includes('cancel') || t === 'cn') {
    return 'Cancelled';
  }
  if (t === 'rt' || s.includes('rto')) {
    if (s.includes('deliver') || s.includes('return')) return 'Returned';
    return 'RTO Initiated';
  }
  if (s.includes('returned')) {
    return 'Returned';
  }
  if (s.includes('undeliver') || s.includes('not delivered') || s.includes('failed')) {
    return 'Failed Delivery';
  }
  if ((s.includes('deliver') || t === 'dl') && !s.includes('out for')) {
    return 'Delivered';
  }
  if (s.includes('out for delivery') || s.includes('dispatched')) {
    return 'Out for Delivery';
  }
  if (s.includes('in transit') || s.includes('reached') || s.includes('left') || s.includes('pending')) {
    return 'In Transit';
  }
  if (s.includes('picked up') || s.includes('pickup done')) {
    return 'Picked Up';
  }
  if (s.includes('not picked') || s.includes('manifest')) {
    return 'Ready to Ship';
  }
  if (t === 'ud') return 'In Transit';
  return 'Shipped';
}

export async function trackDelhiveryShipment(params: {
  waybill?: string;
  orderNumber?: string;
  environment?: DelhiverySettings['environment'];
}): Promise<DelhiveryTrackingResult | null> {
  const settings = await getServerDelhiverySettings();
  const qs = new URLSearchParams();
  if (params.waybill) {
    qs.set('waybill', params.waybill.trim());
    qs.set('ref_ids', params.orderNumber ? params.orderNumber.trim() : '');
  } else if (params.orderNumber) {
    qs.set('waybill', '');
    qs.set('ref_ids', params.orderNumber.trim());
  } else {
    throw new Error('Waybill or Order Number is required for tracking.');
  }

  const data = await delhiveryFetch<any>(`/api/v1/packages/json/?${qs.toString()}`, {
    headers: {
      'Content-Type': 'application/json',
    },
    environment: params.environment || settings.environment,
  });

  const shipment = data?.ShipmentData?.[0]?.Shipment;
  if (!shipment) {
    return null;
  }

  const statusObj = shipment.Status || {};
  const scansRaw = Array.isArray(shipment.Scans) ? shipment.Scans : [];
  const scans = scansRaw
    .map((entry: any) => entry?.ScanDetail || entry)
    .filter(Boolean)
    .map((d: any) => ({
      status: d.Scan || '',
      scanType: d.ScanType || '',
      scanDateTime: d.ScanDateTime || '',
      location: d.ScannedLocation || '',
      instructions: d.Instructions || '',
    }));

  const currentStatus = statusObj.Status || 'Manifested';
  const statusType = statusObj.StatusType || '';

  return {
    waybill: shipment.AWB || params.waybill || '',
    referenceNo: shipment.ReferenceNo || params.orderNumber || '',
    currentStatus,
    statusType,
    statusDateTime: statusObj.StatusDateTime || '',
    statusLocation: statusObj.StatusLocation || '',
    instructions: statusObj.Instructions || '',
    origin: shipment.Origin || '',
    destination: shipment.Destination || '',
    expectedDeliveryDate: shipment.ExpectedDeliveryDate || '',
    mappedOrderStatus: mapDelhiveryStatusToOrderStatus(currentStatus, statusType),
    scans,
  };
}

export async function editDelhiveryShipment(params: {
  waybill: string;
  pt?: 'COD' | 'Pre-paid';
  cod?: number;
  gm?: number;
  shipment_height?: number;
  shipment_width?: number;
  shipment_length?: number;
  name?: string;
  add?: string;
  phone?: string;
}): Promise<{ success: boolean; raw: any }> {
  const settings = await getServerDelhiverySettings();
  if (!params.waybill?.trim()) {
    throw new Error('Waybill number is required to edit shipment.');
  }

  const payload: Record<string, any> = {
    waybill: params.waybill.trim(),
  };
  if (params.pt) payload.pt = params.pt;
  if (params.cod !== undefined && Number.isFinite(Number(params.cod))) {
    payload.cod = Number(params.cod);
  }
  if (params.gm !== undefined && Number.isFinite(Number(params.gm))) {
    payload.gm = Number(params.gm);
  }
  if (params.shipment_height !== undefined && Number.isFinite(Number(params.shipment_height))) {
    payload.shipment_height = Number(params.shipment_height);
  }
  if (params.shipment_width !== undefined && Number.isFinite(Number(params.shipment_width))) {
    payload.shipment_width = Number(params.shipment_width);
  }
  if (params.shipment_length !== undefined && Number.isFinite(Number(params.shipment_length))) {
    payload.shipment_length = Number(params.shipment_length);
  }
  if (params.name?.trim()) payload.name = params.name.trim();
  if (params.add?.trim()) payload.add = params.add.trim();
  if (params.phone?.trim()) payload.phone = sanitizePhone10(params.phone);

  const data = await delhiveryFetch<any>('/api/p/edit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    environment: settings.environment,
  });

  return {
    success: Boolean(data?.status ?? true),
    raw: data,
  };
}

export async function cancelDelhiveryShipment(waybill: string): Promise<{ success: boolean; raw: any }> {
  const settings = await getServerDelhiverySettings();
  if (!waybill.trim()) {
    throw new Error('Waybill number is required to cancel shipment.');
  }

  const data = await delhiveryFetch<any>('/api/p/edit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      waybill: waybill.trim(),
      cancellation: 'true',
    }),
    environment: settings.environment,
  });

  return {
    success: Boolean(data?.status ?? true),
    raw: data,
  };
}

export async function createDelhiveryPickupRequest(params: {
  pickupDate: string; // YYYY-MM-DD
  pickupTime: string; // HH:mm:ss
  pickupLocation?: string;
  expectedPackageCount?: number;
}): Promise<{ pickupId?: string | number; raw: any }> {
  const settings = await getServerDelhiverySettings();
  const pickupLocation = (params.pickupLocation || settings.pickupLocation || '').trim();
  if (!pickupLocation) {
    throw new Error('Pickup location name is required.');
  }

  const data = await delhiveryFetch<any>('/fm/request/new/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pickup_date: params.pickupDate,
      pickup_time: params.pickupTime,
      pickup_location: pickupLocation,
      expected_package_count: Math.max(1, Math.round(Number(params.expectedPackageCount) || 1)),
    }),
    environment: settings.environment,
  });

  return {
    pickupId: data?.pickup_id || data?.id,
    raw: data,
  };
}

export async function fetchDelhiveryPackingSlip(waybill: string): Promise<any> {
  const settings = await getServerDelhiverySettings();
  if (!waybill.trim()) {
    throw new Error('Waybill number is required for packing slip.');
  }

  const data = await delhiveryFetch<any>(
    `/api/p/packing_slip?wbns=${encodeURIComponent(waybill.trim())}&pdf=true`,
    { environment: settings.environment }
  );

  if (Array.isArray(data?.packages) && data.packages.length > 0) {
    return data.packages[0];
  }
  return data;
}

export async function registerDelhiveryWarehouse(params: {
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  email?: string;
  contactPerson?: string;
  registeredName?: string;
  returnAddress?: string;
  environment?: DelhiverySettings['environment'];
}): Promise<any> {
  const settings = await getServerDelhiverySettings();
  return delhiveryFetch<any>('/api/backend/clientwarehouse/create/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: params.name.trim(),
      phone: sanitizePhone10(params.phone),
      address: params.address.trim(),
      city: params.city.trim(),
      state: params.state.trim(),
      pin: String(params.pin).replace(/\D/g, '').slice(0, 6),
      country: 'India',
      email: params.email || 'orders@koskool.com',
      contact_person: params.contactPerson || 'Vipul Singla',
      registered_name: params.registeredName || 'KOSKOOL Footwear',
      return_address: (params.returnAddress || params.address).trim(),
      return_pin: String(params.pin).replace(/\D/g, '').slice(0, 6),
      return_city: params.city.trim(),
      return_state: params.state.trim(),
      return_country: 'India',
    }),
    environment: params.environment || settings.environment,
  });
}
