export type DelhiveryEnvironment = 'production' | 'staging';
export type DelhiveryShippingMode = 'E' | 'S'; // E = Express, S = Surface

/**
 * Delhivery API integration is temporarily suspended until the next update.
 * Manual delivery & tracking mode is active across Checkout, Admin, and Account.
 */
export const DELHIVERY_INTEGRATION_SUSPENDED = true;
export const DELHIVERY_SUSPENDED_MESSAGE =
  'Delhivery delivery API integration is suspended for the next update. Manual delivery mode is active.';

export interface DelhiverySettings {
  enabled: boolean;
  environment: DelhiveryEnvironment;
  pickupLocation: string;
  originPin: string;
  originCity: string;
  originState: string;
  originAddress: string;
  originPhone: string;
  sellerName: string;
  shippingMode: DelhiveryShippingMode;
  defaultWeightGrams: number;
  autoManifestOnOrder: boolean;
}

export const DEFAULT_DELHIVERY_SETTINGS: DelhiverySettings = {
  enabled: false,
  environment: 'production',
  pickupLocation: 'KOSKOOL BAWANA',
  originPin: '110039',
  originCity: 'Delhi',
  originState: 'Delhi',
  originAddress: 'Sector 2, Bawana Industrial Area, Delhi',
  originPhone: '8130458265',
  sellerName: 'KOSKOOL Footwear',
  shippingMode: 'E',
  defaultWeightGrams: 600,
  autoManifestOnOrder: false,
};

export interface DelhiveryServiceabilityResult {
  pincode: string;
  serviceable: boolean;
  prepaid: boolean;
  cod: boolean;
  pickup: boolean;
  cash: boolean;
  isOda: boolean;
  district: string;
  stateCode: string;
  sortCode: string;
  centerName: string;
  remarks: string;
}

export interface DelhiveryRateResult {
  zone: string;
  status: string;
  chargedWeightGrams: number;
  grossAmount: number;
  totalAmount: number;
  dlCharge: number;
  codCharge: number;
  fscCharge: number;
  peakCharge: number;
  taxData: Record<string, number>;
}

export interface DelhiveryTrackingScan {
  status: string;
  scanType: string;
  scanDateTime: string;
  location: string;
  instructions: string;
}

export type MappedShipmentOrderStatus =
  | 'Order Placed'
  | 'Confirmed'
  | 'Processing'
  | 'Ready to Ship'
  | 'Shipped'
  | 'Picked Up'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Failed Delivery'
  | 'RTO Initiated'
  | 'Returned'
  | 'Cancelled';

export interface DelhiveryTrackingResult {
  waybill: string;
  referenceNo: string;
  currentStatus: string;
  statusType: string;
  statusDateTime: string;
  statusLocation: string;
  instructions: string;
  origin: string;
  destination: string;
  expectedDeliveryDate: string;
  mappedOrderStatus: MappedShipmentOrderStatus;
  scans: DelhiveryTrackingScan[];
}

export interface DelhiveryManifestResult {
  success: boolean;
  waybill?: string;
  refnum?: string;
  uploadWbn?: string;
  status?: string;
  remarks?: string[];
  error?: string;
  raw?: any;
}
