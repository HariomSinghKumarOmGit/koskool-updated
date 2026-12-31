export type ShiprocketCourierStrategy = 'recommended' | 'cheapest' | 'fastest';

export interface ShiprocketSettings {
  enabled: boolean;
  autoShipOnOrder: boolean;
  pickupLocation: string;
  originPin: string;
  preferredCourierStrategy: ShiprocketCourierStrategy;
  defaultWeightKg: number;
  defaultLengthCm: number;
  defaultBreadthCm: number;
  defaultHeightCm: number;
  hsnCode: string;
}

export const DEFAULT_SHIPROCKET_SETTINGS: ShiprocketSettings = {
  enabled: true,
  autoShipOnOrder: true,
  pickupLocation: 'work',
  originPin: '110039',
  preferredCourierStrategy: 'recommended',
  defaultWeightKg: 0.6,
  defaultLengthCm: 32,
  defaultBreadthCm: 25,
  defaultHeightCm: 12,
  hsnCode: '6402',
};

export interface ShiprocketPickupLocation {
  id: number;
  pickup_location: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  pin_code?: string;
  country?: string;
  is_primary_location?: number;
  phone_verified?: number;
}

export interface ShiprocketCourierOption {
  courierCompanyId: number;
  courierName: string;
  rate: number;
  codCharges: number;
  freightCharge: number;
  estimatedDeliveryDays: string;
  etd: string;
  rating: number;
  codAvailable: boolean;
  isRecommended: boolean;
  chargeWeight: number;
}

export interface ShiprocketServiceabilityResult {
  pickupPostcode: string;
  deliveryPostcode: string;
  serviceable: boolean;
  codAvailable: boolean;
  recommendedCourierId: number | null;
  recommendedCourierName: string;
  lowestRate: number | null;
  fastestEtd: string;
  couriers: ShiprocketCourierOption[];
  remarks?: string;
}

export interface ShiprocketOrderCreateResult {
  success: boolean;
  orderId?: number | string;
  shipmentId?: number | string;
  status?: string;
  statusCode?: number;
  onboardingCompletedNow?: number;
  awbCode?: string;
  courierCompanyId?: number;
  courierName?: string;
  error?: string;
  raw?: any;
}

export interface ShiprocketAwbResult {
  success: boolean;
  awbCode?: string;
  courierCompanyId?: number;
  courierName?: string;
  shipmentId?: number | string;
  pickupScheduledDate?: string;
  error?: string;
  raw?: any;
}

export interface ShiprocketPickupResult {
  success: boolean;
  pickupStatus?: number | string;
  pickupScheduledDate?: string;
  pickupTokenNumber?: string;
  responseMessage?: string;
  error?: string;
  raw?: any;
}

export type ShiprocketMappedOrderStatus =
  | 'Pending'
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

export interface ShiprocketTrackingActivity {
  date: string;
  status: string;
  activity: string;
  location: string;
  srStatus?: string | number;
  srStatusLabel?: string;
}

export interface ShiprocketTrackingResult {
  awb: string;
  orderId?: string | number;
  shipmentId?: string | number;
  courierName: string;
  currentStatus: string;
  currentStatusId?: number;
  mappedOrderStatus: ShiprocketMappedOrderStatus;
  etd: string;
  deliveredDate?: string;
  origin?: string;
  destination?: string;
  trackingUrl: string;
  activities: ShiprocketTrackingActivity[];
  raw?: any;
}

export interface ShiprocketAutoFulfillResult {
  success: boolean;
  stage: 'duplicate' | 'order_created' | 'awb_assigned' | 'pickup_scheduled' | 'completed' | 'failed';
  shiprocketOrderId?: string | number;
  shipmentId?: string | number;
  awbCode?: string;
  courierCompanyId?: number;
  courierName?: string;
  trackingUrl?: string;
  estimatedDeliveryDate?: string;
  pickupScheduledDate?: string;
  pickupTokenNumber?: string;
  mappedOrderStatus: ShiprocketMappedOrderStatus;
  shipmentStatus: string;
  warnings: string[];
  error?: string;
}
