import { supabase } from '@/lib/supabase';
import {
  PRODUCTS,
  Product,
  ColorVariant,
  ProductSpecItem,
  ProductFaqItem,
  getProductsByCollection,
} from '@/data/products';
import { ProductReview, DEFAULT_PRODUCT_REVIEWS, generateSeedReviewsForProduct } from '@/data/defaultReviews';
import { SavedColor, DEFAULT_SAVED_COLORS, registerCustomColors } from '@/data/colors';
import {
  ShippingSettings,
  DEFAULT_SHIPPING_SETTINGS,
  normalizeProductShippingCharge,
} from '@/lib/shipping';

export type { ProductReview, ShippingSettings };
export { DEFAULT_SHIPPING_SETTINGS };

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image_url?: string;
  display_order: number;
  is_active: boolean;
  show_on_homepage?: boolean;
  product_count?: number;
  starting_price?: string;
  badge?: string;
}

export interface PromotionalBanner {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  image_url: string;
  primary_cta_text: string;
  primary_cta_link: string;
  secondary_cta_text?: string;
  secondary_cta_link?: string;
  display_order: number;
  is_active: boolean;
  created_at?: string;
}

export interface PromoCode {
  id: string;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number; // e.g. 10%, 20%, 50% or ₹10, ₹20, ₹100 (0 for free_shipping)
  min_order_amount: number;
  max_discount_amount?: number;
  free_shipping?: boolean;
  shipping_scope?: 'all' | 'specific_products';
  applicable_product_ids?: string[];
  usage_limit?: number;
  usage_count: number;
  is_active: boolean;
  valid_until?: string;
}

export interface CustomerAddress {
  id: string;
  user_id: string;
  address_type: 'shipping' | 'billing' | 'both';
  name: string;
  phone: string;
  house_flat?: string;
  street_area: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  formatted_address?: string;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Order Confirmed'
  | 'Confirmed'
  | 'Processing'
  | 'Ready to Ship'
  | 'Packed'
  | 'Shipped'
  | 'Picked Up'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Failed Delivery'
  | 'RTO Initiated'
  | 'Returned'
  | 'Cancelled'
  | 'Pending';

export interface ShipmentTrackingHistoryItem {
  id: string;
  order_id: string;
  awb_number?: string;
  delivery_provider?: string;
  status: string;
  raw_status?: string;
  status_location?: string;
  instructions?: string;
  event_time: string;
  created_at?: string;
}

export interface OrderTrackingUpdate {
  id: string;
  order_id: string;
  status: OrderStatus;
  courier_name?: string;
  tracking_id?: string;
  notes?: string;
  update_time: string;
  created_at?: string;
}

export interface OrderItem {
  id: string;
  slug?: string;
  name: string;
  price: number;
  image?: string;
  selectedSize: string;
  selectedColour?: string;
  quantity: number;
}

export interface Order {
  id: string;
  order_number: string;
  user_id?: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  shipping_address?: CustomerAddress | any;
  billing_address?: CustomerAddress | any;
  city: string;
  state: string;
  pincode: string;
  latitude?: number | null;
  longitude?: number | null;
  items: OrderItem[];
  subtotal: number;
  discount_amount: number;
  promo_code?: string;
  shipping_cost: number;
  total_amount: number;
  payment_method: string;
  payment_status: 'Pending' | 'Paid' | 'Failed';
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  status: OrderStatus;
  tracking_id?: string;
  courier_name?: string;
  tracking_notes?: string;
  delivery_provider?: string;
  shipment_id?: string;
  awb_number?: string;
  shipment_status?: string;
  tracking_url?: string;
  estimated_delivery_date?: string;
  shipped_at?: string;
  delivered_at?: string;
  tracking_history?: OrderTrackingUpdate[];
  shipment_history?: ShipmentTrackingHistoryItem[];
  _localOnly?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface CustomerInquiry {
  id: string;
  customer_name: string;
  email: string;
  phone?: string;
  inquiry_type: string;
  subject?: string;
  message: string;
  quotation_details?: any;
  is_read: boolean;
  status: 'Pending' | 'In Progress' | 'Resolved';
  created_at: string;
}

// In-memory / localStorage cache for immediate UI responsiveness & minimal Supabase API calls
const LOCAL_STORAGE_PRODUCTS_KEY = 'koskool_products_cache';
const LOCAL_STORAGE_CATEGORIES_KEY = 'koskool_categories_cache';
const LOCAL_STORAGE_BANNERS_KEY = 'koskool_banners_cache';
const LOCAL_STORAGE_PROMOS_KEY = 'koskool_promos_cache';
const LOCAL_STORAGE_ORDERS_KEY = 'koskool_orders_cache';
const LOCAL_STORAGE_INQUIRIES_KEY = 'koskool_inquiries_cache';
const LOCAL_STORAGE_HOMEPAGE_SECTIONS_KEY = 'koskool_homepage_sections_cache_v3';
const LOCAL_STORAGE_FOOTWEAR_CATEGORIES_KEY = 'koskool_footwear_categories_cache';
const LOCAL_STORAGE_HERO_SLIDES_KEY = 'koskool_hero_slides_cache';
const LOCAL_STORAGE_SCHOOL_LEVELS_KEY = 'koskool_school_levels_cache';
const LOCAL_STORAGE_FEATURED_PRODUCT_KEY = 'koskool_featured_product_cache';
const LOCAL_STORAGE_PRODUCT_EXTENDED_FIELDS_KEY = 'koskool_product_extended_fields_v1';
const LOCAL_STORAGE_PRODUCTS_SYNC_TS_KEY = 'koskool_products_sync_ts';

export function broadcastDataChange(topic?: string) {
  if (typeof window !== 'undefined') {
    if (topic === 'products') {
      try {
        localStorage.setItem(LOCAL_STORAGE_PRODUCTS_SYNC_TS_KEY, String(Date.now()));
      } catch {
        // ignore
      }
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const ch = new BroadcastChannel('koskool_products_channel');
          ch.postMessage({ topic: 'products', timestamp: Date.now() });
          ch.close();
        } catch {
          // ignore
        }
      }
    }
    window.dispatchEvent(new CustomEvent('koskool_data_updated', { detail: { topic } }));
    window.dispatchEvent(new CustomEvent('koskool_homepage_config_updated'));
    window.dispatchEvent(new CustomEvent('koskool_categories_updated'));
    window.dispatchEvent(new CustomEvent('koskool_products_updated'));
    window.dispatchEvent(new CustomEvent('koskool_banner_showcase_updated'));
    if (topic === 'orders' && typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('koskool_orders_channel');
        ch.postMessage({ topic: 'orders', timestamp: Date.now() });
        ch.close();
      } catch {
        // ignore
      }
    }
  }
}

// In-memory response caches with 3-minute TTL to drastically reduce Supabase read egress
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}
const CACHE_TTL_MS = 3 * 60 * 1000;
const OVERRIDES_TTL_MS = 30 * 1000;
const singleProductCache = new Map<string, CacheEntry<Product>>();
const previewListCache = new Map<string, CacheEntry<Product[]>>();
let shippingOverridesSyncedAt = 0;
let extendedFieldsSyncedAt = 0;

export function invalidateProductCaches() {
  singleProductCache.clear();
  previewListCache.clear();
  catalogCache = null;
  bannerProductsCache = null;
  shippingOverridesSyncedAt = 0;
  extendedFieldsSyncedAt = 0;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (
      e.key === LOCAL_STORAGE_PRODUCTS_SYNC_TS_KEY ||
      e.key === LOCAL_STORAGE_PRODUCTS_KEY ||
      e.key === LOCAL_STORAGE_PRODUCT_EXTENDED_FIELDS_KEY ||
      e.key === 'koskool_product_shipping_overrides_v1'
    ) {
      invalidateProductCaches();
      window.dispatchEvent(new CustomEvent('koskool_products_updated'));
    }
  });
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel('koskool_products_channel');
      ch.onmessage = () => {
        invalidateProductCaches();
        window.dispatchEvent(new CustomEvent('koskool_products_updated'));
      };
    } catch {
      // ignore
    }
  }
}

// Helper to get or set local cache
function getCache<T>(key: string, defaultVal: T): T {
  if (typeof window === 'undefined') return defaultVal;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setCache(key: string, val: any) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

// Default Categories
const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-1', slug: 'school-shoes', name: 'School Shoes', description: 'Mandatory assembly & uniform compliant formal shoes', image_url: '/images/products/school-shoes-black-dlx.jpg', display_order: 1, is_active: true, show_on_homepage: true, starting_price: '₹499', badge: 'Morning Assembly' },
  { id: 'cat-2', slug: 'sports-shoes', name: 'PT & Sports Shoes', description: 'Non-marking white sneakers for PT drill & playground', image_url: '/images/products/school-shoes-black-dlx.jpg', display_order: 2, is_active: true, show_on_homepage: true, starting_price: '₹549', badge: 'PT & Drill' },
  { id: 'cat-3', slug: 'fabric-shoes', name: 'Fabric & Canvas Shoes', description: 'Breathable canvas shoes for daily routine', image_url: '/images/products/school-shoes-black-dlx.jpg', display_order: 3, is_active: true, show_on_homepage: true, starting_price: '₹399', badge: 'Summer Light' },
];

// Helper to test if string is a valid UUID
function isUUID(str?: string): boolean {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

// Default Promo Codes
const DEFAULT_PROMO_CODES: PromoCode[] = [
  {
    id: 'pr-welcome10',
    code: 'WELCOME10',
    description: '10% OFF on all school footwear (Min. order ₹499)',
    discount_type: 'percentage',
    discount_value: 10,
    min_order_amount: 499,
    max_discount_amount: 300,
    usage_count: 142,
    is_active: true,
  },
  {
    id: 'pr-school150',
    code: 'BACKTOSCHOOL',
    description: 'Flat ₹150 OFF on full school essentials (Min. order ₹899)',
    discount_type: 'fixed',
    discount_value: 150,
    min_order_amount: 899,
    max_discount_amount: undefined,
    usage_count: 89,
    is_active: true,
  },
  {
    id: 'pr-season20',
    code: 'KOSKOOL20',
    description: '20% Mega Season Discount on complete uniform kits (Min. order ₹1,199)',
    discount_type: 'percentage',
    discount_value: 20,
    min_order_amount: 1199,
    max_discount_amount: 450,
    usage_count: 65,
    is_active: true,
  },
  {
    id: 'pr-firststep',
    code: 'FIRSTSTEP',
    description: '₹100 Instant Discount for First-Time School Shoe Buyers',
    discount_type: 'fixed',
    discount_value: 100,
    min_order_amount: 599,
    max_discount_amount: undefined,
    usage_count: 118,
    is_active: true,
  },
  {
    id: 'pr-save50',
    code: 'SCHOOL50',
    description: 'Flat ₹50 OFF on any school shoes order',
    discount_type: 'fixed',
    discount_value: 50,
    min_order_amount: 399,
    max_discount_amount: undefined,
    usage_count: 204,
    is_active: true,
  },
];

// Orders storage initialization - no mock data in production
const DEFAULT_ORDERS: Order[] = [];

// Default Inquiries
const DEFAULT_INQUIRIES: CustomerInquiry[] = [];

// Default Banners
const DEFAULT_BANNERS: PromotionalBanner[] = [
  {
    id: 'ban-1',
    title: 'Ready for Every School Day',
    subtitle: 'Complete uniform footwear and school essentials built for comfort from morning assembly to last bell.',
    badge: 'KOSKOOL OFFICIAL',
    image_url: '/images/banners/hb1-desktop.jpg',
    primary_cta_text: 'Shop School Shoes',
    primary_cta_link: '/collections/school-shoes',
    secondary_cta_text: 'Shop Boys',
    secondary_cta_link: '/collections/boys',
    display_order: 1,
    is_active: true,
  },
  {
    id: 'ban-2',
    title: 'Classroom & Everyday School Shoes',
    subtitle: 'Uniform compliant black, white, and socks shoes across all size ranges.',
    badge: 'FOOTER BANNER',
    image_url: '/images/banners/fb1-desktop.jpg',
    primary_cta_text: 'Explore Collection',
    primary_cta_link: '/collections/school-shoes',
    display_order: 2,
    is_active: true,
  },
];

// ==========================================
// 0. SHIPPING SETTINGS & OVERRIDES API
// ==========================================
const LOCAL_STORAGE_SHIPPING_SETTINGS_KEY = 'koskool_shipping_settings_v1';
const LOCAL_STORAGE_PRODUCT_SHIPPING_OVERRIDES_KEY = 'koskool_product_shipping_overrides_v1';
const LOCAL_STORAGE_PROMO_SHIPPING_RULES_KEY = 'koskool_promo_shipping_rules_v1';

interface PromoShippingRuleMeta {
  discount_type?: 'percentage' | 'fixed' | 'free_shipping';
  free_shipping?: boolean;
  shipping_scope?: 'all' | 'specific_products';
  applicable_product_ids?: string[];
  fallback_promo?: PromoCode;
}

export function getCachedShippingSettings(): ShippingSettings {
  const raw = getCache<Partial<ShippingSettings>>(LOCAL_STORAGE_SHIPPING_SETTINGS_KEY, DEFAULT_SHIPPING_SETTINGS);
  return {
    shippingEnabled: raw?.shippingEnabled !== false,
    defaultShippingCharge:
      raw?.defaultShippingCharge !== undefined && Number.isFinite(Number(raw.defaultShippingCharge))
        ? Math.max(0, Number(raw.defaultShippingCharge))
        : DEFAULT_SHIPPING_SETTINGS.defaultShippingCharge,
    freeShippingThreshold:
      raw?.freeShippingThreshold !== undefined && Number.isFinite(Number(raw.freeShippingThreshold))
        ? Math.max(0, Number(raw.freeShippingThreshold))
        : DEFAULT_SHIPPING_SETTINGS.freeShippingThreshold,
  };
}

export async function getShippingSettings(): Promise<ShippingSettings> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'shipping_settings')
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const val = data.value as Partial<ShippingSettings>;
      const normalized: ShippingSettings = {
        shippingEnabled: val.shippingEnabled !== false,
        defaultShippingCharge:
          val.defaultShippingCharge !== undefined && Number.isFinite(Number(val.defaultShippingCharge))
            ? Math.max(0, Number(val.defaultShippingCharge))
            : DEFAULT_SHIPPING_SETTINGS.defaultShippingCharge,
        freeShippingThreshold:
          val.freeShippingThreshold !== undefined && Number.isFinite(Number(val.freeShippingThreshold))
            ? Math.max(0, Number(val.freeShippingThreshold))
            : DEFAULT_SHIPPING_SETTINGS.freeShippingThreshold,
      };
      setCache(LOCAL_STORAGE_SHIPPING_SETTINGS_KEY, normalized);
      return normalized;
    }
  } catch (err) {
    console.warn('getShippingSettings Supabase fallback:', err);
  }

  return getCachedShippingSettings();
}

export async function saveShippingSettings(settings: ShippingSettings): Promise<{ success: boolean; data: ShippingSettings }> {
  const normalized: ShippingSettings = {
    shippingEnabled: Boolean(settings.shippingEnabled),
    defaultShippingCharge: Math.max(0, Number(settings.defaultShippingCharge) || 0),
    freeShippingThreshold: Math.max(0, Number(settings.freeShippingThreshold) || 0),
  };

  setCache(LOCAL_STORAGE_SHIPPING_SETTINGS_KEY, normalized);

  try {
    await supabase.from('app_settings').upsert(
      { key: 'shipping_settings', value: normalized, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.warn('saveShippingSettings Supabase error:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('koskool_shipping_settings_updated', { detail: normalized }));
  }
  broadcastDataChange('shipping_settings');

  return { success: true, data: normalized };
}

function getProductShippingOverridesCached(): Record<string, number | null> {
  return getCache<Record<string, number | null>>(LOCAL_STORAGE_PRODUCT_SHIPPING_OVERRIDES_KEY, {});
}

async function syncProductShippingOverridesFromDb(force = false): Promise<Record<string, number | null>> {
  if (!force && shippingOverridesSyncedAt > 0 && Date.now() - shippingOverridesSyncedAt < OVERRIDES_TTL_MS) {
    return getProductShippingOverridesCached();
  }
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'product_shipping_overrides')
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const map = data.value as Record<string, number | null>;
      setCache(LOCAL_STORAGE_PRODUCT_SHIPPING_OVERRIDES_KEY, map);
      shippingOverridesSyncedAt = Date.now();
      return map;
    }
  } catch {
    // ignore
  }
  return getProductShippingOverridesCached();
}

async function saveProductShippingOverride(productId: string, shippingCharge: number | null) {
  const current = await syncProductShippingOverridesFromDb(true);
  const next = { ...current };
  if (shippingCharge === null || shippingCharge === undefined) {
    delete next[productId];
  } else {
    next[productId] = shippingCharge;
  }
  setCache(LOCAL_STORAGE_PRODUCT_SHIPPING_OVERRIDES_KEY, next);
  shippingOverridesSyncedAt = Date.now();
  try {
    await supabase.from('app_settings').upsert(
      { key: 'product_shipping_overrides', value: next, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch {
    // ignore
  }
}

export interface ProductExtendedFields {
  sizePrices?: Record<string, number>;
  colorVariants?: ColorVariant[];
  categoryOptions?: string[];
  specifications?: ProductSpecItem[];
  tradeInfo?: ProductSpecItem[];
  faqs?: ProductFaqItem[];
  additionalInfo?: string;
  shippingInfo?: string;
}

function getProductExtendedFieldsCached(): Record<string, ProductExtendedFields> {
  return getCache<Record<string, ProductExtendedFields>>(LOCAL_STORAGE_PRODUCT_EXTENDED_FIELDS_KEY, {});
}

async function syncProductExtendedFieldsFromDb(force = false): Promise<Record<string, ProductExtendedFields>> {
  if (!force && extendedFieldsSyncedAt > 0 && Date.now() - extendedFieldsSyncedAt < OVERRIDES_TTL_MS) {
    return getProductExtendedFieldsCached();
  }
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'product_extended_fields')
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const map = data.value as Record<string, ProductExtendedFields>;
      setCache(LOCAL_STORAGE_PRODUCT_EXTENDED_FIELDS_KEY, map);
      extendedFieldsSyncedAt = Date.now();
      return map;
    }
  } catch {
    // ignore
  }
  return getProductExtendedFieldsCached();
}

async function saveProductExtendedFields(
  productId: string,
  fields: Partial<ProductExtendedFields>,
  clearKeys: (keyof ProductExtendedFields)[] = []
) {
  const current = await syncProductExtendedFieldsFromDb(true);
  const existing = { ...(current[productId] || {}) };

  for (const k of clearKeys) {
    delete existing[k];
  }

  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined) {
      (existing as any)[k] = v;
    }
  }

  const next = { ...current };
  if (Object.keys(existing).length === 0) {
    delete next[productId];
  } else {
    next[productId] = existing;
  }

  setCache(LOCAL_STORAGE_PRODUCT_EXTENDED_FIELDS_KEY, next);
  extendedFieldsSyncedAt = Date.now();
  try {
    await supabase.from('app_settings').upsert(
      { key: 'product_extended_fields', value: next, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.warn('saveProductExtendedFields Supabase warning:', err);
  }
}

function getPromoShippingRulesCached(): Record<string, PromoShippingRuleMeta> {
  return getCache<Record<string, PromoShippingRuleMeta>>(LOCAL_STORAGE_PROMO_SHIPPING_RULES_KEY, {});
}

async function syncPromoShippingRulesFromDb(): Promise<Record<string, PromoShippingRuleMeta>> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'promo_shipping_rules')
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const map = data.value as Record<string, PromoShippingRuleMeta>;
      setCache(LOCAL_STORAGE_PROMO_SHIPPING_RULES_KEY, map);
      return map;
    }
  } catch {
    // ignore
  }
  return getPromoShippingRulesCached();
}

async function savePromoShippingRule(code: string, meta: PromoShippingRuleMeta | null) {
  const cleanCode = code.toUpperCase().trim();
  const current = await syncPromoShippingRulesFromDb();
  const next = { ...current };
  if (!meta) {
    delete next[cleanCode];
  } else {
    next[cleanCode] = meta;
  }
  setCache(LOCAL_STORAGE_PROMO_SHIPPING_RULES_KEY, next);
  try {
    await supabase.from('app_settings').upsert(
      { key: 'promo_shipping_rules', value: next, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch {
    // ignore
  }
}

// ==========================================
// 1. PRODUCTS API
// ==========================================

export const LEGACY_WING_IDS = new Set(['kindergarten', 'middle-wing', 'senior-wing']);

function filterLegacyWingTags(levels: unknown): string[] {
  if (!Array.isArray(levels)) return [];
  return levels.filter((lvl) => !LEGACY_WING_IDS.has(String(lvl).toLowerCase()));
}

function formatDbProduct(item: any): Product {
  const price = Number(item.price);
  const originalPrice = Number(item.original_price ?? item.originalPrice ?? item.price);
  const discountPercent = item.discount_percent ?? item.discountPercent ?? (originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : undefined);
  const dbShippingCharge = normalizeProductShippingCharge(item.shipping_charge ?? item.shippingCharge);
  const overrides = getProductShippingOverridesCached();
  const hasOverride = Object.prototype.hasOwnProperty.call(overrides, item.id);
  const shippingCharge = dbShippingCharge !== null ? dbShippingCharge : (hasOverride ? normalizeProductShippingCharge(overrides[item.id]) : null);

  const extMap = getProductExtendedFieldsCached();
  const extFields = extMap[item.id] || extMap[item.slug] || {};
  const seedProduct = PRODUCTS.find((p) => p.id === item.id || p.slug === item.slug);

  const rawSpecs = item.specifications;
  const hasSpecsCol = Object.prototype.hasOwnProperty.call(item, 'specifications');
  const specifications = Array.isArray(rawSpecs) && rawSpecs.length > 0
    ? rawSpecs
    : hasSpecsCol
      ? (extFields.specifications ?? [])
      : (extFields.specifications ?? seedProduct?.specifications);

  const rawTrade = item.trade_info ?? item.tradeInfo;
  const hasTradeCol = Object.prototype.hasOwnProperty.call(item, 'trade_info') || Object.prototype.hasOwnProperty.call(item, 'tradeInfo');
  const tradeInfo = Array.isArray(rawTrade) && rawTrade.length > 0
    ? rawTrade
    : hasTradeCol
      ? (extFields.tradeInfo ?? [])
      : (extFields.tradeInfo ?? seedProduct?.tradeInfo);

  const rawFaqs = item.faqs;
  const hasFaqsCol = Object.prototype.hasOwnProperty.call(item, 'faqs');
  const faqs = Array.isArray(rawFaqs) && rawFaqs.length > 0
    ? rawFaqs
    : hasFaqsCol
      ? (extFields.faqs ?? [])
      : (extFields.faqs ?? seedProduct?.faqs);

  const rawAdditional = item.additional_info ?? item.additionalInfo;
  const additionalInfo =
    rawAdditional !== undefined && rawAdditional !== null
      ? rawAdditional
      : (extFields.additionalInfo ?? seedProduct?.additionalInfo ?? undefined);

  const rawShippingInfo = item.shipping_info ?? item.shippingInfo;
  const shippingInfo =
    rawShippingInfo !== undefined && rawShippingInfo !== null
      ? rawShippingInfo
      : (extFields.shippingInfo ?? seedProduct?.shippingInfo ?? undefined);

  return {
    id: item.id,
    slug: item.slug || item.id,
    name: item.name,
    brand: item.brand || 'KOSKOOL',
    price,
    originalPrice,
    discountPercent,
    gender: item.gender || 'boys',
    schoolLevel: filterLegacyWingTags(item.school_level ?? item.schoolLevel),
    productType: item.product_type ?? item.productType ?? 'school-shoes',
    accessoryCategory: item.accessory_category ?? item.accessoryCategory,
    bagCategory: item.bag_category ?? item.bagCategory,
    sizes: item.sizes && item.sizes.length > 0 ? item.sizes : ['1', '2', '3', '4'],
    colours: item.colours && item.colours.length > 0 ? item.colours : ['Black'],
    primaryColour: item.primary_colour ?? item.primaryColour ?? 'Black',
    colorVariants: item.color_variants ?? item.colorVariants ?? extFields.colorVariants ?? seedProduct?.colorVariants ?? undefined,
    categoryOptions: item.category_options ?? item.categoryOptions ?? extFields.categoryOptions ?? seedProduct?.categoryOptions ?? undefined,
    additionalInfo,
    shippingInfo,
    specifications,
    tradeInfo,
    faqs,
    shippingCharge,
    capacity: item.capacity,
    sizePrices: item.size_prices ?? item.sizePrices ?? extFields.sizePrices ?? seedProduct?.sizePrices,
    images: item.images && item.images.length > 0 ? item.images : ['/images/products/school-shoes-black-dlx.jpg'],
    rating: Number(item.rating ?? 4.8),
    reviewCount: Number(item.review_count ?? item.reviewCount ?? 100),
    isPopular: item.is_popular ?? item.isPopular,
    isNewArrival: item.is_new_arrival ?? item.isNewArrival,
    features: item.features || [],
    description: item.description || '',
    material: item.material || '',
    closureType: item.closure_type ?? item.closureType ?? '',
    inStock: item.in_stock !== false && item.inStock !== false,
  };
}

/**
 * Loads a single product on-demand by slug or ID with all images.
 * Reduces API traffic by fetching ONLY the product the user is currently looking at.
 */
export const getProductById = getProductBySlugOrId;

export async function getProductBySlugOrId(
  slugOrId: string,
  options?: { forceRefresh?: boolean }
): Promise<Product | null> {
  if (!slugOrId) return null;

  // 1. Check in-memory single product cache first (unless forceRefresh requested)
  if (!options?.forceRefresh) {
    const cached = singleProductCache.get(slugOrId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  // 2. Fetch specific product from Supabase (source of truth)
  try {
    await Promise.all([
      syncProductShippingOverridesFromDb(Boolean(options?.forceRefresh)),
      syncProductExtendedFieldsFromDb(Boolean(options?.forceRefresh)),
    ]);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const prod = formatDbProduct(data);

      // Keep local fallback cache synced with Supabase truth
      const localProducts = getCache<Product[]>(LOCAL_STORAGE_PRODUCTS_KEY, []);
      const idx = localProducts.findIndex((p) => p.id === prod.id || p.slug === prod.slug);
      if (idx > -1) {
        localProducts[idx] = prod;
      } else {
        localProducts.push(prod);
      }
      setCache(LOCAL_STORAGE_PRODUCTS_KEY, localProducts);

      singleProductCache.set(slugOrId, { data: prod, timestamp: Date.now() });
      if (prod.slug !== slugOrId) singleProductCache.set(prod.slug, { data: prod, timestamp: Date.now() });
      if (prod.id !== slugOrId) singleProductCache.set(prod.id, { data: prod, timestamp: Date.now() });
      return prod;
    }
  } catch (err) {
    console.warn('Supabase single product fetch warning:', err);
  }

  // 3. Fallback to local products list (checking local cache first)
  const localProducts = getCache<Product[]>(LOCAL_STORAGE_PRODUCTS_KEY, []);
  const fromCache = localProducts.find((p) => p.slug === slugOrId || p.id === slugOrId);
  if (fromCache) {
    singleProductCache.set(slugOrId, { data: fromCache, timestamp: Date.now() });
    return fromCache;
  }
  const fallback = PRODUCTS.find((p) => p.slug === slugOrId || p.id === slugOrId) || null;
  if (fallback) {
    singleProductCache.set(slugOrId, { data: fallback, timestamp: Date.now() });
  }
  return fallback;
}

/**
 * Loads a small preview set of products for Home page sections and carousels.
 * Reduces Supabase API calls and egress by:
 * - Requesting only 6-10 items
 * - Returning only preview images (slice to 2 images max)
 * - Caching results for 3 minutes
 */
export async function getPreviewProducts(options?: {
  filter?: 'popular' | 'newArrival' | 'all';
  category?: string;
  limit?: number;
}): Promise<Product[]> {
  const filter = options?.filter || 'all';
  const category = options?.category || 'all';
  const limit = options?.limit || 8;
  const cacheKey = `preview_${filter}_${category}_${limit}`;

  const cached = previewListCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    await Promise.all([
      syncProductShippingOverridesFromDb(),
      syncProductExtendedFieldsFromDb(),
    ]);
    let query = supabase
      .from('products')
      .select('id, slug, name, brand, price, original_price, discount_percent, gender, school_level, product_type, sizes, colours, primary_colour, images, rating, review_count, is_popular, is_new_arrival, in_stock, display_order')
      .eq('is_active', true);

    if (category !== 'all') {
      query = query.eq('product_type', category);
    }
    if (filter === 'popular') {
      query = query.eq('is_popular', true);
    } else if (filter === 'newArrival') {
      query = query.eq('is_new_arrival', true);
    }

    query = query.order('display_order', { ascending: true }).order('created_at', { ascending: false }).limit(limit);

    const { data, error } = await query;

    if (!error && data && data.length > 0) {
      const mapped = data
        .map((item: any) => {
          const prod = formatDbProduct(item);
          // Only keep first 2 preview images on home page to save memory and data
          prod.images = prod.images.slice(0, 2);
          return prod;
        })
        .filter(
          (p) =>
            !['bags', 'accessories', 'sandals'].includes(p.productType) &&
            p.gender !== 'mens' &&
            p.gender !== 'women'
        );

      previewListCache.set(cacheKey, { data: mapped, timestamp: Date.now() });
      return mapped;
    }
  } catch (err) {
    console.warn('Supabase getPreviewProducts fallback:', err);
  }

  // Fallback to local PRODUCTS & cached admin edits
  const localProducts = getCache<Product[]>(LOCAL_STORAGE_PRODUCTS_KEY, []);
  const mergedMap = new Map<string, Product>();
  PRODUCTS.forEach((p) => mergedMap.set(p.id, p));
  localProducts.forEach((p: any) => {
    if (p.is_active !== false) {
      mergedMap.set(p.id, p);
    } else {
      mergedMap.delete(p.id);
    }
  });
  let combined = Array.from(mergedMap.values());
  combined.sort((a: any, b: any) => (a.display_order || 0) - (b.display_order || 0));

  let local = combined.filter((p) => {
    if (category !== 'all' && p.productType !== category) return false;
    if (filter === 'popular' && !p.isPopular) return false;
    if (filter === 'newArrival' && !p.isNewArrival) return false;
    return true;
  }).slice(0, limit);

  previewListCache.set(cacheKey, { data: local, timestamp: Date.now() });
  return local;
}

/**
 * Loads all active catalog products with full DB synchronization and caching.
 * Used for live collection pages and dynamic searches.
 */
let bannerProductsCache: { data: Product[]; timestamp: number } | null = null;

/**
 * Lightweight product fetcher specifically for homepage banner showcases.
 * Reuses catalogCache if warm; otherwise selects only card-level columns
 * and slices images to 1 thumbnail image to minimize Supabase egress.
 */
export async function getHomepageBannerProducts(): Promise<Product[]> {
  if (catalogCache && Date.now() - catalogCache.timestamp < CACHE_TTL_MS) {
    return catalogCache.data;
  }
  if (bannerProductsCache && Date.now() - bannerProductsCache.timestamp < CACHE_TTL_MS) {
    return bannerProductsCache.data;
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('id, slug, name, brand, price, original_price, discount_percent, gender, product_type, sizes, images, rating, review_count, is_popular, is_new_arrival, in_stock, display_order')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      const formatted = data
        .map((item: any) => {
          const prod = formatDbProduct(item);
          prod.images = prod.images.slice(0, 1);
          return prod;
        })
        .filter(
          (p) =>
            !['bags', 'accessories', 'sandals'].includes(p.productType) &&
            p.gender !== 'mens' &&
            p.gender !== 'women'
        );
      bannerProductsCache = { data: formatted, timestamp: Date.now() };
      return formatted;
    }
  } catch (err) {
    console.warn('Supabase getHomepageBannerProducts fallback:', err);
  }

  return getAllCatalogProducts();
}

let catalogCache: { data: Product[]; timestamp: number } | null = null;

export async function getAllCatalogProducts(options?: { forceRefresh?: boolean }): Promise<Product[]> {
  if (!options?.forceRefresh && catalogCache && Date.now() - catalogCache.timestamp < CACHE_TTL_MS) {
    return catalogCache.data;
  }

  // Read locally cached products only as fallback if Supabase fails
  const localProducts = getCache<Product[]>(LOCAL_STORAGE_PRODUCTS_KEY, []);

  try {
    await Promise.all([
      syncProductShippingOverridesFromDb(Boolean(options?.forceRefresh)),
      syncProductExtendedFieldsFromDb(Boolean(options?.forceRefresh)),
    ]);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      const formatted = data.map(formatDbProduct);
      setCache(LOCAL_STORAGE_PRODUCTS_KEY, formatted);
      const result = formatted.filter(
        (p) =>
          !['bags', 'accessories', 'sandals'].includes(p.productType) &&
          p.gender !== 'mens' &&
          p.gender !== 'women'
      );
      catalogCache = { data: result, timestamp: Date.now() };
      return result;
    }
  } catch (err) {
    console.warn('Supabase getAllCatalogProducts fallback:', err);
  }

  // Fallback: merge PRODUCTS seed with local cache
  const mergedMap = new Map<string, Product>();
  PRODUCTS.forEach((p) => mergedMap.set(p.id, p));
  localProducts.forEach((p: any) => {
    if (p.is_active !== false) {
      mergedMap.set(p.id, p);
    }
  });

  const result = Array.from(mergedMap.values()).filter(
    (p) =>
      !['bags', 'accessories', 'sandals'].includes(p.productType) &&
      p.gender !== 'mens' &&
      p.gender !== 'women'
  );
  catalogCache = { data: result, timestamp: Date.now() };
  return result;
}

/**
 * Loads products for collection page with pagination and criteria.
 */
export async function getCollectionProducts(slug: string, options?: { limit?: number; page?: number }): Promise<{ products: Product[]; total: number }> {
  const limit = options?.limit || 20;
  const page = options?.page || 1;
  const offset = (page - 1) * limit;

  try {
    await Promise.all([
      syncProductShippingOverridesFromDb(),
      syncProductExtendedFieldsFromDb(),
    ]);
    let query = supabase.from('products').select('*', { count: 'exact' }).eq('is_active', true);

    if (slug === 'boys' || slug === 'girls' || slug === 'kids' || slug === 'unisex') {
      query = query.eq('gender', slug);
    } else if (['school-shoes', 'sports-shoes', 'fabric-shoes', 'customised'].includes(slug)) {
      query = query.eq('product_type', slug);
    } else if (['laces', 'velcro', 'knitting'].includes(slug)) {
      query = query.contains('school_level', [slug]);
    } else if (/(accessor|bag|backpack)/i.test(slug)) {
      query = query.eq('product_type', 'school-shoes');
    }

    query = query.order('display_order', { ascending: true }).order('created_at', { ascending: false }).range(offset, offset + limit - 1);

    const { data, count, error } = await query;
    if (!error && data && data.length > 0) {
      return {
        products: data.map(formatDbProduct),
        total: count || data.length,
      };
    }
  } catch (err) {
    console.warn('Supabase collection products fallback:', err);
  }

  // Fallback to local getProductsByCollection
  const local = getProductsByCollection(slug);
  return {
    products: local.slice(offset, offset + limit),
    total: local.length,
  };
}

export async function getProducts(params?: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  status?: string;
  sortBy?: string;
}) {
  const page = params?.page || 1;
  const limit = params?.limit || 20;
  const offset = (page - 1) * limit;

  // Attempt Supabase fetch
  try {
    await Promise.all([
      syncProductShippingOverridesFromDb(),
      syncProductExtendedFieldsFromDb(),
    ]);
    let query = supabase.from('products').select('*', { count: 'exact' });

    if (params?.category && params.category !== 'all') {
      query = query.eq('product_type', params.category);
    }
    if (params?.status && params.status !== 'all') {
      query = query.eq('is_active', params.status === 'active');
    }
    if (params?.search && params.search.trim()) {
      query = query.ilike('name', `%${params.search.trim()}%`);
    }

    // Sorting
    if (params?.sortBy === 'price-low') {
      query = query.order('price', { ascending: true });
    } else if (params?.sortBy === 'price-high') {
      query = query.order('price', { ascending: false });
    } else if (params?.sortBy === 'newest') {
      query = query.order('created_at', { ascending: false });
    } else {
      query = query.order('display_order', { ascending: true }).order('created_at', { ascending: false });
    }

    query = query.range(offset, offset + limit - 1);

    const { data, count, error } = await query;

    if (!error && data && data.length > 0) {
      const formatted: Product[] = data.map(formatDbProduct);

      return {
        products: formatted,
        total: count || formatted.length,
        page,
        totalPages: Math.ceil((count || formatted.length) / limit),
      };
    }
  } catch (err) {
    console.warn('Supabase products query fallback:', err);
  }

  // Fallback to local cache / PRODUCTS seed
  let localProducts: (Product & { display_order?: number; is_active?: boolean })[] = getCache(
    LOCAL_STORAGE_PRODUCTS_KEY,
    PRODUCTS.map((p, idx) => ({ ...p, display_order: idx + 1, is_active: true }))
  );

  // Apply filters
  if (params?.category && params.category !== 'all') {
    localProducts = localProducts.filter((p) => p.productType === params.category || p.gender === params.category);
  }
  if (params?.status && params.status !== 'all') {
    const isActive = params.status === 'active';
    localProducts = localProducts.filter((p) => (p.is_active ?? true) === isActive);
  }
  if (params?.search && params.search.trim()) {
    const term = params.search.toLowerCase().trim();
    localProducts = localProducts.filter((p) => p.name.toLowerCase().includes(term) || p.slug.toLowerCase().includes(term));
  }

  // Sorting
  if (params?.sortBy === 'price-low') {
    localProducts.sort((a, b) => a.price - b.price);
  } else if (params?.sortBy === 'price-high') {
    localProducts.sort((a, b) => b.price - a.price);
  } else if (params?.sortBy === 'popularity') {
    localProducts.sort((a, b) => b.rating - a.rating);
  } else {
    localProducts.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
  }

  const total = localProducts.length;
  const paginated = localProducts.slice(offset, offset + limit);

  return {
    products: paginated,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

function normalizeSizePrices(sizePrices?: Record<string, number | string>): Record<string, number> | undefined {
  if (!sizePrices || typeof sizePrices !== 'object') return undefined;
  const cleaned: Record<string, number> = {};
  for (const [size, val] of Object.entries(sizePrices)) {
    const num = Number(val);
    if (size && Number.isFinite(num) && num > 0) {
      cleaned[size] = num;
    }
  }
  return cleaned;
}

function extractMissingColumnName(error: any): string | null {
  const msg = String(error?.message || '');
  const patterns = [
    /Could not find the '([^']+)' column/i,
    /column "([^"]+)" of relation "[^"]+" does not exist/i,
    /column [a-z0-9_]+\.([a-z0-9_]+) does not exist/i,
    /column "([^"]+)" does not exist/i,
  ];
  for (const rx of patterns) {
    const match = msg.match(rx);
    if (match?.[1]) return match[1];
  }
  return null;
}

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return code === '42703' || code === 'PGRST204' || msg.includes('column');
}

async function writeProductWithColumnFallback(
  mode: 'insert' | 'update',
  payload: Record<string, any>,
  id?: string
): Promise<{ ok: boolean; matchedRows: number; strippedColumns: Set<string>; error?: string }> {
  const working: Record<string, any> = { ...payload };
  const strippedColumns = new Set<string>();

  for (let attempt = 0; attempt < 12; attempt++) {
    const query =
      mode === 'insert'
        ? supabase.from('products').insert([working]).select('id')
        : supabase.from('products').update(working).eq('id', id!).select('id');

    const { data, error } = await query;
    if (!error) {
      return {
        ok: true,
        matchedRows: Array.isArray(data) ? data.length : 0,
        strippedColumns,
      };
    }

    if (isMissingColumnError(error)) {
      const missingCol = extractMissingColumnName(error);
      if (missingCol && Object.prototype.hasOwnProperty.call(working, missingCol)) {
        strippedColumns.add(missingCol);
        delete working[missingCol];
        continue;
      }
    }

    return {
      ok: false,
      matchedRows: 0,
      strippedColumns,
      error: error.message || 'Supabase product write failed',
    };
  }

  return {
    ok: false,
    matchedRows: 0,
    strippedColumns,
    error: 'Exceeded column fallback retries while saving product to Supabase',
  };
}

function buildProductDbRow(product: Partial<Product>, id: string, slug: string): Record<string, any> {
  const price = Number(product.price) || 499;
  const originalPrice = Number(product.originalPrice) || price || 699;
  const discountPercent =
    product.discountPercent ??
    (originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);
  const normalizedSizePrices = normalizeSizePrices(product.sizePrices);
  const normalizedShippingCharge = normalizeProductShippingCharge(product.shippingCharge);

  const row: Record<string, any> = {
    id,
    slug,
    name: product.name,
    brand: product.brand || 'KOSKOOL',
    price,
    original_price: originalPrice,
    discount_percent: discountPercent,
    gender: product.gender || 'boys',
    school_level: product.schoolLevel || [],
    product_type: product.productType || 'school-shoes',
    accessory_category: product.accessoryCategory,
    bag_category: product.bagCategory,
    sizes: product.sizes || ['1', '2', '3', '4'],
    colours: product.colours || ['Black'],
    primary_colour: product.primaryColour || 'Black',
    images:
      product.images && product.images.length > 0
        ? product.images
        : ['/images/products/school-shoes-black-dlx.jpg'],
    rating: Number(product.rating ?? 4.8),
    review_count: Number(product.reviewCount ?? 100),
    features: product.features || [],
    description: product.description || '',
    material: product.material || 'School Grade PU + Rubber Sole',
    closure_type: product.closureType || 'Velcro Hook-and-Loop',
    in_stock: product.inStock !== false,
    is_popular: product.isPopular !== undefined ? product.isPopular : true,
    is_new_arrival: product.isNewArrival !== undefined ? product.isNewArrival : true,
    is_active: true,
    display_order: 1,
  };

  if (product.colorVariants !== undefined) row.color_variants = product.colorVariants;
  if (product.categoryOptions !== undefined) row.category_options = product.categoryOptions;
  if (product.additionalInfo !== undefined) row.additional_info = product.additionalInfo;
  if (product.shippingInfo !== undefined) row.shipping_info = product.shippingInfo;
  if (Array.isArray(product.specifications)) row.specifications = product.specifications;
  if (Array.isArray(product.tradeInfo)) row.trade_info = product.tradeInfo;
  if (Array.isArray(product.faqs)) row.faqs = product.faqs;
  if (normalizedShippingCharge !== null) row.shipping_charge = normalizedShippingCharge;
  if (normalizedSizePrices !== undefined) row.size_prices = normalizedSizePrices;

  return row;
}

async function syncExtendedFieldsForProduct(
  productId: string,
  payload: Partial<Product>,
  strippedColumns: Set<string>
) {
  const extToSave: Partial<ProductExtendedFields> = {};
  const clearKeys: (keyof ProductExtendedFields)[] = [];

  if (payload.sizePrices !== undefined) {
    const cleaned = normalizeSizePrices(payload.sizePrices) || {};
    if (strippedColumns.has('size_prices')) {
      extToSave.sizePrices = cleaned;
    } else {
      clearKeys.push('sizePrices');
    }
  }
  if (payload.colorVariants !== undefined) {
    if (strippedColumns.has('color_variants')) {
      extToSave.colorVariants = payload.colorVariants;
    } else {
      clearKeys.push('colorVariants');
    }
  }
  if (payload.categoryOptions !== undefined) {
    if (strippedColumns.has('category_options')) {
      extToSave.categoryOptions = payload.categoryOptions;
    } else {
      clearKeys.push('categoryOptions');
    }
  }
  if (Array.isArray(payload.specifications)) {
    if (strippedColumns.has('specifications')) {
      extToSave.specifications = payload.specifications;
    } else {
      clearKeys.push('specifications');
    }
  }
  if (Array.isArray(payload.tradeInfo)) {
    if (strippedColumns.has('trade_info')) {
      extToSave.tradeInfo = payload.tradeInfo;
    } else {
      clearKeys.push('tradeInfo');
    }
  }
  if (Array.isArray(payload.faqs)) {
    if (strippedColumns.has('faqs')) {
      extToSave.faqs = payload.faqs;
    } else {
      clearKeys.push('faqs');
    }
  }
  if (payload.additionalInfo !== undefined) {
    if (strippedColumns.has('additional_info')) {
      extToSave.additionalInfo = payload.additionalInfo;
    } else {
      clearKeys.push('additionalInfo');
    }
  }
  if (payload.shippingInfo !== undefined) {
    if (strippedColumns.has('shipping_info')) {
      extToSave.shippingInfo = payload.shippingInfo;
    } else {
      clearKeys.push('shippingInfo');
    }
  }

  if (Object.keys(extToSave).length > 0 || clearKeys.length > 0) {
    await saveProductExtendedFields(productId, extToSave, clearKeys);
  }
}

export async function createProduct(product: Partial<Product>): Promise<{ success: boolean; data?: any; error?: string }> {
  const newId = product.id || `ks-${Date.now().toString(36)}`;
  const slug = product.slug || product.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || newId;

  const price = Number(product.price) || 499;
  const originalPrice = Number(product.originalPrice) || price || 699;
  const discountPercent =
    product.discountPercent ??
    (originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);
  const normalizedSizePrices = normalizeSizePrices(product.sizePrices);
  const normalizedShippingCharge = normalizeProductShippingCharge(product.shippingCharge);
  const dbPayload = buildProductDbRow(product, newId, slug);

  let writeResult: { ok: boolean; matchedRows: number; strippedColumns: Set<string>; error?: string } = {
    ok: false,
    matchedRows: 0,
    strippedColumns: new Set<string>(),
  };

  try {
    writeResult = await writeProductWithColumnFallback('insert', dbPayload);
    if (!writeResult.ok) {
      console.error('Supabase product insert error:', writeResult.error);
      return { success: false, error: writeResult.error || 'Failed to save product to Supabase' };
    }
  } catch (err: any) {
    console.error('Supabase product insert catch:', err);
    return { success: false, error: err?.message || 'Failed to save product to Supabase' };
  }

  await saveProductShippingOverride(newId, normalizedShippingCharge);
  await syncExtendedFieldsForProduct(newId, { ...product, sizePrices: normalizedSizePrices }, writeResult.strippedColumns);

  // Update local cache
  const cached = getCache<any[]>(LOCAL_STORAGE_PRODUCTS_KEY, [...PRODUCTS]);
  const newProduct: Product = {
    id: newId,
    slug,
    name: product.name || 'New Product',
    brand: product.brand || 'KOSKOOL',
    price,
    originalPrice,
    discountPercent,
    sizePrices: normalizedSizePrices,
    gender: (product.gender as any) || 'boys',
    schoolLevel: product.schoolLevel && product.schoolLevel.length > 0 ? product.schoolLevel : [],
    productType: (product.productType as any) || 'school-shoes',
    accessoryCategory: product.accessoryCategory,
    bagCategory: product.bagCategory,
    sizes: product.sizes && product.sizes.length > 0 ? product.sizes : ['1', '2', '3', '4'],
    colours: product.colours && product.colours.length > 0 ? product.colours : ['Black'],
    primaryColour: product.primaryColour || 'Black',
    colorVariants: product.colorVariants,
    categoryOptions: product.categoryOptions,
    additionalInfo: product.additionalInfo,
    shippingInfo: product.shippingInfo,
    specifications: product.specifications,
    tradeInfo: product.tradeInfo,
    faqs: product.faqs,
    shippingCharge: normalizedShippingCharge,
    images: dbPayload.images,
    rating: Number(product.rating ?? 4.8),
    reviewCount: Number(product.reviewCount ?? 100),
    isPopular: product.isPopular !== undefined ? product.isPopular : true,
    isNewArrival: product.isNewArrival !== undefined ? product.isNewArrival : true,
    features: product.features || [],
    description: product.description || '',
    material: product.material || 'School Grade PU + Rubber Sole',
    closureType: product.closureType || 'Velcro Hook-and-Loop',
    inStock: product.inStock !== false,
  };
  cached.unshift(newProduct);
  setCache(LOCAL_STORAGE_PRODUCTS_KEY, cached);
  invalidateProductCaches();
  broadcastDataChange('products');

  return { success: true, data: newProduct };
}

export async function updateProduct(
  id: string,
  updates: Partial<Product & { is_active?: boolean; display_order?: number }>
): Promise<{ success: boolean; error?: string }> {
  const dbUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
  if (updates.slug !== undefined) dbUpdates.slug = updates.slug;
  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.brand !== undefined) dbUpdates.brand = updates.brand;
  if (updates.price !== undefined) dbUpdates.price = Number(updates.price);
  if (updates.originalPrice !== undefined) dbUpdates.original_price = Number(updates.originalPrice);
  if (updates.discountPercent !== undefined) dbUpdates.discount_percent = Number(updates.discountPercent);
  if (updates.productType !== undefined) dbUpdates.product_type = updates.productType;
  if (updates.gender !== undefined) dbUpdates.gender = updates.gender;
  if (updates.description !== undefined) dbUpdates.description = updates.description;
  if (updates.images !== undefined) dbUpdates.images = updates.images;
  if (updates.sizes !== undefined) dbUpdates.sizes = updates.sizes;
  if (updates.sizePrices !== undefined) dbUpdates.size_prices = normalizeSizePrices(updates.sizePrices) || {};
  if (updates.colours !== undefined) dbUpdates.colours = updates.colours;
  if (updates.primaryColour !== undefined) dbUpdates.primary_colour = updates.primaryColour;
  if (updates.rating !== undefined) dbUpdates.rating = Number(updates.rating);
  if (updates.reviewCount !== undefined) dbUpdates.review_count = Number(updates.reviewCount);
  if (updates.material !== undefined) dbUpdates.material = updates.material;
  if (updates.closureType !== undefined) dbUpdates.closure_type = updates.closureType;
  if (updates.schoolLevel !== undefined) dbUpdates.school_level = updates.schoolLevel;
  if (updates.features !== undefined) dbUpdates.features = updates.features;
  if (updates.inStock !== undefined) dbUpdates.in_stock = updates.inStock;
  if (updates.isPopular !== undefined) dbUpdates.is_popular = updates.isPopular;
  if (updates.isNewArrival !== undefined) dbUpdates.is_new_arrival = updates.isNewArrival;
  if (updates.colorVariants !== undefined) dbUpdates.color_variants = updates.colorVariants;
  if (updates.categoryOptions !== undefined) dbUpdates.category_options = updates.categoryOptions;
  if (updates.additionalInfo !== undefined) dbUpdates.additional_info = updates.additionalInfo;
  if (updates.shippingInfo !== undefined) dbUpdates.shipping_info = updates.shippingInfo;
  if (updates.specifications !== undefined) dbUpdates.specifications = updates.specifications;
  if (updates.tradeInfo !== undefined) dbUpdates.trade_info = updates.tradeInfo;
  if (updates.faqs !== undefined) dbUpdates.faqs = updates.faqs;
  if (updates.shippingCharge !== undefined) {
    dbUpdates.shipping_charge = normalizeProductShippingCharge(updates.shippingCharge);
  }
  if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active;
  if (updates.display_order !== undefined) dbUpdates.display_order = updates.display_order;

  let strippedColumns = new Set<string>();

  try {
    let writeResult = await writeProductWithColumnFallback('update', dbUpdates, id);
    if (!writeResult.ok) {
      console.error('Supabase product update error:', writeResult.error);
      return { success: false, error: writeResult.error || 'Failed to update product in Supabase' };
    }
    strippedColumns = writeResult.strippedColumns;

    // If product doesn't exist in Supabase yet (e.g. a seed product edited for first time), insert it
    if (writeResult.matchedRows === 0) {
      const seedMatch = PRODUCTS.find((p) => p.id === id);
      const localProducts = getCache<Product[]>(LOCAL_STORAGE_PRODUCTS_KEY, []);
      const localMatch = localProducts.find((p) => p.id === id);
      const mergedProduct: Partial<Product> = {
        ...(seedMatch || {}),
        ...(localMatch || {}),
        ...updates,
        id,
      };
      const slug = mergedProduct.slug || id;
      const insertRow = buildProductDbRow(mergedProduct, id, slug);
      const insertResult = await writeProductWithColumnFallback('insert', insertRow);
      if (!insertResult.ok) {
        console.error('Supabase product fallback insert error:', insertResult.error);
        return { success: false, error: insertResult.error || 'Failed to save product to Supabase' };
      }
      strippedColumns = insertResult.strippedColumns;
    }
  } catch (err: any) {
    console.error('Supabase product update catch:', err);
    return { success: false, error: err?.message || 'Failed to update product in Supabase' };
  }

  if (updates.shippingCharge !== undefined) {
    await saveProductShippingOverride(id, normalizeProductShippingCharge(updates.shippingCharge));
  }
  await syncExtendedFieldsForProduct(id, updates, strippedColumns);

  // Update local cache
  const cached = getCache<any[]>(LOCAL_STORAGE_PRODUCTS_KEY, [...PRODUCTS]);
  const idx = cached.findIndex((p) => p.id === id);
  if (idx > -1) {
    cached[idx] = {
      ...cached[idx],
      ...updates,
      ...(updates.shippingCharge !== undefined
        ? { shippingCharge: normalizeProductShippingCharge(updates.shippingCharge) }
        : {}),
    };
    setCache(LOCAL_STORAGE_PRODUCTS_KEY, cached);
  }
  invalidateProductCaches();
  broadcastDataChange('products');

  return { success: true };
}

export async function deleteProduct(id: string) {
  try {
    await supabase.from('products').delete().eq('id', id);
  } catch {
    // ignore
  }

  await saveProductShippingOverride(id, null);
  await saveProductExtendedFields(id, {}, [
    'sizePrices',
    'colorVariants',
    'categoryOptions',
    'specifications',
    'tradeInfo',
    'faqs',
    'additionalInfo',
    'shippingInfo',
  ]);

  const cached = getCache<any[]>(LOCAL_STORAGE_PRODUCTS_KEY, [...PRODUCTS]);
  const filtered = cached.filter((p) => p.id !== id);
  setCache(LOCAL_STORAGE_PRODUCTS_KEY, filtered);
  invalidateProductCaches();
  broadcastDataChange('products');

  return { success: true };
}

export async function reorderProducts(reorderedList: { id: string; display_order: number }[]) {
  // Update in Supabase
  try {
    for (const item of reorderedList) {
      await supabase.from('products').update({ display_order: item.display_order }).eq('id', item.id);
    }
  } catch {
    // ignore
  }

  // Update local cache
  const cached = getCache<any[]>(LOCAL_STORAGE_PRODUCTS_KEY, [...PRODUCTS]);
  const orderMap = new Map(reorderedList.map((item) => [item.id, item.display_order]));
  const updated = cached.map((p) => {
    if (orderMap.has(p.id)) {
      return { ...p, display_order: orderMap.get(p.id) };
    }
    return p;
  });
  updated.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
  setCache(LOCAL_STORAGE_PRODUCTS_KEY, updated);
  invalidateProductCaches();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('koskool_products_updated'));
  }

  return { success: true };
}

// ==========================================
// 2. CATEGORIES API
// ==========================================
export async function getCategories(): Promise<Category[]> {
  const localCache = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, []);

  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true });

    if (!error && data && data.length > 0) {
      const formatted: Category[] = data.map((d: any) => {
        const localMatch = localCache.find((lc) => lc.slug === d.slug || lc.id === d.id);
        return {
          id: d.id,
          slug: d.slug,
          name: d.name,
          description: d.description || '',
          image_url: d.image_url || '/images/products/school-shoes-black-dlx.jpg',
          display_order: d.display_order ?? 0,
          is_active: d.is_active !== false,
          show_on_homepage: localMatch?.show_on_homepage !== undefined ? localMatch.show_on_homepage : true,
          starting_price: localMatch?.starting_price || '₹499',
          badge: localMatch?.badge || 'Uniform Approved',
        };
      });

      // Merge local-only categories not yet in Supabase
      const dbSlugs = new Set(formatted.map((f) => f.slug));
      localCache.forEach((lc) => {
        if (!dbSlugs.has(lc.slug)) {
          formatted.push(lc);
        }
      });

      formatted.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
      const filteredCats = formatted
        .filter((c) => !['bags', 'accessories', 'sandals'].includes(c.slug) && !/(accessor|bag|backpack)/i.test(c.slug))
        .map((c) => ({
          ...c,
          name: c.name ? c.name.replace(/school\s+uniform\s+shoes/gi, 'School Shoes') : c.name,
        }));
      setCache(LOCAL_STORAGE_CATEGORIES_KEY, filteredCats);
      return filteredCats;
    }
  } catch (err) {
    console.warn('Supabase getCategories error:', err);
  }

  return getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES)
    .filter((c) => !['bags', 'accessories', 'sandals'].includes(c.slug) && !/(accessor|bag|backpack)/i.test(c.slug))
    .map((c) => ({
      ...c,
      name: c.name ? c.name.replace(/school\s+uniform\s+shoes/gi, 'School Shoes') : c.name,
    }));
}

export async function createCategory(cat: Partial<Category>) {
  const slug = cat.slug || cat.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `category-${Date.now()}`;
  const dbPayload: any = {
    slug,
    name: cat.name || 'New Category',
    description: cat.description || '',
    image_url: cat.image_url || '/images/products/school-shoes-black-dlx.jpg',
    display_order: cat.display_order ?? 1,
    is_active: cat.is_active !== undefined ? cat.is_active : true,
  };

  if (cat.id && isUUID(cat.id)) {
    dbPayload.id = cat.id;
  }

  let assignedId: string | undefined = undefined;
  try {
    const { data, error } = await supabase.from('categories').insert([dbPayload]).select().single();
    if (!error && data) {
      assignedId = data.id;
    }
  } catch (err) {
    console.warn('Supabase createCategory error:', err);
  }

  const newCat: Category = {
    ...dbPayload,
    id: assignedId || cat.id || `cat-${Date.now()}`,
    show_on_homepage: cat.show_on_homepage !== undefined ? cat.show_on_homepage : true,
    starting_price: cat.starting_price || '₹499',
    badge: cat.badge || 'Uniform Approved',
  };

  const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  const filtered = cached.filter((c) => c.slug !== newCat.slug && c.id !== newCat.id);
  filtered.push(newCat);
  filtered.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  setCache(LOCAL_STORAGE_CATEGORIES_KEY, filtered);
  broadcastDataChange('categories');

  return { success: true, data: newCat };
}

export async function toggleCategoryHomepage(id: string) {
  const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  const idx = cached.findIndex((c) => c.id === id);
  if (idx > -1) {
    const nextState = !(cached[idx].show_on_homepage !== false && cached[idx].is_active !== false);
    cached[idx].show_on_homepage = nextState;
    cached[idx].is_active = nextState;
    setCache(LOCAL_STORAGE_CATEGORIES_KEY, cached);

    try {
      if (isUUID(id)) {
        await supabase.from('categories').update({ is_active: nextState }).eq('id', id);
      } else if (cached[idx].slug) {
        await supabase.from('categories').update({ is_active: nextState }).eq('slug', cached[idx].slug);
      }
    } catch (err) {
      console.warn('Supabase toggleCategoryHomepage error:', err);
    }

    broadcastDataChange('categories');
    return { success: true, show_on_homepage: nextState };
  }
  return { success: false };
}

export async function updateCategory(id: string, updates: Partial<Category>) {
  const dbUpdates: any = {};
  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.slug !== undefined) dbUpdates.slug = updates.slug;
  if (updates.description !== undefined) dbUpdates.description = updates.description;
  if (updates.image_url !== undefined) dbUpdates.image_url = updates.image_url;
  if (updates.display_order !== undefined) dbUpdates.display_order = updates.display_order;
  if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active;

  try {
    if (isUUID(id)) {
      await supabase.from('categories').update(dbUpdates).eq('id', id);
    } else if (updates.slug) {
      await supabase.from('categories').update(dbUpdates).eq('slug', updates.slug);
    } else {
      const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
      const target = cached.find((c) => c.id === id);
      if (target?.slug) {
        await supabase.from('categories').update(dbUpdates).eq('slug', target.slug);
      }
    }
  } catch (err) {
    console.warn('Supabase updateCategory error:', err);
  }

  const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  const idx = cached.findIndex((c) => c.id === id || (updates.slug && c.slug === updates.slug));
  if (idx > -1) {
    cached[idx] = { ...cached[idx], ...updates };
    setCache(LOCAL_STORAGE_CATEGORIES_KEY, cached);
    broadcastDataChange('categories');
  }

  return { success: true };
}

export async function deleteCategory(id: string) {
  try {
    if (isUUID(id)) {
      await supabase.from('categories').delete().eq('id', id);
    } else {
      const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
      const target = cached.find((c) => c.id === id);
      if (target?.slug) {
        await supabase.from('categories').delete().eq('slug', target.slug);
      }
    }
  } catch (err) {
    console.warn('Supabase deleteCategory error:', err);
  }

  const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  const filtered = cached.filter((c) => c.id !== id);
  setCache(LOCAL_STORAGE_CATEGORIES_KEY, filtered);
  broadcastDataChange('categories');

  return { success: true };
}

export async function reorderCategories(reorderedList: { id: string; display_order: number }[]) {
  const cached = getCache<Category[]>(LOCAL_STORAGE_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  const idMap = new Map(cached.map((c) => [c.id, c]));

  try {
    for (const item of reorderedList) {
      if (isUUID(item.id)) {
        await supabase.from('categories').update({ display_order: item.display_order }).eq('id', item.id);
      } else {
        const cat = idMap.get(item.id);
        if (cat?.slug) {
          await supabase.from('categories').update({ display_order: item.display_order }).eq('slug', cat.slug);
        }
      }
    }
  } catch (err) {
    console.warn('Supabase reorderCategories error:', err);
  }

  const orderMap = new Map(reorderedList.map((i) => [i.id, i.display_order]));
  const updated = cached.map((c) => (orderMap.has(c.id) ? { ...c, display_order: orderMap.get(c.id)! } : c));
  updated.sort((a, b) => a.display_order - b.display_order);
  setCache(LOCAL_STORAGE_CATEGORIES_KEY, updated);
  broadcastDataChange('categories');

  return { success: true };
}

// Helper to sync promo codes to both cache keys and broadcast
function syncPromoCodesAcrossStorage(promos: PromoCode[]) {
  setCache(LOCAL_STORAGE_PROMOS_KEY, promos);
  if (typeof window !== 'undefined') {
    try {
      const cartPromos = promos.map((p) => ({
        id: p.id,
        code: p.code,
        discountType: p.discount_type,
        discountValue: p.discount_value,
        minOrderValue: p.min_order_amount || 0,
        maxDiscount: p.max_discount_amount && Number(p.max_discount_amount) > 0 ? Number(p.max_discount_amount) : undefined,
        freeShipping: Boolean(p.free_shipping || p.discount_type === 'free_shipping'),
        shippingScope: p.shipping_scope || ((p.applicable_product_ids && p.applicable_product_ids.length > 0) ? 'specific_products' : 'all'),
        applicableProductIds: Array.isArray(p.applicable_product_ids) ? p.applicable_product_ids : [],
        description: p.description,
        isActive: p.is_active,
        usageCount: p.usage_count || 0,
        createdAt: (p as any).created_at || new Date().toISOString().split('T')[0],
      }));
      localStorage.setItem('koskool_promocodes', JSON.stringify(cartPromos));
      window.dispatchEvent(new CustomEvent('koskool_promos_updated', { detail: promos }));
    } catch {
      // ignore
    }
  }
  broadcastDataChange('promos');
}

function mergePromoWithShippingRule(p: PromoCode, rules: Record<string, PromoShippingRuleMeta>): PromoCode {
  const codeKey = (p.code || '').toUpperCase().trim();
  const meta = rules[codeKey];
  if (!meta) return p;

  const isFreeShipOnly = meta.discount_type === 'free_shipping' || p.discount_type === 'free_shipping';
  const freeShipping = Boolean(meta.free_shipping || isFreeShipOnly || p.free_shipping);
  const applicableIds = Array.isArray(meta.applicable_product_ids)
    ? meta.applicable_product_ids
    : Array.isArray(p.applicable_product_ids)
    ? p.applicable_product_ids
    : [];
  const scope = meta.shipping_scope || p.shipping_scope || (applicableIds.length > 0 ? 'specific_products' : 'all');

  return {
    ...p,
    discount_type: isFreeShipOnly ? 'free_shipping' : (meta.discount_type || p.discount_type),
    free_shipping: freeShipping,
    shipping_scope: scope,
    applicable_product_ids: applicableIds,
  };
}

// ==========================================
// 3. PROMO CODES / COUPONS API
// ==========================================
export async function getPromoCodes(): Promise<PromoCode[]> {
  const rules = await syncPromoShippingRulesFromDb();

  try {
    const { data, error } = await supabase
      .from('promo_codes')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      const mergedMap = new Map<string, PromoCode>();
      for (const row of data) {
        const merged = mergePromoWithShippingRule(row as PromoCode, rules);
        mergedMap.set(merged.code.toUpperCase().trim(), merged);
      }
      // Also include any promos stored in fallback_promo if DB insert failed
      for (const [codeKey, meta] of Object.entries(rules)) {
        if (meta?.fallback_promo && !mergedMap.has(codeKey)) {
          mergedMap.set(codeKey, mergePromoWithShippingRule(meta.fallback_promo, rules));
        }
      }
      const finalList = Array.from(mergedMap.values());
      syncPromoCodesAcrossStorage(finalList);
      return finalList;
    }
  } catch {
    // ignore
  }

  const localCached = getCache<PromoCode[]>(LOCAL_STORAGE_PROMOS_KEY, DEFAULT_PROMO_CODES);
  return localCached.map((p) => mergePromoWithShippingRule(p, rules));
}

export async function createPromoCode(promo: Partial<PromoCode>) {
  const code = (promo.code || `CODE${Date.now()}`).toUpperCase().trim();
  const minOrder = promo.min_order_amount !== undefined && promo.min_order_amount !== null ? Number(promo.min_order_amount) : 0;
  const maxCap = promo.max_discount_amount && Number(promo.max_discount_amount) > 0 ? Number(promo.max_discount_amount) : null;
  const discountType = (promo.discount_type || 'percentage') as 'percentage' | 'fixed' | 'free_shipping';
  const freeShipping = Boolean(promo.free_shipping || discountType === 'free_shipping');
  const applicableProductIds = Array.isArray(promo.applicable_product_ids)
    ? promo.applicable_product_ids.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const shippingScope: 'all' | 'specific_products' =
    promo.shipping_scope === 'specific_products' || applicableProductIds.length > 0 ? 'specific_products' : 'all';

  const dbPayload: any = {
    code,
    description: promo.description || (discountType === 'free_shipping' ? 'Free Shipping Coupon' : 'Promotional Discount'),
    discount_type: discountType,
    discount_value: discountType === 'free_shipping' ? 0 : (Number(promo.discount_value) || 0),
    min_order_amount: minOrder,
    max_discount_amount: maxCap,
    free_shipping: freeShipping,
    shipping_scope: shippingScope,
    applicable_product_ids: applicableProductIds,
    usage_limit: promo.usage_limit || null,
    usage_count: promo.usage_count || 0,
    is_active: promo.is_active !== false,
  };

  let assignedId: string | undefined = undefined;
  let insertedIntoDb = false;

  try {
    // Only pass id if it is a valid UUID, otherwise let Supabase generate UUID
    const insertData: any = { ...dbPayload };
    if (promo.id && isUUID(promo.id)) {
      insertData.id = promo.id;
    }
    const { data, error } = await supabase.from('promo_codes').insert([insertData]).select().single();
    if (!error && data) {
      assignedId = data.id;
      insertedIntoDb = true;
    } else if (error) {
      // Fallback for un-migrated promo_codes table (missing columns or CHECK constraint on discount_type)
      const compatPayload: any = {
        code,
        description: dbPayload.description,
        discount_type: discountType === 'free_shipping' ? 'fixed' : discountType,
        discount_value: dbPayload.discount_value,
        min_order_amount: minOrder,
        max_discount_amount: maxCap,
        usage_limit: promo.usage_limit || null,
        usage_count: promo.usage_count || 0,
        is_active: promo.is_active !== false,
      };
      if (promo.id && isUUID(promo.id)) compatPayload.id = promo.id;
      const retry = await supabase.from('promo_codes').insert([compatPayload]).select().single();
      if (!retry.error && retry.data) {
        assignedId = retry.data.id;
        insertedIntoDb = true;
      }
    }
  } catch (err) {
    console.warn('Supabase insert failed, using fallback ID', err);
  }

  const newPromo: PromoCode = {
    ...dbPayload,
    id: assignedId || `promo-${Date.now()}`,
    max_discount_amount: maxCap ?? undefined,
  };

  if (freeShipping || !insertedIntoDb) {
    await savePromoShippingRule(code, {
      discount_type: discountType,
      free_shipping: freeShipping,
      shipping_scope: shippingScope,
      applicable_product_ids: applicableProductIds,
      ...(!insertedIntoDb ? { fallback_promo: newPromo } : {}),
    });
  }

  const cached = getCache<PromoCode[]>(LOCAL_STORAGE_PROMOS_KEY, DEFAULT_PROMO_CODES);
  const filtered = cached.filter((p) => p.code !== newPromo.code && p.id !== newPromo.id);
  filtered.unshift(newPromo);
  syncPromoCodesAcrossStorage(filtered);

  return { success: true, data: newPromo };
}

export async function updatePromoCode(id: string, updates: Partial<PromoCode>) {
  const cached = getCache<PromoCode[]>(LOCAL_STORAGE_PROMOS_KEY, DEFAULT_PROMO_CODES);
  const existing = cached.find((p) => p.id === id || (updates.code && p.code === updates.code.toUpperCase().trim()));
  const merged = { ...existing, ...updates } as PromoCode;
  const code = (merged.code || '').toUpperCase().trim();
  const discountType = (merged.discount_type || 'percentage') as 'percentage' | 'fixed' | 'free_shipping';
  const freeShipping = Boolean(merged.free_shipping || discountType === 'free_shipping');
  const applicableProductIds = Array.isArray(merged.applicable_product_ids)
    ? merged.applicable_product_ids.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const shippingScope: 'all' | 'specific_products' =
    merged.shipping_scope === 'specific_products' || applicableProductIds.length > 0 ? 'specific_products' : 'all';

  const dbUpdates: any = { ...updates };
  delete dbUpdates.id;
  if (dbUpdates.code) {
    dbUpdates.code = dbUpdates.code.toUpperCase().trim();
  }
  if (dbUpdates.min_order_amount !== undefined) {
    dbUpdates.min_order_amount = Number(dbUpdates.min_order_amount) || 0;
  }
  if (dbUpdates.max_discount_amount !== undefined) {
    dbUpdates.max_discount_amount = dbUpdates.max_discount_amount && Number(dbUpdates.max_discount_amount) > 0 ? Number(dbUpdates.max_discount_amount) : null;
  }
  if (discountType === 'free_shipping') {
    dbUpdates.discount_value = 0;
  }

  let dbUpdated = false;
  try {
    let err: any = null;
    if (isUUID(id)) {
      const res = await supabase.from('promo_codes').update(dbUpdates).eq('id', id);
      err = res.error;
    } else if (code) {
      const res = await supabase.from('promo_codes').update(dbUpdates).eq('code', code);
      err = res.error;
    }
    if (!err) {
      dbUpdated = true;
    } else {
      const compatUpdates: any = { ...dbUpdates };
      if (compatUpdates.discount_type === 'free_shipping') compatUpdates.discount_type = 'fixed';
      delete compatUpdates.free_shipping;
      delete compatUpdates.shipping_scope;
      delete compatUpdates.applicable_product_ids;
      if (isUUID(id)) {
        const retry = await supabase.from('promo_codes').update(compatUpdates).eq('id', id);
        if (!retry.error) dbUpdated = true;
      } else if (code) {
        const retry = await supabase.from('promo_codes').update(compatUpdates).eq('code', code);
        if (!retry.error) dbUpdated = true;
      }
    }
  } catch (err) {
    console.warn('Supabase update failed', err);
  }

  if (code) {
    if (freeShipping) {
      await savePromoShippingRule(code, {
        discount_type: discountType,
        free_shipping: freeShipping,
        shipping_scope: shippingScope,
        applicable_product_ids: applicableProductIds,
        ...(!dbUpdated ? { fallback_promo: { ...merged, code, free_shipping: freeShipping, shipping_scope: shippingScope, applicable_product_ids: applicableProductIds } } : {}),
      });
    } else {
      await savePromoShippingRule(code, null);
    }
  }

  const idx = cached.findIndex((p) => p.id === id || (code && p.code === code));
  if (idx > -1) {
    cached[idx] = {
      ...cached[idx],
      ...updates,
      free_shipping: freeShipping,
      shipping_scope: shippingScope,
      applicable_product_ids: applicableProductIds,
      max_discount_amount: dbUpdates.max_discount_amount ?? cached[idx].max_discount_amount,
    };
    syncPromoCodesAcrossStorage(cached);
  }

  return { success: true };
}

export async function deletePromoCode(id: string) {
  const cached = getCache<PromoCode[]>(LOCAL_STORAGE_PROMOS_KEY, DEFAULT_PROMO_CODES);
  const target = cached.find((p) => p.id === id);

  try {
    if (isUUID(id)) {
      await supabase.from('promo_codes').delete().eq('id', id);
    } else if (target?.code) {
      await supabase.from('promo_codes').delete().eq('code', target.code);
    }
  } catch (err) {
    console.warn('Supabase delete failed', err);
  }

  if (target?.code) {
    await savePromoShippingRule(target.code, null);
  }

  const filtered = cached.filter((p) => p.id !== id);
  syncPromoCodesAcrossStorage(filtered);

  return { success: true };
}

export async function validatePromoCode(
  inputCode: string,
  subtotal: number
): Promise<{ valid: boolean; discount: number; promo?: PromoCode; message: string }> {
  const codeClean = inputCode.trim().toUpperCase();
  const allPromos = await getPromoCodes();

  const found = allPromos.find((p) => p.code === codeClean && p.is_active);

  if (!found) {
    return {
      valid: false,
      discount: 0,
      message: `Invalid or inactive coupon code "${inputCode}". Try WELCOME10, BACKTOSCHOOL, or KOSKOOL20`,
    };
  }

  const minOrder = Number(found.min_order_amount) || 0;
  if (minOrder > 0 && subtotal < minOrder) {
    return {
      valid: false,
      discount: 0,
      message: `Coupon "${found.code}" requires a minimum order of ₹${minOrder}. (Cart subtotal: ₹${subtotal})`,
    };
  }

  let calculatedDiscount = 0;
  if (found.discount_type === 'free_shipping') {
    calculatedDiscount = 0;
  } else if (found.discount_type === 'percentage') {
    calculatedDiscount = Math.round((subtotal * Number(found.discount_value)) / 100);
  } else {
    // Fixed amount (₹10, ₹20, ₹100, etc.)
    calculatedDiscount = Math.min(Number(found.discount_value), subtotal);
  }

  const maxCap = found.max_discount_amount && Number(found.max_discount_amount) > 0 ? Number(found.max_discount_amount) : null;
  if (maxCap !== null && calculatedDiscount > maxCap) {
    calculatedDiscount = maxCap;
  }
  calculatedDiscount = Math.max(0, Math.min(calculatedDiscount, subtotal));

  const freeShipNote = found.free_shipping || found.discount_type === 'free_shipping' ? ' + Free Shipping' : '';

  return {
    valid: true,
    discount: calculatedDiscount,
    promo: found,
    message:
      found.discount_type === 'free_shipping'
        ? `Coupon "${found.code}" applied: Free Shipping unlocked!`
        : `Coupon "${found.code}" applied: ${
            found.discount_type === 'percentage'
              ? `${found.discount_value}% Off`
              : `₹${found.discount_value} Flat Off`
          }${maxCap ? ` (Max Cap: ₹${maxCap})` : ''}${freeShipNote}!`,
  };
}

// ==========================================
// 4. PROMOTIONAL BANNERS API
// ==========================================
export async function getPromotionalBanners(): Promise<PromotionalBanner[]> {
  try {
    const cached = getCache<PromotionalBanner[]>(LOCAL_STORAGE_BANNERS_KEY, [...DEFAULT_BANNERS]);
    if (cached && cached.length > 0) {
      return [...cached].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
    }
  } catch {
    // ignore
  }

  return [...DEFAULT_BANNERS].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
}

export async function createPromotionalBanner(banner: Partial<PromotionalBanner>) {
  const newId = `ban-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const newBanner: PromotionalBanner = {
    id: newId,
    title: banner.title || 'Promotional Announcement',
    subtitle: banner.subtitle || '',
    badge: banner.badge || 'SPECIAL OFFER',
    image_url: banner.image_url || '/images/banners/hb1-desktop.jpg',
    primary_cta_text: banner.primary_cta_text || 'Shop Now',
    primary_cta_link: banner.primary_cta_link || '/collections/boys',
    secondary_cta_text: banner.secondary_cta_text || '',
    secondary_cta_link: banner.secondary_cta_link || '',
    display_order: Number(banner.display_order) || 1,
    is_active: banner.is_active !== false,
  };

  const current = getCache<PromotionalBanner[]>(LOCAL_STORAGE_BANNERS_KEY, [...DEFAULT_BANNERS]);
  const cached = [...current, newBanner];
  cached.sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
  setCache(LOCAL_STORAGE_BANNERS_KEY, cached);
  broadcastDataChange('banners');
  broadcastDataChange('promotional_banners');

  // Asynchronous non-blocking Supabase sync attempt
  try {
    Promise.resolve(supabase.from('promotional_banners').insert([newBanner])).catch(() => {});
  } catch {
    // ignore
  }

  return { success: true, data: newBanner };
}

export async function updatePromotionalBanner(id: string, updates: Partial<PromotionalBanner>) {
  const payload = {
    ...updates,
    ...(updates.display_order !== undefined ? { display_order: Number(updates.display_order) } : {}),
  };

  const current = getCache<PromotionalBanner[]>(LOCAL_STORAGE_BANNERS_KEY, [...DEFAULT_BANNERS]);
  const cached = current.map((b) => (b.id === id ? { ...b, ...payload } : b));
  cached.sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
  setCache(LOCAL_STORAGE_BANNERS_KEY, cached);
  broadcastDataChange('banners');
  broadcastDataChange('promotional_banners');

  try {
    Promise.resolve(supabase.from('promotional_banners').update(payload).eq('id', id)).catch(() => {});
  } catch {
    // ignore
  }

  return { success: true };
}

export async function reorderPromotionalBanners(reorderedList: { id: string; display_order: number }[]) {
  const current = getCache<PromotionalBanner[]>(LOCAL_STORAGE_BANNERS_KEY, [...DEFAULT_BANNERS]);
  const map = new Map(reorderedList.map((i) => [i.id, i.display_order]));
  const updated = current.map((b) => (map.has(b.id) ? { ...b, display_order: map.get(b.id)! } : b));
  updated.sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
  setCache(LOCAL_STORAGE_BANNERS_KEY, updated);
  broadcastDataChange('banners');
  broadcastDataChange('promotional_banners');

  try {
    for (const item of reorderedList) {
      Promise.resolve(supabase.from('promotional_banners').update({ display_order: item.display_order }).eq('id', item.id)).catch(() => {});
    }
  } catch {
    // ignore
  }

  return { success: true };
}

export async function deletePromotionalBanner(id: string) {
  const current = getCache<PromotionalBanner[]>(LOCAL_STORAGE_BANNERS_KEY, [...DEFAULT_BANNERS]);
  const filtered = current.filter((b) => b.id !== id);
  setCache(LOCAL_STORAGE_BANNERS_KEY, filtered);
  broadcastDataChange('banners');
  broadcastDataChange('promotional_banners');

  try {
    Promise.resolve(supabase.from('promotional_banners').delete().eq('id', id)).catch(() => {});
  } catch {
    // ignore
  }

  return { success: true };
}

// ==========================================
// 5. CUSTOMER ADDRESSES & PROFILES API
// ==========================================
export async function getCustomerAddresses(userId?: string): Promise<CustomerAddress[]> {
  const isGuest = !userId || userId === 'guest';
  if (isGuest) {
    return getCache<CustomerAddress[]>('koskool_guest_addresses', []);
  }

  const localKey = `koskool_addresses_${userId}`;

  // 1. Try dedicated customer_addresses table
  try {
    const { data, error } = await supabase
      .from('customer_addresses')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      setCache(localKey, data);
      return data;
    }
  } catch {
    // ignore
  }

  // 2. Try profiles.addresses JSONB column
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('addresses')
      .eq('id', userId)
      .single();

    if (!error && profile?.addresses && Array.isArray(profile.addresses) && profile.addresses.length > 0) {
      setCache(localKey, profile.addresses);
      return profile.addresses;
    }
  } catch {
    // ignore
  }

  // 3. Fallback to localStorage cache
  return getCache<CustomerAddress[]>(localKey, []);
}

export async function saveCustomerAddress(
  userId: string,
  addressData: Partial<CustomerAddress>
): Promise<{ success: boolean; address: CustomerAddress }> {
  const isGuest = !userId || userId === 'guest';
  const localKey = isGuest ? 'koskool_guest_addresses' : `koskool_addresses_${userId}`;
  const now = new Date().toISOString();
  const addressId = addressData.id || `addr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  const currentAddresses = await getCustomerAddresses(userId);

  // If new or updated address is set as default, unset other defaults
  const isDefault = Boolean(addressData.is_default) || currentAddresses.length === 0;

  const fullAddress: CustomerAddress = {
    id: addressId,
    user_id: isGuest ? 'guest' : userId,
    address_type: addressData.address_type || 'shipping',
    name: addressData.name || 'Student / Parent',
    phone: addressData.phone || '',
    house_flat: addressData.house_flat || '',
    street_area: addressData.street_area || '',
    landmark: addressData.landmark || '',
    city: addressData.city || 'Delhi',
    state: addressData.state || 'Delhi',
    pincode: addressData.pincode || '',
    country: addressData.country || 'India',
    latitude: addressData.latitude !== undefined ? addressData.latitude : null,
    longitude: addressData.longitude !== undefined ? addressData.longitude : null,
    formatted_address: addressData.formatted_address || '',
    is_default: isDefault,
    created_at: addressData.created_at || now,
    updated_at: now,
  };

  let updatedList: CustomerAddress[];
  const existingIdx = currentAddresses.findIndex((a) => a.id === addressId);
  if (existingIdx > -1) {
    updatedList = currentAddresses.map((a, idx) => {
      if (idx === existingIdx) return fullAddress;
      if (isDefault) return { ...a, is_default: false };
      return a;
    });
  } else {
    updatedList = isDefault
      ? [fullAddress, ...currentAddresses.map((a) => ({ ...a, is_default: false }))]
      : [fullAddress, ...currentAddresses];
  }

  // Save to local cache immediately (in localStorage)
  setCache(localKey, updatedList);

  if (!isGuest) {
    // Attempt sync to Supabase customer_addresses table
    try {
      if (isDefault) {
        await supabase
          .from('customer_addresses')
          .update({ is_default: false })
          .eq('user_id', userId);
      }
      await supabase.from('customer_addresses').upsert([fullAddress], { onConflict: 'id' });
    } catch {
      // ignore
    }

    // Attempt sync to Supabase profiles.addresses JSONB column
    try {
      await supabase
        .from('profiles')
        .update({ addresses: updatedList, updated_at: now })
        .eq('id', userId);
    } catch {
      // ignore
    }
  }

  broadcastDataChange('addresses');
  return { success: true, address: fullAddress };
}

export async function deleteCustomerAddress(
  userId: string,
  addressId: string
): Promise<{ success: boolean }> {
  const isGuest = !userId || userId === 'guest';
  const localKey = isGuest ? 'koskool_guest_addresses' : `koskool_addresses_${userId}`;
  const currentAddresses = await getCustomerAddresses(userId);
  const remaining = currentAddresses.filter((a) => a.id !== addressId);

  // If deleted was default and there are remaining addresses, set the first one as default
  if (currentAddresses.find((a) => a.id === addressId)?.is_default && remaining.length > 0) {
    remaining[0].is_default = true;
  }

  setCache(localKey, remaining);

  if (!isGuest) {
    try {
      await supabase.from('customer_addresses').delete().eq('id', addressId).eq('user_id', userId);
    } catch {
      // ignore
    }

    try {
      await supabase
        .from('profiles')
        .update({ addresses: remaining, updated_at: new Date().toISOString() })
        .eq('id', userId);
    } catch {
      // ignore
    }
  }

  broadcastDataChange('addresses');
  return { success: true };
}

export async function setDefaultCustomerAddress(
  userId: string,
  addressId: string
): Promise<{ success: boolean }> {
  const isGuest = !userId || userId === 'guest';
  const localKey = isGuest ? 'koskool_guest_addresses' : `koskool_addresses_${userId}`;
  const currentAddresses = await getCustomerAddresses(userId);
  const updated = currentAddresses.map((a) => ({
    ...a,
    is_default: a.id === addressId,
  }));

  setCache(localKey, updated);

  if (!isGuest) {
    try {
      await supabase.from('customer_addresses').update({ is_default: false }).eq('user_id', userId);
      await supabase.from('customer_addresses').update({ is_default: true }).eq('id', addressId).eq('user_id', userId);
    } catch {
      // ignore
    }

    try {
      await supabase
        .from('profiles')
        .update({ addresses: updated, updated_at: new Date().toISOString() })
        .eq('id', userId);
    } catch {
      // ignore
    }
  }

  broadcastDataChange('addresses');
  return { success: true };
}

// ==========================================
// 6. ORDERS & DELIVERIES API
// ==========================================
function extractMissingColumnFromDbError(message?: string): string | null {
  if (!message) return null;
  const pgrstMatch = message.match(/Could not find the '([^']+)' column/i);
  if (pgrstMatch?.[1]) return pgrstMatch[1];
  const pgMatch = message.match(/column "([^"]+)" of relation "[^"]+" does not exist/i);
  if (pgMatch?.[1]) return pgMatch[1];
  const pgDotMatch = message.match(/column [a-zA-Z0-9_]+\.([a-zA-Z0-9_]+) does not exist/i);
  if (pgDotMatch?.[1]) return pgDotMatch[1];
  return null;
}

function enrichOrderMetadata(raw: any): Order {
  const notes = String(raw?.tracking_notes || '');
  const paymentMethod = String(raw?.payment_method || 'cod').toLowerCase();

  const extractedPaymentId =
    raw?.razorpay_payment_id ||
    notes.match(/Payment ID:\s*(pay_[A-Za-z0-9]+)/i)?.[1] ||
    undefined;

  const extractedRazorpayOrderId =
    raw?.razorpay_order_id ||
    notes.match(/Razorpay Order:\s*(order_[A-Za-z0-9]+)/i)?.[1] ||
    undefined;

  const isRazorpayPaid =
    paymentMethod === 'razorpay' ||
    Boolean(extractedPaymentId) ||
    /Payment verified via Razorpay/i.test(notes);

  const paymentStatus: 'Pending' | 'Paid' | 'Failed' =
    raw?.payment_status === 'Paid' || raw?.payment_status === 'Failed' || raw?.payment_status === 'Pending'
      ? raw.payment_status
      : isRazorpayPaid
      ? 'Paid'
      : 'Pending';

  const shippingAddr =
    raw?.shipping_address ||
    (raw?.delivery_address
      ? {
          name: raw.customer_name || 'Customer',
          phone: raw.customer_phone || '',
          street_area: raw.delivery_address || '',
          city: raw.city || 'Delhi',
          state: raw.state || 'Delhi',
          pincode: raw.pincode || '',
          country: 'India',
          latitude: raw.latitude ?? null,
          longitude: raw.longitude ?? null,
        }
      : undefined);

  return {
    ...raw,
    payment_method: raw?.payment_method || 'cod',
    payment_status: paymentStatus,
    razorpay_order_id: extractedRazorpayOrderId,
    razorpay_payment_id: extractedPaymentId,
    shipping_address: shippingAddr,
    billing_address: raw?.billing_address || shippingAddr,
    items: Array.isArray(raw?.items) ? raw.items : [],
  } as Order;
}

function normalizeStatusKey(status?: string): string {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'order placed') return 'pending';
  if (s === 'order confirmed') return 'confirmed';
  if (s === 'packed') return 'processing';
  if (s === 'picked up' || s === 'in transit') return 'shipped';
  return s;
}

function buildSyncedTrackingHistory(
  order: Order,
  dbTracking?: OrderTrackingUpdate[] | null,
  cachedOrder?: Order,
  shipmentHistory?: ShipmentTrackingHistoryItem[] | null
): OrderTrackingUpdate[] {
  const combined: OrderTrackingUpdate[] = [];
  const seen = new Set<string>();

  const pushUnique = (entry: OrderTrackingUpdate) => {
    const timeMs = new Date(entry.update_time || entry.created_at || Date.now()).getTime();
    const bucket = Number.isFinite(timeMs) ? Math.floor(timeMs / 1000) : 0;
    const key = `${normalizeStatusKey(entry.status)}|${bucket}|${(entry.notes || '').trim()}`;
    if (seen.has(key)) return;
    seen.add(key);
    combined.push(entry);
  };

  if (dbTracking && dbTracking.length > 0) {
    dbTracking.forEach(pushUnique);
  }

  if (shipmentHistory && shipmentHistory.length > 0) {
    shipmentHistory.forEach((sh) => {
      pushUnique({
        id: sh.id || `sh-${sh.event_time}`,
        order_id: order.id,
        status: (sh.status as OrderStatus) || order.status,
        courier_name: sh.delivery_provider || order.courier_name || '',
        tracking_id: sh.awb_number || order.tracking_id || '',
        notes:
          sh.instructions ||
          `${sh.raw_status || sh.status}${sh.status_location ? ` @ ${sh.status_location}` : ''}`,
        update_time: sh.event_time || sh.created_at || order.updated_at || order.created_at,
        created_at: sh.created_at || sh.event_time,
      });
    });
  }

  if (cachedOrder?.tracking_history && cachedOrder.tracking_history.length > 0) {
    cachedOrder.tracking_history.forEach(pushUnique);
  }

  if (order.tracking_history && order.tracking_history.length > 0) {
    order.tracking_history.forEach(pushUnique);
  }

  // Ensure initial Order Placed / Pending milestone is always present
  const hasInitialPending = combined.some((h) => normalizeStatusKey(h.status) === 'pending');
  if (!hasInitialPending && order.created_at) {
    const isRazorpay = String(order.payment_method || '').toLowerCase() === 'razorpay';
    pushUnique({
      id: `trk-init-${order.id}`,
      order_id: order.id,
      status: 'Pending',
      notes: isRazorpay
        ? `Order placed online via Razorpay${order.razorpay_payment_id ? ` (Payment ID: ${order.razorpay_payment_id})` : ''}.`
        : 'Order placed and received at Bawana facility.',
      update_time: order.created_at,
      created_at: order.created_at,
    });
  }

  // Synthesize Shipped milestone if shipped_at exists on the DB row
  if (
    order.shipped_at &&
    !combined.some((h) => ['shipped', 'out for delivery'].includes(normalizeStatusKey(h.status)))
  ) {
    pushUnique({
      id: `trk-shipped-${order.id}`,
      order_id: order.id,
      status: 'Shipped',
      courier_name: order.courier_name || order.delivery_provider || '',
      tracking_id: order.tracking_id || order.awb_number || '',
      notes: `Dispatched${order.courier_name ? ` via ${order.courier_name}` : ' from Bawana facility'}.`,
      update_time: order.shipped_at,
      created_at: order.shipped_at,
    });
  }

  // Synthesize Delivered milestone if delivered_at exists on the DB row
  if (
    order.delivered_at &&
    !combined.some((h) => normalizeStatusKey(h.status) === 'delivered')
  ) {
    pushUnique({
      id: `trk-delivered-${order.id}`,
      order_id: order.id,
      status: 'Delivered',
      courier_name: order.courier_name || order.delivery_provider || '',
      tracking_id: order.tracking_id || order.awb_number || '',
      notes: 'Order delivered to customer doorstep.',
      update_time: order.delivered_at,
      created_at: order.delivered_at,
    });
  }

  // Sort chronologically
  combined.sort(
    (a, b) =>
      new Date(a.update_time || a.created_at || 0).getTime() -
      new Date(b.update_time || b.created_at || 0).getTime()
  );

  // Ensure current order status & latest notes appear at the end if not represented
  const lastEntry = combined[combined.length - 1];
  const hasCurrentStatus =
    lastEntry &&
    normalizeStatusKey(lastEntry.status) === normalizeStatusKey(order.status) &&
    (!order.tracking_notes || lastEntry.notes === order.tracking_notes);

  if (!hasCurrentStatus && (order.status || order.tracking_notes)) {
    combined.push({
      id: `trk-current-${order.id}-${order.status}`,
      order_id: order.id,
      status: order.status,
      courier_name: order.courier_name || order.delivery_provider || '',
      tracking_id: order.tracking_id || order.awb_number || '',
      notes: order.tracking_notes || `Order status: ${order.status}`,
      update_time: order.updated_at || order.created_at,
      created_at: order.updated_at || order.created_at,
    });
  }

  return combined;
}

async function ensureProfileExistsForOrder(params: {
  userId: string;
  email: string;
  name: string;
  phone: string;
}) {
  if (!isUUID(params.userId)) return;
  try {
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', params.userId)
      .maybeSingle();

    if (!existing) {
      await supabase.from('profiles').insert([
        {
          id: params.userId,
          auth_user_id: params.userId,
          email: params.email,
          name: params.name,
          phone: params.phone,
          role: 'customer',
        },
      ]);
    }
  } catch {
    // Non-blocking: handled by order insert fallback if needed
  }
}

async function insertOrderRowToSupabase(order: Order): Promise<{
  data: any | null;
  error: string | null;
}> {
  const validUserId = isUUID(order.user_id || undefined) ? order.user_id! : null;
  if (validUserId) {
    await ensureProfileExistsForOrder({
      userId: validUserId,
      email: order.customer_email,
      name: order.customer_name,
      phone: order.customer_phone,
    });
  }

  const candidatePayload: Record<string, any> = {
    order_number: order.order_number,
    user_id: validUserId,
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    customer_phone: order.customer_phone,
    delivery_address: order.delivery_address,
    shipping_address: order.shipping_address,
    billing_address: order.billing_address,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    latitude: order.latitude ?? null,
    longitude: order.longitude ?? null,
    items: order.items,
    subtotal: order.subtotal,
    discount_amount: order.discount_amount,
    promo_code: order.promo_code || null,
    shipping_cost: order.shipping_cost,
    total_amount: order.total_amount,
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    ...(order.razorpay_order_id ? { razorpay_order_id: order.razorpay_order_id } : {}),
    ...(order.razorpay_payment_id ? { razorpay_payment_id: order.razorpay_payment_id } : {}),
    status: order.status,
    tracking_notes: order.tracking_notes,
    ...(order.delivery_provider ? { delivery_provider: order.delivery_provider } : {}),
    ...(order.shipment_status ? { shipment_status: order.shipment_status } : {}),
  };

  let lastError: string | null = null;
  let clearedUserIdFallback = false;

  for (let attempt = 0; attempt < 16; attempt++) {
    const { data, error } = await supabase
      .from('orders')
      .insert([candidatePayload])
      .select()
      .single();

    if (!error && data) {
      return { data, error: null };
    }

    lastError = error?.message || 'Orders insert failed';
    const missingCol = extractMissingColumnFromDbError(lastError);
    if (missingCol && Object.prototype.hasOwnProperty.call(candidatePayload, missingCol)) {
      delete candidatePayload[missingCol];
      continue;
    }

    // Handle FK violation (profiles row missing) or RLS mismatch on user_id
    if (
      !clearedUserIdFallback &&
      candidatePayload.user_id &&
      (error?.code === '23503' || error?.code === '42501' || /foreign key|row-level security/i.test(lastError))
    ) {
      clearedUserIdFallback = true;
      candidatePayload.user_id = null;
      continue;
    }

    // Final minimal fallback removing all optional extended columns at once
    const optionalCols = [
      'razorpay_order_id',
      'razorpay_payment_id',
      'payment_status',
      'shipping_address',
      'billing_address',
      'latitude',
      'longitude',
      'delivery_provider',
      'shipment_status',
    ];
    let removedAny = false;
    for (const col of optionalCols) {
      if (Object.prototype.hasOwnProperty.call(candidatePayload, col)) {
        delete candidatePayload[col];
        removedAny = true;
      }
    }
    if (removedAny) continue;

    break;
  }

  return { data: null, error: lastError };
}

// Track whether optional legacy order_tracking_updates table exists to prevent repeat 404 console noise
let orderTrackingUpdatesAvailable: boolean | null = null;

function markTrackingUpdatesTableIfMissing(error: any): boolean {
  if (!error) return false;
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  if (code === 'PGRST205' || /could not find the table/i.test(msg)) {
    orderTrackingUpdatesAvailable = false;
    return true;
  }
  return false;
}

export async function getOrders(params?: {
  userId?: string;
  isGuest?: boolean;
  status?: string;
  search?: string;
}): Promise<Order[]> {
  const isGuest = params?.isGuest || params?.userId === 'guest';

  // If fetching for guest, return locally saved guest orders (merged with any admin updates in main cache)
  if (isGuest) {
    const mainCache = getCache<Order[]>(LOCAL_STORAGE_ORDERS_KEY, []);
    let guestOrders = getCache<Order[]>('koskool_guest_orders', []).map((g) => {
      const match = mainCache.find((m) => m.id === g.id || m.order_number === g.order_number);
      const merged =
        match && new Date(match.updated_at || 0).getTime() >= new Date(g.updated_at || 0).getTime()
          ? { ...g, ...match }
          : g;
      return enrichOrderMetadata(merged);
    });
    if (params?.status && params.status !== 'all') {
      guestOrders = guestOrders.filter((o) => o.status === params.status);
    }
    if (params?.search && params.search.trim()) {
      const term = params.search.toLowerCase();
      guestOrders = guestOrders.filter(
        (o) =>
          o.order_number.toLowerCase().includes(term) ||
          o.customer_name.toLowerCase().includes(term) ||
          o.customer_phone.includes(term)
      );
    }
    return guestOrders;
  }

  const prevCache = getCache<Order[]>(LOCAL_STORAGE_ORDERS_KEY, []);
  const requestedUserId = params?.userId;
  const hasValidUuidUserFilter = Boolean(requestedUserId && isUUID(requestedUserId));

  try {
    // Only query Supabase by user_id when userId is omitted (admin) or is a valid UUID
    if (!requestedUserId || hasValidUuidUserFilter) {
      let query = supabase.from('orders').select('*').order('created_at', { ascending: false });

      if (hasValidUuidUserFilter && requestedUserId) {
        query = query.eq('user_id', requestedUserId);
      }
      if (params?.status && params.status !== 'all') {
        query = query.eq('status', params.status);
      }
      if (params?.search && params.search.trim()) {
        const term = params.search.trim();
        query = query.or(
          `order_number.ilike.%${term}%,customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%,tracking_id.ilike.%${term}%`
        );
      }

      const { data, error } = await query;
      if (!error && data) {
        const orderIds = data.map((o: any) => o.id).filter(Boolean);
        const trackMap = new Map<string, OrderTrackingUpdate[]>();
        const shipMap = new Map<string, ShipmentTrackingHistoryItem[]>();

        if (orderIds.length > 0) {
          if (orderTrackingUpdatesAvailable !== false) {
            try {
              const { data: trackData, error: trackErr } = await supabase
                .from('order_tracking_updates')
                .select('*')
                .in('order_id', orderIds)
                .order('update_time', { ascending: true });

              if (!markTrackingUpdatesTableIfMissing(trackErr) && trackData && trackData.length > 0) {
                orderTrackingUpdatesAvailable = true;
                for (const tr of trackData) {
                  if (!trackMap.has(tr.order_id)) trackMap.set(tr.order_id, []);
                  trackMap.get(tr.order_id)!.push(tr);
                }
              }
            } catch {
              // ignore if order_tracking_updates table is not yet migrated
            }
          }

          try {
            const { data: shipHist } = await supabase
              .from('shipment_tracking_history')
              .select('id, order_id, awb_number, delivery_provider, status, raw_status, status_location, instructions, event_time, created_at')
              .in('order_id', orderIds)
              .order('event_time', { ascending: true });

            if (shipHist && shipHist.length > 0) {
              for (const sh of shipHist) {
                if (!shipMap.has(sh.order_id)) shipMap.set(sh.order_id, []);
                shipMap.get(sh.order_id)!.push(sh as ShipmentTrackingHistoryItem);
              }
            }
          } catch {
            // ignore if table not yet migrated
          }
        }

        const enrichedOrders: Order[] = data.map((rawRow: any) => {
          const enriched = enrichOrderMetadata(rawRow);
          const cachedOrder = prevCache.find(
            (c) => c.id === enriched.id || c.order_number === enriched.order_number
          );
          const dbHistory = trackMap.get(enriched.id) || [];
          const sHist = shipMap.get(enriched.id) || [];
          enriched.tracking_history = buildSyncedTrackingHistory(
            enriched,
            dbHistory,
            cachedOrder,
            sHist
          );
          if (sHist.length > 0) {
            enriched.shipment_history = sHist;
          }
          enriched._localOnly = false;
          return enriched;
        });

        // Preserve any unsynced local-only orders (so paid orders never disappear if DB was temporarily offline)
        const dbOrderNumbers = new Set(
          enrichedOrders.map((o) => String(o.order_number || '').toUpperCase())
        );
        const unsyncedLocalOrders = prevCache
          .filter(
            (c) =>
              c._localOnly &&
              !dbOrderNumbers.has(String(c.order_number || '').toUpperCase()) &&
              (!requestedUserId || c.user_id === requestedUserId)
          )
          .map(enrichOrderMetadata);

        let filteredUnsynced = unsyncedLocalOrders;
        if (params?.status && params.status !== 'all') {
          filteredUnsynced = filteredUnsynced.filter((o) => o.status === params.status);
        }
        if (params?.search && params.search.trim()) {
          const term = params.search.toLowerCase();
          filteredUnsynced = filteredUnsynced.filter(
            (o) =>
              o.order_number.toLowerCase().includes(term) ||
              o.customer_name.toLowerCase().includes(term) ||
              o.customer_phone.includes(term)
          );
        }

        const combinedResult = [...filteredUnsynced, ...enrichedOrders];

        // Keep cache merged rather than discarding other users' or unsynced entries
        if (!params?.status && !params?.search && !requestedUserId) {
          setCache(LOCAL_STORAGE_ORDERS_KEY, combinedResult);
        } else {
          const mergedCacheMap = new Map<string, Order>();
          prevCache.forEach((c) => {
            if (c._localOnly && !dbOrderNumbers.has(String(c.order_number || '').toUpperCase())) {
              mergedCacheMap.set(c.order_number, enrichOrderMetadata(c));
            }
          });
          enrichedOrders.forEach((o) => mergedCacheMap.set(o.order_number, o));
          if (!requestedUserId) {
            setCache(LOCAL_STORAGE_ORDERS_KEY, Array.from(mergedCacheMap.values()));
          } else {
            // Keep existing cache entries for other orders while updating current user's orders
            const existingOther = prevCache.filter(
              (c) => c.user_id !== requestedUserId && !dbOrderNumbers.has(String(c.order_number || '').toUpperCase())
            );
            setCache(LOCAL_STORAGE_ORDERS_KEY, [...combinedResult, ...existingOther]);
          }
        }

        return combinedResult;
      }
    }
  } catch {
    // ignore and fall back to local cache
  }

  let cached = prevCache.map(enrichOrderMetadata);
  if (requestedUserId) {
    cached = cached.filter((o) => o.user_id === requestedUserId);
  }
  if (params?.status && params.status !== 'all') {
    cached = cached.filter((o) => o.status === params.status);
  }
  if (params?.search && params.search.trim()) {
    const term = params.search.toLowerCase();
    cached = cached.filter(
      (o) =>
        o.order_number.toLowerCase().includes(term) ||
        o.customer_name.toLowerCase().includes(term) ||
        o.customer_phone.includes(term)
    );
  }

  return cached;
}

export async function getOrderByIdOrNumber(
  idOrNumber: string,
  userId?: string
): Promise<Order | null> {
  if (!idOrNumber) return null;
  const clean = idOrNumber.trim();

  // Try fetching from Supabase by UUID, order_number, or manual tracking_id / awb_number
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
    let data: any = null;
    let error: any = null;

    if (isUuid) {
      const res = await supabase.from('orders').select('*').eq('id', clean).maybeSingle();
      data = res.data;
      error = res.error;
    } else {
      const res = await supabase
        .from('orders')
        .select('*')
        .ilike('order_number', clean)
        .maybeSingle();
      data = res.data;
      error = res.error;

      if (!data && !error) {
        const trackRes = await supabase
          .from('orders')
          .select('*')
          .or(`tracking_id.ilike.${clean},awb_number.ilike.${clean}`)
          .limit(1)
          .maybeSingle();
        data = trackRes.data;
        error = trackRes.error;
      }
    }

    if (!error && data) {
      if (userId && data.user_id && data.user_id !== userId) {
        return null; // unauthorized access attempt
      }

      const enriched = enrichOrderMetadata(data);
      const cached = getCache<Order[]>(LOCAL_STORAGE_ORDERS_KEY, []);
      const cachedMatch = cached.find(
        (c) => c.id === enriched.id || c.order_number?.toUpperCase() === enriched.order_number?.toUpperCase()
      );

      let dbTracking: OrderTrackingUpdate[] | null = null;
      if (orderTrackingUpdatesAvailable !== false) {
        try {
          const { data: tracking, error: trackErr } = await supabase
            .from('order_tracking_updates')
            .select('*')
            .eq('order_id', enriched.id)
            .order('update_time', { ascending: true });
          if (!markTrackingUpdatesTableIfMissing(trackErr) && tracking && tracking.length > 0) {
            orderTrackingUpdatesAvailable = true;
            dbTracking = tracking;
          }
        } catch {
          // ignore if order_tracking_updates table is unavailable
        }
      }

      let shipHistData: ShipmentTrackingHistoryItem[] | null = null;
      try {
        const { data: shipHist } = await supabase
          .from('shipment_tracking_history')
          .select('id, order_id, awb_number, delivery_provider, status, raw_status, status_location, instructions, event_time, created_at')
          .eq('order_id', enriched.id)
          .order('event_time', { ascending: true });
        if (shipHist && shipHist.length > 0) {
          shipHistData = shipHist as ShipmentTrackingHistoryItem[];
          enriched.shipment_history = shipHistData;
        }
      } catch {
        // ignore if shipment_tracking_history table is unavailable
      }

      enriched.tracking_history = buildSyncedTrackingHistory(
        enriched,
        dbTracking,
        cachedMatch,
        shipHistData
      );
      enriched._localOnly = false;

      // Keep local cache in sync with latest Supabase state
      const updatedCache = [...cached];
      const cacheIdx = updatedCache.findIndex(
        (c) => c.id === enriched.id || c.order_number?.toUpperCase() === enriched.order_number?.toUpperCase()
      );
      if (cacheIdx > -1) {
        updatedCache[cacheIdx] = { ...updatedCache[cacheIdx], ...enriched };
      } else {
        updatedCache.unshift(enriched);
      }
      setCache(LOCAL_STORAGE_ORDERS_KEY, updatedCache);

      return enriched;
    }
  } catch {
    // ignore
  }

  // Fallback to cached orders
  const cached = getCache<Order[]>(LOCAL_STORAGE_ORDERS_KEY, DEFAULT_ORDERS);
  const found = cached.find(
    (o) =>
      o.id === clean ||
      o.order_number.toUpperCase() === clean.toUpperCase() ||
      (o.tracking_id && o.tracking_id.toUpperCase() === clean.toUpperCase()) ||
      (o.awb_number && o.awb_number.toUpperCase() === clean.toUpperCase())
  );

  if (found) {
    if (userId && found.user_id && found.user_id !== userId) {
      return null;
    }
    return enrichOrderMetadata(found);
  }

  // Fallback to guest orders
  const guestOrders = getCache<Order[]>('koskool_guest_orders', []);
  const guestFound = guestOrders.find(
    (o) =>
      o.id === clean ||
      o.order_number.toUpperCase() === clean.toUpperCase() ||
      (o.tracking_id && o.tracking_id.toUpperCase() === clean.toUpperCase())
  );
  if (guestFound) {
    return enrichOrderMetadata(guestFound);
  }

  return null;
}

export async function createOrder(
  orderPayload: Partial<Order>
): Promise<{ success: boolean; orderId: string; order: Order; syncedToDb?: boolean; error?: string }> {
  const orderNumber = `KS-${Math.floor(100000 + Math.random() * 900000)}`;
  const orderId = `ord-${Date.now()}`;
  const now = new Date().toISOString();

  const isRazorpay = String(orderPayload.payment_method || '').toLowerCase() === 'razorpay';
  const paymentStatus: 'Pending' | 'Paid' | 'Failed' =
    orderPayload.payment_status || (isRazorpay ? 'Paid' : orderPayload.payment_method === 'cod' ? 'Pending' : 'Paid');
  const initialStatus: OrderStatus =
    orderPayload.status || (isRazorpay && paymentStatus === 'Paid' ? 'Confirmed' : 'Pending');

  const paymentParts: string[] = [];
  if (orderPayload.razorpay_payment_id) {
    paymentParts.push(`Payment ID: ${orderPayload.razorpay_payment_id}`);
  }
  if (orderPayload.razorpay_order_id) {
    paymentParts.push(`Razorpay Order: ${orderPayload.razorpay_order_id}`);
  }

  const paymentNote = isRazorpay
    ? `Payment verified via Razorpay${paymentParts.length > 0 ? ` (${paymentParts.join(' | ')})` : ''}. `
    : '';

  const confirmedNote = isRazorpay
    ? `${paymentNote}Order confirmed and queued for manual packing & dispatch at Bawana facility.`
    : 'Order received and confirmed. Package queued for uniform quality inspection at Bawana facility.';

  const initialHistory: OrderTrackingUpdate[] = isRazorpay
    ? [
        {
          id: `trk-${Date.now()}-1`,
          order_id: orderId,
          status: 'Pending',
          notes: 'Order placed online via Razorpay checkout.',
          update_time: now,
          created_at: now,
        },
        {
          id: `trk-${Date.now()}-2`,
          order_id: orderId,
          status: 'Confirmed',
          notes: confirmedNote,
          update_time: now,
          created_at: now,
        },
      ]
    : [
        {
          id: `trk-${Date.now()}`,
          order_id: orderId,
          status: 'Pending',
          notes: confirmedNote,
          update_time: now,
          created_at: now,
        },
      ];

  // Build immutable snapshot of addresses
  const shippingSnap = orderPayload.shipping_address || {
    name: orderPayload.customer_name || 'Valued Parent',
    phone: orderPayload.customer_phone || '',
    street_area: orderPayload.delivery_address || 'Delivery Address',
    city: orderPayload.city || 'Delhi',
    state: orderPayload.state || 'Delhi',
    pincode: orderPayload.pincode || '110001',
    country: 'India',
    latitude: orderPayload.latitude || null,
    longitude: orderPayload.longitude || null,
  };

  const billingSnap = orderPayload.billing_address || shippingSnap;

  const newOrder: Order = {
    id: orderId,
    order_number: orderNumber,
    user_id: orderPayload.user_id || null,
    customer_name: orderPayload.customer_name || 'Valued Parent',
    customer_email: orderPayload.customer_email || 'parent@example.com',
    customer_phone: orderPayload.customer_phone || '+91 98000 00000',
    delivery_address: orderPayload.delivery_address || shippingSnap.street_area || 'Address',
    shipping_address: shippingSnap,
    billing_address: billingSnap,
    city: orderPayload.city || shippingSnap.city || 'Delhi',
    state: orderPayload.state || shippingSnap.state || 'Delhi',
    pincode: orderPayload.pincode || shippingSnap.pincode || '110001',
    latitude: orderPayload.latitude !== undefined ? orderPayload.latitude : (shippingSnap.latitude || null),
    longitude: orderPayload.longitude !== undefined ? orderPayload.longitude : (shippingSnap.longitude || null),
    items: orderPayload.items || [],
    subtotal: orderPayload.subtotal || 0,
    discount_amount: orderPayload.discount_amount || 0,
    promo_code: orderPayload.promo_code,
    shipping_cost: orderPayload.shipping_cost || 0,
    total_amount: orderPayload.total_amount || 0,
    payment_method: orderPayload.payment_method || 'cod',
    payment_status: paymentStatus,
    razorpay_order_id: orderPayload.razorpay_order_id,
    razorpay_payment_id: orderPayload.razorpay_payment_id,
    status: initialStatus,
    delivery_provider: orderPayload.delivery_provider || 'Manual Dispatch',
    shipment_status: isRazorpay ? 'Confirmed • Awaiting Dispatch' : 'Order Placed • Awaiting Dispatch',
    tracking_notes: confirmedNote,
    tracking_history: initialHistory,
    created_at: now,
    updated_at: now,
  };

  // 1. Insert order into Supabase orders table with automatic schema-safe fallback
  let syncedToDb = false;
  let dbError: string | undefined;

  try {
    const { data: insertedRow, error: insertErr } = await insertOrderRowToSupabase(newOrder);
    if (insertedRow && !insertErr) {
      syncedToDb = true;
      newOrder.id = insertedRow.id;
      newOrder.created_at = insertedRow.created_at || now;
      newOrder.updated_at = insertedRow.updated_at || now;
      newOrder._localOnly = false;
      initialHistory.forEach((h) => {
        h.order_id = insertedRow.id;
      });
    } else if (insertErr) {
      dbError = insertErr;
      newOrder._localOnly = true;
      console.error('Order Supabase insert error:', insertErr);
    }
  } catch (err: any) {
    dbError = err?.message || 'Order database insert error';
    newOrder._localOnly = true;
    console.warn('Order database insert error:', err);
  }

  // 2. Insert items into order_items table (only when DB order UUID exists)
  if (syncedToDb && isUUID(newOrder.id) && newOrder.items && newOrder.items.length > 0) {
    try {
      const orderItemsToInsert = newOrder.items.map((item) => ({
        order_id: newOrder.id,
        product_id: item.id,
        product_name: item.name,
        price: item.price,
        quantity: item.quantity,
        selected_size: item.selectedSize || '',
        selected_colour: item.selectedColour || '',
        image_url: item.image || '',
      }));
      await supabase.from('order_items').insert(orderItemsToInsert);
    } catch {
      // ignore if order_items table/RLS unavailable
    }

    // 3. Log initial tracking history into shipment_tracking_history (and legacy table only if present)
    try {
      await supabase.from('shipment_tracking_history').insert(
        initialHistory.map((h) => ({
          order_id: newOrder.id,
          awb_number: null,
          delivery_provider: newOrder.delivery_provider || 'Shiprocket',
          status: h.status,
          raw_status: h.status,
          status_location: 'Bawana Industrial Area, North West Delhi - 110039',
          instructions: h.notes,
          event_time: h.update_time,
        }))
      );
    } catch {
      // ignore if shipment_tracking_history unavailable
    }
    if (orderTrackingUpdatesAvailable !== false) {
      try {
        const { error: trkErr } = await supabase.from('order_tracking_updates').insert(
          initialHistory.map((h) => ({
            order_id: newOrder.id,
            status: h.status,
            notes: h.notes,
            update_time: h.update_time,
          }))
        );
        markTrackingUpdatesTableIfMissing(trkErr);
      } catch {
        // ignore if order_tracking_updates table not yet migrated
      }
    }
  }

  // 4. Zero-manual-intervention Shiprocket auto-fulfillment (Order -> Best Courier -> AWB -> Pickup)
  // Never blocks or rolls back the customer's placed order if Shiprocket isn't configured or temporarily errors.
  if (typeof window !== 'undefined' && !orderPayload.awb_number) {
    try {
      const srRes = await fetch('/api/shiprocket/auto-ship', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auto: true,
          orderId: newOrder.id,
          orderNumber: newOrder.order_number,
          orderDate: newOrder.created_at,
          customerName: newOrder.customer_name,
          customerEmail: newOrder.customer_email,
          customerPhone: newOrder.customer_phone,
          deliveryAddress: newOrder.delivery_address,
          address2: shippingSnap?.landmark || '',
          city: newOrder.city,
          state: newOrder.state,
          pincode: newOrder.pincode,
          paymentMethod: newOrder.payment_method,
          items: newOrder.items,
          subtotal: newOrder.subtotal,
          discountAmount: newOrder.discount_amount,
          shippingCost: newOrder.shipping_cost,
          totalAmount: newOrder.total_amount,
          promoCode: newOrder.promo_code,
        }),
      });
      const srJson = await srRes.json().catch(() => null);
      if (srRes.ok && srJson?.success && srJson?.data) {
        const d = srJson.data;
        newOrder.delivery_provider = 'Shiprocket';
        newOrder.courier_name = d.courierName || 'Shiprocket';
        if (d.shipmentId) newOrder.shipment_id = String(d.shipmentId);
        if (d.awbCode) {
          newOrder.awb_number = d.awbCode;
          newOrder.tracking_id = d.awbCode;
        }
        if (d.trackingUrl) newOrder.tracking_url = d.trackingUrl;
        if (d.estimatedDeliveryDate) newOrder.estimated_delivery_date = d.estimatedDeliveryDate;
        if (d.shipmentStatus) newOrder.shipment_status = d.shipmentStatus;
        if (d.mappedOrderStatus) newOrder.status = d.mappedOrderStatus;
        const autoNote = d.awbCode
          ? `Auto-shipped via Shiprocket (${d.courierName || 'Courier'}) • AWB: ${d.awbCode}${
              d.pickupScheduledDate ? ` • Pickup: ${d.pickupScheduledDate}` : ''
            }.`
          : `Shiprocket order created (Shipment ID: ${d.shipmentId || 'Pending'}).`;
        newOrder.tracking_notes = autoNote;
        newOrder.tracking_history = [
          ...(newOrder.tracking_history || []),
          {
            id: `trk-sr-${Date.now()}`,
            order_id: newOrder.id,
            status: newOrder.status,
            courier_name: newOrder.courier_name,
            tracking_id: newOrder.awb_number || newOrder.shipment_id,
            notes: autoNote,
            update_time: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
        ];
      }
    } catch (srErr) {
      console.warn('Shiprocket auto-ship skipped/deferred:', srErr);
    }
  }

  // Update local cache
  const cached = getCache<Order[]>(LOCAL_STORAGE_ORDERS_KEY, DEFAULT_ORDERS);
  cached.unshift(newOrder);
  setCache(LOCAL_STORAGE_ORDERS_KEY, cached);

  // If order was placed without a user_id, save into local guest orders storage
  if (!newOrder.user_id) {
    const guestOrders = getCache<Order[]>('koskool_guest_orders', []);
    guestOrders.unshift(newOrder);
    setCache('koskool_guest_orders', guestOrders);
  }

  broadcastDataChange('orders');

  return { success: true, orderId: orderNumber, order: newOrder, syncedToDb, error: dbError };
}

export async function addOrderTrackingUpdate(
  orderId: string,
  updateData: {
    status: OrderStatus;
    courier_name?: string;
    tracking_id?: string;
    notes?: string;
    update_time?: string;
    delivery_provider?: string;
    shipment_id?: string;
    awb_number?: string;
    shipment_status?: string;
    tracking_url?: string;
    estimated_delivery_date?: string;
    shipped_at?: string;
    delivered_at?: string;
    raw_status?: string;
    status_location?: string;
    payment_status?: 'Pending' | 'Paid' | 'Failed';
  }
): Promise<{ success: boolean; syncedToDb?: boolean; error?: string; trackingRecord?: OrderTrackingUpdate }> {
  const now = updateData.update_time || new Date().toISOString();
  const effectiveAwb = (updateData.awb_number || updateData.tracking_id || '').trim();
  const effectiveProvider = (updateData.delivery_provider || updateData.courier_name || '').trim();

  const trackingRecord: OrderTrackingUpdate = {
    id: `trk-${Date.now()}`,
    order_id: orderId,
    status: updateData.status,
    courier_name: effectiveProvider,
    tracking_id: effectiveAwb,
    notes: updateData.notes || `Status updated to ${updateData.status}`,
    update_time: now,
    created_at: now,
  };

  let syncedToDb = false;
  let dbErrorMsg: string | undefined;

  const isShippedStage = ['Shipped', 'Picked Up', 'In Transit', 'Out for Delivery'].includes(
    updateData.status
  );
  const isDeliveredStage = updateData.status === 'Delivered';

  const cachedListForLookup = getCache<Order[]>(LOCAL_STORAGE_ORDERS_KEY, DEFAULT_ORDERS);
  const cachedExisting = cachedListForLookup.find((o) => o.id === orderId || o.order_number === orderId);

  const resolvedShippedAt =
    updateData.shipped_at ||
    cachedExisting?.shipped_at ||
    (isShippedStage || isDeliveredStage ? now : undefined);
  const resolvedDeliveredAt =
    updateData.delivered_at ||
    cachedExisting?.delivered_at ||
    (isDeliveredStage ? now : undefined);

  // 1. Update orders table with schema-safe column fallback (never overwriting payment_status unless passed)
  if (isUUID(orderId)) {
    try {
      const candidateUpdates: Record<string, any> = {
        status: updateData.status,
        updated_at: now,
      };
      if (updateData.notes) candidateUpdates.tracking_notes = updateData.notes;
      if (effectiveAwb) {
        candidateUpdates.tracking_id = effectiveAwb;
        candidateUpdates.awb_number = effectiveAwb;
      }
      if (effectiveProvider) {
        candidateUpdates.courier_name = effectiveProvider;
        candidateUpdates.delivery_provider = effectiveProvider;
      }
      if (updateData.shipment_id !== undefined) candidateUpdates.shipment_id = updateData.shipment_id;
      if (updateData.shipment_status !== undefined) {
        candidateUpdates.shipment_status = updateData.shipment_status;
      } else {
        candidateUpdates.shipment_status = updateData.status;
      }
      if (updateData.tracking_url !== undefined) {
        candidateUpdates.tracking_url = updateData.tracking_url || null;
      }
      if (updateData.estimated_delivery_date !== undefined) {
        candidateUpdates.estimated_delivery_date = updateData.estimated_delivery_date || null;
      }
      if (resolvedShippedAt) candidateUpdates.shipped_at = resolvedShippedAt;
      if (resolvedDeliveredAt) candidateUpdates.delivered_at = resolvedDeliveredAt;
      if (updateData.payment_status !== undefined) {
        candidateUpdates.payment_status = updateData.payment_status;
      }

      for (let attempt = 0; attempt < 14; attempt++) {
        const { error: updErr } = await supabase
          .from('orders')
          .update(candidateUpdates)
          .eq('id', orderId);

        if (!updErr) {
          syncedToDb = true;
          dbErrorMsg = undefined;
          break;
        }

        dbErrorMsg = updErr.message;
        const missingCol = extractMissingColumnFromDbError(updErr.message);
        if (missingCol && Object.prototype.hasOwnProperty.call(candidateUpdates, missingCol)) {
          delete candidateUpdates[missingCol];
          continue;
        }

        // Core fallback if an unrecognized schema error occurs
        const coreUpdates: Record<string, any> = {
          status: updateData.status,
          updated_at: now,
        };
        if (updateData.notes) coreUpdates.tracking_notes = updateData.notes;
        const { error: coreErr } = await supabase
          .from('orders')
          .update(coreUpdates)
          .eq('id', orderId);
        if (!coreErr) {
          syncedToDb = true;
          dbErrorMsg = undefined;
        } else {
          dbErrorMsg = coreErr.message;
        }
        break;
      }
    } catch (err: any) {
      dbErrorMsg = err?.message || 'Orders update failed';
      console.warn('Orders update error:', err);
    }

    // 2. Insert into order_tracking_updates table (if table exists)
    try {
      const { error: trkErr } = await supabase.from('order_tracking_updates').insert([
        {
          order_id: orderId,
          status: updateData.status,
          courier_name: effectiveProvider || null,
          tracking_id: effectiveAwb || null,
          notes: updateData.notes || null,
          update_time: now,
        },
      ]);
      if (trkErr && trkErr.code !== 'PGRST205') {
        console.warn('Tracking history insert notice:', trkErr.message);
      }
    } catch {
      // ignore if order_tracking_updates table not yet migrated
    }

    // 2b. Log to shipment_tracking_history if table/RLS allows
    try {
      await supabase.from('shipment_tracking_history').insert([
        {
          order_id: orderId,
          awb_number: effectiveAwb || null,
          delivery_provider: effectiveProvider || 'Manual Dispatch',
          status: updateData.shipment_status || updateData.status,
          raw_status: updateData.raw_status || updateData.shipment_status || updateData.status,
          status_location: updateData.status_location || null,
          instructions: updateData.notes || null,
          event_time: now,
        },
      ]);
    } catch {
      // ignore if table/RLS unavailable
    }
  }

  // 3. Update local caches (both main orders cache and guest orders cache)
  const updateCacheList = (key: string, defaultVal: Order[]) => {
    const list = getCache<Order[]>(key, defaultVal);
    const idx = list.findIndex((o) => o.id === orderId || o.order_number === orderId);
    if (idx > -1) {
      const existingHistory = list[idx].tracking_history || [];
      list[idx] = {
        ...list[idx],
        status: updateData.status,
        tracking_id: effectiveAwb || list[idx].tracking_id,
        courier_name: effectiveProvider || list[idx].courier_name,
        tracking_notes: updateData.notes || list[idx].tracking_notes,
        delivery_provider: updateData.delivery_provider || effectiveProvider || list[idx].delivery_provider,
        shipment_id: updateData.shipment_id || list[idx].shipment_id,
        awb_number: updateData.awb_number || effectiveAwb || list[idx].awb_number,
        shipment_status: updateData.shipment_status || updateData.status || list[idx].shipment_status,
        tracking_url:
          updateData.tracking_url !== undefined ? updateData.tracking_url : list[idx].tracking_url,
        estimated_delivery_date:
          updateData.estimated_delivery_date !== undefined
            ? updateData.estimated_delivery_date
            : list[idx].estimated_delivery_date,
        shipped_at: resolvedShippedAt || list[idx].shipped_at,
        delivered_at: resolvedDeliveredAt || list[idx].delivered_at,
        payment_status: updateData.payment_status || list[idx].payment_status,
        updated_at: now,
        tracking_history: [...existingHistory, trackingRecord],
      };
      setCache(key, list);
    }
  };

  updateCacheList(LOCAL_STORAGE_ORDERS_KEY, DEFAULT_ORDERS);
  updateCacheList('koskool_guest_orders', []);

  broadcastDataChange('orders');
  return { success: true, syncedToDb, error: dbErrorMsg, trackingRecord };
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  notes?: string,
  courier_name?: string,
  tracking_id?: string
) {
  return addOrderTrackingUpdate(orderId, {
    status,
    notes,
    courier_name,
    tracking_id,
  });
}

// ==========================================
// 6. CUSTOMER INQUIRIES & QUOTATIONS API
// ==========================================
const APP_SETTINGS_INQUIRIES_KEY = 'customer_inquiries';

function generateInquiryUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isMissingInquiriesTableError(error: any): boolean {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

async function getInquiriesFromAppSettings(): Promise<CustomerInquiry[] | null> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', APP_SETTINGS_INQUIRIES_KEY)
      .maybeSingle();
    if (!error && data && Array.isArray(data.value)) {
      return data.value as CustomerInquiry[];
    }
    if (!error && !data) {
      return [];
    }
  } catch {
    // ignore
  }
  return null;
}

async function saveInquiriesToAppSettings(list: CustomerInquiry[]): Promise<boolean> {
  try {
    const { error } = await supabase.from('app_settings').upsert(
      {
        key: APP_SETTINGS_INQUIRIES_KEY,
        value: list,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );
    return !error;
  } catch {
    return false;
  }
}

function filterInquiriesList(
  list: CustomerInquiry[],
  params?: { status?: string; search?: string }
): CustomerInquiry[] {
  let filtered = [...list];
  if (params?.status && params.status !== 'all') {
    filtered = filtered.filter((i) => i.status === params.status);
  }
  if (params?.search && params.search.trim()) {
    const term = params.search.toLowerCase().trim();
    filtered = filtered.filter(
      (i) =>
        (i.customer_name && i.customer_name.toLowerCase().includes(term)) ||
        (i.email && i.email.toLowerCase().includes(term)) ||
        (i.phone && i.phone.toLowerCase().includes(term)) ||
        (i.subject && i.subject.toLowerCase().includes(term)) ||
        (i.inquiry_type && i.inquiry_type.toLowerCase().includes(term)) ||
        (i.message && i.message.toLowerCase().includes(term))
    );
  }
  return filtered.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function getInquiries(params?: { status?: string; search?: string }): Promise<CustomerInquiry[]> {
  let dbList: CustomerInquiry[] | null = null;

  try {
    const { data, error } = await supabase
      .from('inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      dbList = data as CustomerInquiry[];
    } else if (isMissingInquiriesTableError(error)) {
      dbList = await getInquiriesFromAppSettings();
    }
  } catch {
    // ignore
  }

  if (dbList !== null) {
    setCache(LOCAL_STORAGE_INQUIRIES_KEY, dbList);
    return filterInquiriesList(dbList, params);
  }

  const cached = getCache<CustomerInquiry[]>(LOCAL_STORAGE_INQUIRIES_KEY, DEFAULT_INQUIRIES);
  return filterInquiriesList(cached, params);
}

export async function createInquiry(payload: Partial<CustomerInquiry>) {
  const newInq: CustomerInquiry = {
    id: generateInquiryUuid(),
    customer_name: payload.customer_name || 'Website Visitor',
    email: payload.email || '',
    phone: payload.phone,
    inquiry_type: payload.inquiry_type || 'General',
    subject: payload.subject || 'Website Inquiry',
    message: payload.message || '',
    quotation_details: payload.quotation_details,
    is_read: false,
    status: 'Pending',
    created_at: new Date().toISOString(),
  };

  let syncedToDb = false;

  try {
    const { data, error } = await supabase
      .from('inquiries')
      .insert([newInq])
      .select()
      .single();

    if (!error && data) {
      syncedToDb = true;
      Object.assign(newInq, data);
    } else if (isMissingInquiriesTableError(error)) {
      const existing = (await getInquiriesFromAppSettings()) ?? [];
      const next = [newInq, ...existing.filter((item) => item.id !== newInq.id)];
      syncedToDb = await saveInquiriesToAppSettings(next);
    } else if (error) {
      console.warn('Supabase inquiries insert error:', error.message);
    }
  } catch (err) {
    console.warn('Supabase inquiries insert exception:', err);
  }

  const cached = getCache<CustomerInquiry[]>(LOCAL_STORAGE_INQUIRIES_KEY, DEFAULT_INQUIRIES);
  const nextCached = [newInq, ...cached.filter((item) => item.id !== newInq.id)];
  setCache(LOCAL_STORAGE_INQUIRIES_KEY, nextCached);
  broadcastDataChange('inquiries');

  return { success: true, syncedToDb, data: newInq };
}

export async function updateInquiry(id: string, updates: Partial<CustomerInquiry>) {
  let handledByDb = false;
  try {
    const { error } = await supabase.from('inquiries').update(updates).eq('id', id);
    if (!error) {
      handledByDb = true;
    } else if (isMissingInquiriesTableError(error)) {
      const existing = (await getInquiriesFromAppSettings()) ?? [];
      const next = existing.map((i) => (i.id === id ? { ...i, ...updates } : i));
      handledByDb = await saveInquiriesToAppSettings(next);
    }
  } catch {
    // ignore
  }

  const cached = getCache<CustomerInquiry[]>(LOCAL_STORAGE_INQUIRIES_KEY, DEFAULT_INQUIRIES);
  const idx = cached.findIndex((i) => i.id === id);
  if (idx > -1) {
    cached[idx] = { ...cached[idx], ...updates };
    setCache(LOCAL_STORAGE_INQUIRIES_KEY, cached);
  }
  broadcastDataChange('inquiries');

  return { success: true, syncedToDb: handledByDb };
}

export async function deleteInquiry(id: string) {
  let handledByDb = false;
  try {
    const { error } = await supabase.from('inquiries').delete().eq('id', id);
    if (!error) {
      handledByDb = true;
    } else if (isMissingInquiriesTableError(error)) {
      const existing = (await getInquiriesFromAppSettings()) ?? [];
      const next = existing.filter((i) => i.id !== id);
      handledByDb = await saveInquiriesToAppSettings(next);
    }
  } catch {
    // ignore
  }

  const cached = getCache<CustomerInquiry[]>(LOCAL_STORAGE_INQUIRIES_KEY, DEFAULT_INQUIRIES);
  const filtered = cached.filter((i) => i.id !== id);
  setCache(LOCAL_STORAGE_INQUIRIES_KEY, filtered);
  broadcastDataChange('inquiries');

  return { success: true, syncedToDb: handledByDb };
}

// ==========================================
// 7. DASHBOARD METRICS AGGREGATOR
// ==========================================
export async function getDashboardMetrics() {
  const [productsRes, categories, orders, inquiries, promos] = await Promise.all([
    getProducts({ limit: 1000 }),
    getCategories(),
    getOrders(),
    getInquiries(),
    getPromoCodes(),
  ]);

  const totalProducts = productsRes.total;
  const totalCategories = categories.length;
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) =>
    ['Pending', 'Order Placed', 'Confirmed', 'Order Confirmed'].includes(o.status)
  ).length;
  const totalInquiries = inquiries.length;
  const unreadInquiries = inquiries.filter((i) => !i.is_read).length;
  const activePromos = promos.filter((p) => p.is_active).length;

  const totalRevenue = orders.reduce((sum, o) => sum + (o.status !== 'Cancelled' ? o.total_amount : 0), 0);

  return {
    totalProducts,
    totalCategories,
    totalOrders,
    pendingOrders,
    totalInquiries,
    unreadInquiries,
    activePromos,
    totalRevenue,
    recentOrders: orders.slice(0, 5),
    recentProducts: productsRes.products.slice(0, 5),
  };
}

// ==========================================
// 8. HOMEPAGE & LAYOUT CUSTOMIZER API
// ==========================================

export interface HomepageSection {
  id: string;
  name: string;
  description: string;
  badge?: string;
  display_order: number;
  is_active: boolean;
}

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSection[] = [
  { id: 'hero', name: 'Hero Banner Slideshow', description: 'Primary carousel with official 2026 uniform slides & action CTA buttons', badge: 'Hero Top', display_order: 1, is_active: true },
  { id: 'shop_footwear', name: 'Shop By Footwear Carousel', description: 'Interactive carousel of footwear categories with starting prices', badge: 'Category Showcase', display_order: 2, is_active: true },
  { id: 'school_level', name: 'School Shoes & Customised Schools', description: 'Laces, Velcro, Knitting categories and particular school collections', badge: 'Categories', display_order: 3, is_active: true },
  { id: 'popular_picks', name: 'Popular School Picks', description: 'Interactive tabs with school footwear product cards', badge: 'Trending', display_order: 4, is_active: true },
  { id: 'featured_spotlight', name: 'Trending Spotlight Product', description: 'Full sticky product detail view with multi-image gallery & sizing', badge: 'Spotlight', display_order: 5, is_active: true },
  { id: 'banner_showcase', name: 'Collection Banners & Grid', description: 'Featured school footwear collection cards', badge: 'Banners', display_order: 6, is_active: true },
  { id: 'trust_reviews', name: 'School Trust & Reviews', description: 'Parent testimonials, verified school partner badges & metrics', badge: 'Social Proof', display_order: 7, is_active: true },
  { id: 'marquee', name: 'Announcement Ticker', description: 'Running school trust ticker & seasonal notices', badge: 'Ticker', display_order: 8, is_active: true },
];

export async function getHomepageSections(): Promise<HomepageSection[]> {
  // 1. Try Supabase first (source of truth — works across all devices)
  try {
    const { data, error } = await supabase
      .from('homepage_sections')
      .select('*')
      .order('display_order', { ascending: true });
    if (!error && data && data.length > 0) {
      const mapped: HomepageSection[] = data.map((row: any) => ({
        id: row.section_id,
        name: row.name,
        description: row.description,
        badge: row.badge,
        display_order: row.display_order,
        is_active: row.is_active,
      }));
      setCache(LOCAL_STORAGE_HOMEPAGE_SECTIONS_KEY, mapped);
      return mapped.filter(
        (s) => s.id !== 'school_bundles' && s.id !== 'explore_accessories' && s.id !== 'popular_bags'
      );
    }
  } catch (err) {
    console.warn('getHomepageSections Supabase fallback:', err);
  }
  // 2. Fallback to localStorage
  const sections = getCache<HomepageSection[]>(LOCAL_STORAGE_HOMEPAGE_SECTIONS_KEY, DEFAULT_HOMEPAGE_SECTIONS);
  return [...sections]
    .filter((sec) => sec.id !== 'school_bundles' && sec.id !== 'explore_accessories' && sec.id !== 'popular_bags')
    .sort((a, b) => a.display_order - b.display_order);
}

export async function saveHomepageSections(sections: HomepageSection[]) {
  // Upsert every section to Supabase
  try {
    const rows = sections.map((s) => ({
      section_id: s.id,
      name: s.name,
      description: s.description,
      badge: s.badge ?? null,
      display_order: s.display_order,
      is_active: s.is_active,
    }));
    await supabase.from('homepage_sections').upsert(rows, { onConflict: 'section_id' });
  } catch (err) {
    console.warn('saveHomepageSections Supabase error:', err);
  }
  setCache(LOCAL_STORAGE_HOMEPAGE_SECTIONS_KEY, sections);
  broadcastDataChange('sections');
  return { success: true };
}

export async function reorderHomepageSections(reorderedList: { id: string; display_order: number }[]) {
  const sections = await getHomepageSections();
  const map = new Map(reorderedList.map((i) => [i.id, i.display_order]));
  const updated = sections.map((s) => (map.has(s.id) ? { ...s, display_order: map.get(s.id)! } : s));
  updated.sort((a, b) => a.display_order - b.display_order);
  await saveHomepageSections(updated);
  return { success: true };
}

export async function updateHomepageSection(id: string, updates: Partial<HomepageSection>) {
  // Update in Supabase directly
  try {
    const dbUpdates: any = {};
    if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active;
    if (updates.display_order !== undefined) dbUpdates.display_order = updates.display_order;
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.description !== undefined) dbUpdates.description = updates.description;
    if (updates.badge !== undefined) dbUpdates.badge = updates.badge;
    await supabase.from('homepage_sections').update(dbUpdates).eq('section_id', id);
  } catch (err) {
    console.warn('updateHomepageSection Supabase error:', err);
  }
  // Also update localStorage cache
  const sections = await getHomepageSections();
  const idx = sections.findIndex((s) => s.id === id);
  if (idx > -1) {
    sections[idx] = { ...sections[idx], ...updates };
    setCache(LOCAL_STORAGE_HOMEPAGE_SECTIONS_KEY, sections);
  }
  broadcastDataChange('sections');
  return { success: true };
}

// ------------------------------------------
// 9. FOOTWEAR CAROUSEL CATEGORIES
// ------------------------------------------

export interface FootwearCategoryCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  tag: string;
  href: string;
  features: string[];
  startingPrice: string; // e.g. "₹499"
  display_order: number;
  is_active: boolean;
  show_on_homepage?: boolean;
}

export const DEFAULT_FOOTWEAR_CATEGORIES: FootwearCategoryCard[] = [
  {
    id: 'school-shoes',
    title: 'School Shoes',
    subtitle: 'Uniform-ready black & white formal shoes engineered with scuff-resistant leather and anti-skid grip.',
    image: '/images/products/school-shoes-black-dlx.jpg',
    tag: 'Morning Assembly Ready',
    href: '/collections/school-shoes',
    features: ['Velcro & Lace-Up', 'Cushioned Insoles', 'Scuff Resistant'],
    startingPrice: '₹499',
    display_order: 1,
    is_active: true,
    show_on_homepage: true,
  },
  {
    id: 'sports-shoes',
    title: 'PT & Sports Shoes',
    subtitle: 'All-white PT & athletic sneakers designed for playground speed, drill days, and physical training.',
    image: '/images/products/school-shoes-white-dlx.jpg',
    tag: 'PT & Games Approved',
    href: '/collections/sports-shoes',
    features: ['Honeycomb Air-Mesh', 'Non-Marking Soles', 'EVA Cushioning'],
    startingPrice: '₹549',
    display_order: 2,
    is_active: true,
    show_on_homepage: true,
  },
  {
    id: 'fabric-shoes',
    title: 'Fabric & Canvas Shoes',
    subtitle: 'Pure cotton vulcanized canvas shoes built for drill exercises, march pasts, and summer breathability.',
    image: '/images/products/school-shoes-black-dlx.jpg',
    tag: 'Drill & Summer Comfort',
    href: '/collections/fabric-shoes',
    features: ['Washable Canvas', 'Flexible Gum Sole', 'Cool Airflow'],
    startingPrice: '₹399',
    display_order: 3,
    is_active: true,
    show_on_homepage: true,
  },
  {
    id: 'girls-ballerinas',
    title: 'Girls Uniform Ballerinas',
    subtitle: 'Classic Mary Jane slip-ons with secure buckle/velcro straps and memory foam footbed for all-day comfort.',
    image: '/images/products/school-shoes-black-dlx.jpg',
    tag: 'Girls Daily Assembly',
    href: '/collections/girls',
    features: ['Padded Collar', 'Arch Support', 'Non-Slip Sole'],
    startingPrice: '₹449',
    display_order: 4,
    is_active: true,
    show_on_homepage: true,
  },
  {
    id: 'velcro-school-shoes',
    title: 'Velcro School Shoes',
    subtitle: 'Super lightweight self-fastening velcro shoes designed for quick everyday school wear.',
    image: '/images/products/school-shoes-black-dlx.jpg',
    tag: 'Easy Strap',
    href: '/collections/velcro',
    features: ['Dual Velcro', 'Lightweight Design', 'Toe Protection'],
    startingPrice: '₹359',
    display_order: 5,
    is_active: false,
    show_on_homepage: false,
  },
];

export async function getFootwearCategories(): Promise<FootwearCategoryCard[]> {
  // 1. Try Supabase first (source of truth — works across all devices)
  try {
    const { data, error } = await supabase
      .from('footwear_categories')
      .select('*')
      .order('display_order', { ascending: true });
    if (!error && data && data.length > 0) {
      const mapped: FootwearCategoryCard[] = data
        .filter((row: any) => !/(accessor|bag|backpack)/i.test(String(row.category_id || '') + String(row.href || '')))
        .map((row: any) => ({
          id: row.category_id,
          title: String(row.title || '').replace(/school\s+uniform\s+shoes/gi, 'School Shoes'),
          subtitle: row.subtitle,
          image: row.image,
          tag: row.tag,
          href: row.href,
          features: row.features || [],
          startingPrice: row.starting_price,
          display_order: row.display_order,
          is_active: row.is_active,
          show_on_homepage: row.show_on_homepage,
        }));
      setCache(LOCAL_STORAGE_FOOTWEAR_CATEGORIES_KEY, mapped);
      return mapped;
    }
  } catch (err) {
    console.warn('getFootwearCategories Supabase fallback:', err);
  }
  // 2. Fallback to localStorage
  const items = getCache<FootwearCategoryCard[]>(LOCAL_STORAGE_FOOTWEAR_CATEGORIES_KEY, DEFAULT_FOOTWEAR_CATEGORIES);
  return [...items].sort((a, b) => a.display_order - b.display_order);
}

export async function saveFootwearCategories(items: FootwearCategoryCard[]) {
  // Upsert all items to Supabase
  try {
    const rows = items.map((c) => ({
      category_id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      image: c.image,
      tag: c.tag,
      href: c.href,
      features: c.features,
      starting_price: c.startingPrice,
      display_order: c.display_order,
      is_active: c.is_active,
      show_on_homepage: c.show_on_homepage !== false,
    }));
    await supabase.from('footwear_categories').upsert(rows, { onConflict: 'category_id' });
  } catch (err) {
    console.warn('saveFootwearCategories Supabase error:', err);
  }
  setCache(LOCAL_STORAGE_FOOTWEAR_CATEGORIES_KEY, items);
  broadcastDataChange('footwear_categories');
  return { success: true };
}

export async function createFootwearCategory(card: Partial<FootwearCategoryCard>) {
  const items = await getFootwearCategories();
  const newCard: FootwearCategoryCard = {
    id: card.id || `footwear-cat-${Date.now()}`,
    title: card.title || 'New Footwear Category',
    subtitle: card.subtitle || 'Premium footwear engineered for student comfort.',
    image: card.image || '/images/products/school-shoes-black-dlx.jpg',
    tag: card.tag || 'Popular Choice',
    href: card.href || '/collections/school-shoes',
    features: card.features || ['Cushioned Insole', 'Anti-Slip Sole'],
    startingPrice: card.startingPrice || '₹499',
    display_order: card.display_order || (items.length + 1),
    is_active: card.is_active !== undefined ? card.is_active : true,
    show_on_homepage: card.show_on_homepage !== undefined ? card.show_on_homepage : true,
  };
  items.push(newCard);
  await saveFootwearCategories(items);
  return { success: true, data: newCard };
}

export async function deleteFootwearCategory(id: string) {
  const items = await getFootwearCategories();
  const filtered = items.filter((c) => c.id !== id);
  await saveFootwearCategories(filtered);
  return { success: true };
}

export async function toggleFootwearCategoryHomepage(id: string) {
  const items = await getFootwearCategories();
  const idx = items.findIndex((c) => c.id === id);
  if (idx > -1) {
    const current = items[idx].show_on_homepage !== false && items[idx].is_active !== false;
    items[idx].show_on_homepage = !current;
    items[idx].is_active = !current;
    await saveFootwearCategories(items);
    return { success: true, is_active: !current };
  }
  return { success: false };
}

export async function updateFootwearCategory(id: string, updates: Partial<FootwearCategoryCard>) {
  // Update in Supabase directly
  try {
    const dbUpdates: any = {};
    if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active;
    if (updates.show_on_homepage !== undefined) dbUpdates.show_on_homepage = updates.show_on_homepage;
    if (updates.display_order !== undefined) dbUpdates.display_order = updates.display_order;
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.subtitle !== undefined) dbUpdates.subtitle = updates.subtitle;
    if (updates.image !== undefined) dbUpdates.image = updates.image;
    if (updates.tag !== undefined) dbUpdates.tag = updates.tag;
    if (updates.href !== undefined) dbUpdates.href = updates.href;
    if (updates.features !== undefined) dbUpdates.features = updates.features;
    if (updates.startingPrice !== undefined) dbUpdates.starting_price = updates.startingPrice;
    await supabase.from('footwear_categories').update(dbUpdates).eq('category_id', id);
  } catch (err) {
    console.warn('updateFootwearCategory Supabase error:', err);
  }
  // Also update localStorage cache
  const items = await getFootwearCategories();
  const idx = items.findIndex((i) => i.id === id);
  if (idx > -1) {
    items[idx] = { ...items[idx], ...updates };
    setCache(LOCAL_STORAGE_FOOTWEAR_CATEGORIES_KEY, items);
  }
  broadcastDataChange('footwear_categories');
  return { success: true };
}

export async function reorderFootwearCategories(reorderedList: { id: string; display_order: number }[]) {
  const items = await getFootwearCategories();
  const map = new Map(reorderedList.map((i) => [i.id, i.display_order]));
  const updated = items.map((c) => (map.has(c.id) ? { ...c, display_order: map.get(c.id)! } : c));
  updated.sort((a, b) => a.display_order - b.display_order);
  await saveFootwearCategories(updated);
  return { success: true };
}

// ------------------------------------------
// 10. HERO SLIDES MANAGER
// ------------------------------------------

export interface HeroSlide {
  id: number | string;
  desktopImage: string;
  mobileImage: string;
  badge: string;
  title: string;
  subtitle: string;
  primaryCtaText: string;
  primaryCtaLink: string;
  secondaryCtaText: string;
  secondaryCtaLink: string;
  tertiaryCtaText: string;
  tertiaryCtaLink: string;
  display_order: number;
  is_active: boolean;
}

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    desktopImage: '/images/banners/hb1-desktop.jpg?v=20261231',
    mobileImage: '/images/banners/hb1-mobile.jpg?v=20261231',
    badge: 'KOSKOOL OFFICIAL',
    title: 'Ready for Every School Day',
    subtitle: 'Complete uniform footwear and school essentials built for comfort from morning assembly to last bell.',
    primaryCtaText: 'Shop School Shoes',
    primaryCtaLink: '/collections/school-shoes',
    secondaryCtaText: 'Shop Boys',
    secondaryCtaLink: '/collections/boys',
    tertiaryCtaText: 'Shop Girls',
    tertiaryCtaLink: '/collections/girls',
    display_order: 1,
    is_active: true,
  },
  {
    id: 2,
    desktopImage: '/images/banners/hb2-desktop.jpg',
    mobileImage: '/images/banners/hb2-mobile.jpg',
    badge: 'ALL-DAY COMFORT',
    title: 'Step Into Confidence Together',
    subtitle: 'Lightweight, durable black school shoes engineered for active students across every grade.',
    primaryCtaText: 'Shop Boys',
    primaryCtaLink: '/collections/boys',
    secondaryCtaText: 'Shop Girls',
    secondaryCtaLink: '/collections/girls',
    tertiaryCtaText: 'All Footwear',
    tertiaryCtaLink: '/collections/school-shoes',
    display_order: 2,
    is_active: true,
  },
  {
    id: 3,
    desktopImage: '/images/banners/hb3-desktop.jpg',
    mobileImage: '/images/banners/hb3-mobile.jpg',
    badge: 'BACK TO SCHOOL',
    title: 'From School Bus to Classroom',
    subtitle: 'Anti-skid soles and cushioned support made for busy school mornings and playground play.',
    primaryCtaText: 'Explore Collection',
    primaryCtaLink: '/collections/school-shoes',
    secondaryCtaText: 'Laces',
    secondaryCtaLink: '/collections/laces',
    tertiaryCtaText: 'Velcro',
    tertiaryCtaLink: '/collections/velcro',
    display_order: 3,
    is_active: true,
  },
  {
    id: 4,
    desktopImage: '/images/banners/hb4-desktop.jpg',
    mobileImage: '/images/banners/hb4-mobile.jpg',
    badge: 'CUSTOMISED SCHOOLS',
    title: 'Approved by Students & Parents',
    subtitle: 'Uniform-compliant school footwear available in sizes 7C through 10.',
    primaryCtaText: 'Shop Now',
    primaryCtaLink: '/collections/school-shoes',
    secondaryCtaText: 'Customised',
    secondaryCtaLink: '/collections/customised',
    tertiaryCtaText: 'Knitting',
    tertiaryCtaLink: '/collections/knitting',
    display_order: 4,
    is_active: true,
  },
  {
    id: 5,
    desktopImage: '/images/banners/hb5-desktop.jpg',
    mobileImage: '/images/banners/hb5-mobile.jpg',
    badge: 'CLASSROOM READY',
    title: 'Built for Everyday Comfort',
    subtitle: 'Easy-wear school shoes designed for comfort, grip, and everyday classroom adventures.',
    primaryCtaText: 'Shop Velcro',
    primaryCtaLink: '/collections/velcro',
    secondaryCtaText: 'School Shoes',
    secondaryCtaLink: '/collections/school-shoes',
    tertiaryCtaText: 'Knitting',
    tertiaryCtaLink: '/collections/knitting',
    display_order: 5,
    is_active: true,
  },
];

const LEGACY_WING_TEXT_RE = /\b(kindergarten|kinder|middle\s*wing|senior\s*wing|senior\s*&\s*middle\s*wing|school\s*uniform\s*shoes?)\b/i;
const LEGACY_WING_LINK_RE = /\/collections\/(kindergarten|middle-wing|senior-wing|[a-z0-9-]*(accessor|bag|backpack)[a-z0-9-]*)\b/i;
const LEGACY_NON_SHOE_TEXT_RE = /\b(accessories|accessory|bags?|backpacks?)\b/i;

const BANNER_VERSION_MAP: Record<string, string> = {
  '/images/banners/hb1-desktop.jpg': '/images/banners/hb1-desktop.jpg?v=20261231',
  '/images/banners/hb1-mobile.jpg': '/images/banners/hb1-mobile.jpg?v=20261231',
};

function applyBannerVersion(url?: string): string {
  if (!url) return '';
  const cleanUrl = url.split('?')[0];
  return BANNER_VERSION_MAP[cleanUrl] || url;
}

function sanitizeHeroSlide(slide: HeroSlide): HeroSlide {
  const isLegacyRef = (text?: string, link?: string) =>
    LEGACY_WING_TEXT_RE.test(text || '') ||
    LEGACY_NON_SHOE_TEXT_RE.test(text || '') ||
    LEGACY_WING_LINK_RE.test(link || '');

  const primaryLegacy = isLegacyRef(slide.primaryCtaText, slide.primaryCtaLink);
  const secondaryLegacy = isLegacyRef(slide.secondaryCtaText, slide.secondaryCtaLink);
  const tertiaryLegacy = isLegacyRef(slide.tertiaryCtaText, slide.tertiaryCtaLink);

  return {
    ...slide,
    desktopImage: applyBannerVersion(slide.desktopImage),
    mobileImage: applyBannerVersion(slide.mobileImage),
    badge: LEGACY_WING_TEXT_RE.test(slide.badge || '') ? 'CUSTOMISED SCHOOLS' : slide.badge,
    title: LEGACY_WING_TEXT_RE.test(slide.title || '') ? 'Built for Everyday Comfort' : slide.title,
    subtitle: LEGACY_WING_TEXT_RE.test(slide.subtitle || '')
      ? 'Uniform-compliant school footwear designed for comfort, grip, and daily school wear.'
      : slide.subtitle,
    primaryCtaText: primaryLegacy ? 'Explore Collection' : slide.primaryCtaText,
    primaryCtaLink: primaryLegacy ? '/collections/all' : slide.primaryCtaLink,
    secondaryCtaText: secondaryLegacy ? '' : slide.secondaryCtaText,
    secondaryCtaLink: secondaryLegacy ? '' : slide.secondaryCtaLink,
    tertiaryCtaText: tertiaryLegacy ? '' : slide.tertiaryCtaText,
    tertiaryCtaLink: tertiaryLegacy ? '' : slide.tertiaryCtaLink,
  };
}

export async function getHeroSlides(): Promise<HeroSlide[]> {
  // 1. Try Supabase app_settings (universal cloud sync — works across all devices)
  try {
    const { data: settingData, error: settingError } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'hero_slides')
      .maybeSingle();

    if (!settingError && settingData?.value && Array.isArray(settingData.value) && settingData.value.length > 0) {
      const slides = (settingData.value as HeroSlide[]).map(sanitizeHeroSlide);
      setCache(LOCAL_STORAGE_HERO_SLIDES_KEY, slides);
      return [...slides].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
    }
  } catch (err) {
    console.warn('getHeroSlides Supabase fallback:', err);
  }

  // 2. Fallback to localStorage
  const slides = getCache<HeroSlide[]>(LOCAL_STORAGE_HERO_SLIDES_KEY, DEFAULT_HERO_SLIDES).map(sanitizeHeroSlide);
  return [...slides].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
}

export async function saveHeroSlides(slides: HeroSlide[]) {
  const cleanSlides = slides.map(sanitizeHeroSlide);
  // 1. Persist directly to Supabase app_settings (key: 'hero_slides')
  try {
    await supabase.from('app_settings').upsert(
      { key: 'hero_slides', value: cleanSlides, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.warn('saveHeroSlides Supabase app_settings error:', err);
  }

  // 2. Keep local cache updated & broadcast changes
  setCache(LOCAL_STORAGE_HERO_SLIDES_KEY, cleanSlides);
  broadcastDataChange('hero_slides');
  return { success: true };
}

export async function createHeroSlide(slide: Partial<HeroSlide>) {
  const slides = await getHeroSlides();
  const nextOrder = slides.length > 0 ? Math.max(...slides.map((s) => Number(s.display_order) || 0)) + 1 : 1;
  const newSlide: HeroSlide = {
    id: Date.now(),
    badge: slide.badge || 'OFFICIAL 2026',
    title: slide.title || 'New Highlight Banner',
    subtitle: slide.subtitle || 'Shop student uniform and footwear collections with instant home delivery.',
    desktopImage: slide.desktopImage || '/images/banners/hb1-desktop.jpg',
    mobileImage: slide.mobileImage || slide.desktopImage || '/images/banners/hb1-mobile.jpg',
    primaryCtaText: slide.primaryCtaText || 'Explore Now',
    primaryCtaLink: slide.primaryCtaLink || '/collections/boys',
    secondaryCtaText: slide.secondaryCtaText || 'Shop Collection',
    secondaryCtaLink: slide.secondaryCtaLink || '/collections/girls',
    tertiaryCtaText: slide.tertiaryCtaText || '',
    tertiaryCtaLink: slide.tertiaryCtaLink || '',
    display_order: slide.display_order || nextOrder,
    is_active: slide.is_active !== false,
  };
  slides.push(newSlide);
  await saveHeroSlides(slides);
  return { success: true, data: newSlide };
}

export async function updateHeroSlide(id: number | string, updates: Partial<HeroSlide>) {
  const slides = await getHeroSlides();
  const idx = slides.findIndex((s) => String(s.id) === String(id));
  if (idx > -1) {
    slides[idx] = { ...slides[idx], ...updates };
    await saveHeroSlides(slides);
  }
  return { success: true };
}

export async function deleteHeroSlide(id: number | string) {
  const slides = await getHeroSlides();
  const filtered = slides.filter((s) => String(s.id) !== String(id));
  const reindexed = filtered.map((s, idx) => ({ ...s, display_order: idx + 1 }));
  await saveHeroSlides(reindexed);
  return { success: true };
}

export async function reorderHeroSlides(reorderedList: { id: number | string; display_order: number }[]) {
  const slides = await getHeroSlides();
  const map = new Map(reorderedList.map((i) => [String(i.id), i.display_order]));
  const updated = slides.map((s) => (map.has(String(s.id)) ? { ...s, display_order: map.get(String(s.id))! } : s));
  updated.sort((a, b) => a.display_order - b.display_order);
  await saveHeroSlides(updated);
  return { success: true };
}

// ------------------------------------------
// 11. SCHOOL LEVEL CARDS
// ------------------------------------------

export interface SchoolLevelItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  color: string;
  href: string;
  points: string[];
  startingPrice?: string;
  display_order: number;
  is_active: boolean;
}

export const DEFAULT_SCHOOL_LEVELS: SchoolLevelItem[] = [
  {
    id: 'laces',
    title: 'Laces',
    subtitle: 'Classic Lace-Up School Shoes',
    description: 'Traditional lace-up school shoes engineered for a secure fit, polished assembly look, and heavy-duty daily wear.',
    badge: 'Lace-Up',
    color: 'from-blue-600 to-navy-900',
    href: '/collections/laces',
    points: ['Secure Lace Grip', 'Scuff-Resistant Upper', 'All-Day Arch Support'],
    startingPrice: '₹399',
    display_order: 1,
    is_active: true,
  },
  {
    id: 'velcro',
    title: 'Velcro',
    subtitle: 'Easy-Strap Velcro School Shoes',
    description: 'Quick-fasten velcro school shoes with cushioned insoles and non-marking anti-skid soles for effortless mornings.',
    badge: 'Easy Strap',
    color: 'from-amber-500 to-orange-600',
    href: '/collections/velcro',
    points: ['Strong Hook-and-Loop', 'Lightweight Comfort', 'Soft Padded Collar'],
    startingPrice: '₹359',
    display_order: 2,
    is_active: true,
  },
  {
    id: 'knitting',
    title: 'Knitting',
    subtitle: 'Breathable Knitted & Socks Shoes',
    description: 'Flexible, breathable knitted school shoes and socks shoes crafted for airy comfort and athletic playground traction.',
    badge: 'Breathable',
    color: 'from-emerald-600 to-teal-900',
    href: '/collections/knitting',
    points: ['Breathable Knit Upper', 'Cushioned EVA Footbed', 'Flexible Slip-On Fit'],
    startingPrice: '₹499',
    display_order: 3,
    is_active: true,
  },
];

export async function getSchoolLevels(): Promise<SchoolLevelItem[]> {
  // 1. Try Supabase first (source of truth — works across all devices)
  try {
    const { data, error } = await supabase
      .from('school_levels')
      .select('*')
      .order('display_order', { ascending: true });
    if (!error && data && data.length > 0) {
      const mapped: SchoolLevelItem[] = data
        .filter((row: any) => !LEGACY_WING_IDS.has(row.level_id))
        .map((row: any) => ({
          id: row.level_id,
          title: row.title,
          subtitle: row.subtitle,
          badge: row.badge,
          description: row.description,
          color: row.color,
          href: row.href,
          startingPrice: row.starting_price,
          points: row.points || [],
          display_order: row.display_order,
          is_active: row.is_active,
        }));
      if (mapped.length > 0) {
        setCache(LOCAL_STORAGE_SCHOOL_LEVELS_KEY, mapped);
        return mapped;
      }
    }
  } catch (err) {
    console.warn('getSchoolLevels Supabase fallback:', err);
  }
  // 2. Fallback to localStorage (filtering out legacy wing IDs)
  const levels = getCache<SchoolLevelItem[]>(LOCAL_STORAGE_SCHOOL_LEVELS_KEY, DEFAULT_SCHOOL_LEVELS)
    .filter((l) => !LEGACY_WING_IDS.has(l.id));
  const resolved = levels.length > 0 ? levels : DEFAULT_SCHOOL_LEVELS;
  return [...resolved].sort((a, b) => a.display_order - b.display_order);
}

export async function saveSchoolLevels(items: SchoolLevelItem[]) {
  try {
    const rows = items.map((l) => ({
      level_id: l.id,
      title: l.title,
      subtitle: l.subtitle,
      badge: l.badge,
      description: l.description,
      color: l.color,
      href: l.href,
      starting_price: l.startingPrice,
      points: l.points,
      display_order: l.display_order,
      is_active: l.is_active !== false,
    }));
    await supabase.from('school_levels').upsert(rows, { onConflict: 'level_id' });
  } catch (err) {
    console.warn('saveSchoolLevels Supabase error:', err);
  }
  setCache(LOCAL_STORAGE_SCHOOL_LEVELS_KEY, items);
  broadcastDataChange('school_levels');
  return { success: true };
}

export async function updateSchoolLevel(id: string, updates: Partial<SchoolLevelItem>) {
  // Update in Supabase directly
  try {
    const dbUpdates: any = {};
    if (updates.startingPrice !== undefined) dbUpdates.starting_price = updates.startingPrice;
    if (updates.display_order !== undefined) dbUpdates.display_order = updates.display_order;
    if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active;
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.subtitle !== undefined) dbUpdates.subtitle = updates.subtitle;
    if (updates.badge !== undefined) dbUpdates.badge = updates.badge;
    if (updates.description !== undefined) dbUpdates.description = updates.description;
    if (updates.color !== undefined) dbUpdates.color = updates.color;
    if (updates.href !== undefined) dbUpdates.href = updates.href;
    if (updates.points !== undefined) dbUpdates.points = updates.points;
    await supabase.from('school_levels').update(dbUpdates).eq('level_id', id);
  } catch (err) {
    console.warn('updateSchoolLevel Supabase error:', err);
  }
  // Also update localStorage cache
  const items = await getSchoolLevels();
  const idx = items.findIndex((i) => i.id === id);
  if (idx > -1) {
    items[idx] = { ...items[idx], ...updates };
    setCache(LOCAL_STORAGE_SCHOOL_LEVELS_KEY, items);
  }
  broadcastDataChange('school_levels');
  return { success: true };
}

export async function reorderSchoolLevels(reorderedList: { id: string; display_order: number }[]) {
  const items = await getSchoolLevels();
  const map = new Map(reorderedList.map((i) => [i.id, i.display_order]));
  const updated = items.map((l) => (map.has(l.id) ? { ...l, display_order: map.get(l.id)! } : l));
  updated.sort((a, b) => a.display_order - b.display_order);
  await saveSchoolLevels(updated);
  return { success: true };
}

// ------------------------------------------
// 12. FEATURED SPOTLIGHT PRODUCT SETTING
// ------------------------------------------

export interface FeaturedSpotlightConfig {
  productSlug: string;
  badge: string;
  subtitle: string;
}

const DEFAULT_FEATURED_SPOTLIGHT: FeaturedSpotlightConfig = {
  productSlug: 'school-shoes-black-dlx',
  badge: 'Trending Product Spotlight',
  subtitle: 'Scroll images on left • Sticky order details on right',
};

export async function getFeaturedSpotlightConfig(): Promise<FeaturedSpotlightConfig> {
  // 1. Try Supabase first (source of truth — works across all devices)
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'featured_spotlight')
      .maybeSingle();
    if (!error && data?.value) {
      const cfg = data.value as FeaturedSpotlightConfig;
      setCache(LOCAL_STORAGE_FEATURED_PRODUCT_KEY, cfg);
      return cfg;
    }
  } catch (err) {
    console.warn('getFeaturedSpotlightConfig Supabase fallback:', err);
  }
  // 2. Fallback to localStorage
  return getCache<FeaturedSpotlightConfig>(LOCAL_STORAGE_FEATURED_PRODUCT_KEY, DEFAULT_FEATURED_SPOTLIGHT);
}

export async function saveFeaturedSpotlightConfig(cfg: FeaturedSpotlightConfig) {
  // Save to Supabase app_settings table
  try {
    await supabase.from('app_settings').upsert(
      { key: 'featured_spotlight', value: cfg },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.warn('saveFeaturedSpotlightConfig Supabase error:', err);
  }
  setCache(LOCAL_STORAGE_FEATURED_PRODUCT_KEY, cfg);
  broadcastDataChange('featured_spotlight');
  return { success: true };
}

// ------------------------------------------
// 13. BOTTOM BANNER SHOWCASE SECTIONS & PRODUCTS
// ------------------------------------------

export interface BannerShowcaseSection {
  id: string;
  title: string;
  bannerDesktop: string;
  bannerMobile: string;
  bannerAlt: string;
  bannerLink: string;
  productIds: string[];
  gridRows?: 1 | 2; // 1 row (4 products) or 2 rows (8 products)
  display_order: number;
  is_active: boolean;
}

export const DEFAULT_BANNER_SHOWCASE_SECTIONS: BannerShowcaseSection[] = [
  {
    id: 'fb-1',
    title: 'Classroom & Everyday School Shoes',
    bannerDesktop: '/images/banners/fb1-desktop.jpg',
    bannerMobile: '/images/banners/fb1-mobile.jpg',
    bannerAlt: 'Classroom & Everyday School Shoes',
    bannerLink: '/collections/school-shoes',
    productIds: [
      'school-shoes-black-dlx',
      'school-shoes-white-dlx',
      'black-socks-shoes',
    ],
    gridRows: 1,
    display_order: 1,
    is_active: true,
  },
  {
    id: 'fb-2',
    title: 'Step Into Every School Morning',
    bannerDesktop: '/images/banners/fb2-desktop.jpg',
    bannerMobile: '/images/banners/fb2-mobile.jpg',
    bannerAlt: 'Step Into Every School Morning',
    bannerLink: '/collections/school-shoes',
    productIds: [
      'black-socks-shoes',
      'school-shoes-black-dlx',
      'school-shoes-white-dlx',
    ],
    gridRows: 1,
    display_order: 2,
    is_active: true,
  },
];

const LOCAL_STORAGE_BANNER_SHOWCASE_KEY = 'koskool_banner_showcase_cache';

export async function getBannerShowcaseSections(): Promise<BannerShowcaseSection[]> {
  // 1. Try Supabase app_settings first
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'banner_showcase')
      .maybeSingle();
    if (!error && data?.value && Array.isArray(data.value) && data.value.length > 0) {
      const items = data.value as BannerShowcaseSection[];
      setCache(LOCAL_STORAGE_BANNER_SHOWCASE_KEY, items);
      return [...items].sort((a, b) => a.display_order - b.display_order);
    }
  } catch (err) {
    console.warn('getBannerShowcaseSections Supabase fallback:', err);
  }

  // 2. Fallback to localStorage
  const items = getCache<BannerShowcaseSection[]>(LOCAL_STORAGE_BANNER_SHOWCASE_KEY, DEFAULT_BANNER_SHOWCASE_SECTIONS);
  return [...items].sort((a, b) => a.display_order - b.display_order);
}

export async function saveBannerShowcaseSections(items: BannerShowcaseSection[]) {
  // Save to Supabase app_settings
  try {
    await supabase.from('app_settings').upsert(
      { key: 'banner_showcase', value: items, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.warn('saveBannerShowcaseSections Supabase error:', err);
  }
  setCache(LOCAL_STORAGE_BANNER_SHOWCASE_KEY, items);
  broadcastDataChange('banner_showcase');
  return { success: true };
}

export async function createBannerShowcaseSection(sec: Partial<BannerShowcaseSection>) {
  const items = await getBannerShowcaseSections();
  const newSec: BannerShowcaseSection = {
    id: sec.id || `showcase-${Date.now()}`,
    title: sec.title || 'Promotional Banner Showcase',
    bannerDesktop: sec.bannerDesktop || '/images/banners/fb1-desktop.jpg',
    bannerMobile: sec.bannerMobile || sec.bannerDesktop || '/images/banners/fb1-mobile.jpg',
    bannerAlt: sec.bannerAlt || sec.title || 'KOSKOOL Collection Banner',
    bannerLink: sec.bannerLink || '/collections/school-shoes',
    productIds: sec.productIds && sec.productIds.length > 0 ? sec.productIds : ['school-shoes-black-dlx', 'school-shoes-white-dlx', 'black-socks-shoes'],
    gridRows: (sec.gridRows === 1 || sec.gridRows === 2) ? sec.gridRows : 2,
    display_order: sec.display_order || (items.length + 1),
    is_active: sec.is_active !== undefined ? sec.is_active : true,
  };
  items.push(newSec);
  await saveBannerShowcaseSections(items);
  return { success: true, data: newSec };
}

export async function updateBannerShowcaseSection(id: string, updates: Partial<BannerShowcaseSection>) {
  const items = await getBannerShowcaseSections();
  const idx = items.findIndex((i) => i.id === id);
  if (idx > -1) {
    items[idx] = { ...items[idx], ...updates };
    await saveBannerShowcaseSections(items);
  }
  return { success: true };
}

export async function deleteBannerShowcaseSection(id: string) {
  const items = await getBannerShowcaseSections();
  const filtered = items.filter((i) => i.id !== id);
  await saveBannerShowcaseSections(filtered);
  return { success: true };
}

export async function reorderBannerShowcaseSections(reorderedList: { id: string; display_order: number }[]) {
  const items = await getBannerShowcaseSections();
  const map = new Map(reorderedList.map((i) => [i.id, i.display_order]));
  const updated = items.map((c) => (map.has(c.id) ? { ...c, display_order: map.get(c.id)! } : c));
  updated.sort((a, b) => a.display_order - b.display_order);
  await saveBannerShowcaseSections(updated);
  return { success: true };
}

export async function toggleProductHomepageShowcase(productId: string, sectionId?: string): Promise<{ success: boolean; isOnHomepage: boolean }> {
  const items = await getBannerShowcaseSections();
  if (items.length === 0) return { success: false, isOnHomepage: false };

  const target = sectionId ? items.find((s) => s.id === sectionId) : items[0];
  if (!target) return { success: false, isOnHomepage: false };

  const exists = target.productIds.includes(productId);
  if (exists) {
    target.productIds = target.productIds.filter((id) => id !== productId);
  } else {
    target.productIds.push(productId);
  }

  await saveBannerShowcaseSections(items);

  // Sync product showOnHomepage flag if possible
  try {
    await updateProduct(productId, { showOnHomepage: !exists } as any);
  } catch {
    // ignore
  }

  return { success: true, isOnHomepage: !exists };
}

export async function getHomepageProductIds(): Promise<string[]> {
  const items = await getBannerShowcaseSections();
  const set = new Set<string>();
  items.forEach((s) => {
    if (s.is_active) {
      s.productIds.forEach((id) => set.add(id));
    }
  });
  return Array.from(set);
}

// =========================================================================
// PRODUCT REVIEWS API & PERSISTENCE
// =========================================================================

export interface CreateReviewInput {
  product_id: string;
  product_slug?: string;
  product_name?: string;
  user_name: string;
  user_email?: string;
  rating: number;
  title: string;
  comment: string;
  images?: string[];
  recommend?: boolean;
  verified_purchase?: boolean;
}

const LOCAL_STORAGE_REVIEWS_PREFIX = 'koskool_reviews_';
const LOCAL_STORAGE_ALL_REVIEWS_KEY = 'koskool_reviews_master';
const LOCAL_STORAGE_DELETED_REVIEWS_KEY = 'koskool_deleted_reviews_list';

function getDeletedReviewIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DELETED_REVIEWS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {
    // ignore
  }
  return new Set();
}

function recordDeletedReviewId(reviewId: string) {
  if (typeof window === 'undefined') return;
  try {
    const ids = getDeletedReviewIds();
    ids.add(reviewId);
    localStorage.setItem(LOCAL_STORAGE_DELETED_REVIEWS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

/**
 * Normalizes an array of review records from DB or localStorage
 */
function normalizeReviewRecord(item: any): ProductReview {
  let images: string[] = [];
  if (Array.isArray(item.images)) {
    images = item.images;
  } else if (typeof item.images === 'string') {
    try {
      images = JSON.parse(item.images);
    } catch {
      images = item.images ? [item.images] : [];
    }
  }

  return {
    id: item.id || `rev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    product_id: item.product_id,
    user_name: item.user_name || 'Customer',
    user_email: item.user_email || undefined,
    rating: Number(item.rating) || 5,
    title: item.title || '',
    comment: item.comment || '',
    images,
    verified_purchase: item.verified_purchase !== false,
    recommend: item.recommend !== false,
    helpful_count: Number(item.helpful_count) || 0,
    created_at: item.created_at || new Date().toISOString(),
    status: item.status || 'approved',
  };
}

/**
 * Get all reviews for a specific product
 */
export async function getProductReviews(
  productId: string,
  productSlug?: string,
  productName?: string
): Promise<ProductReview[]> {
  const pId = productId || '';
  const pSlug = productSlug || '';
  const deletedIds = getDeletedReviewIds();

  // 1. Try querying Supabase
  try {
    const filters: string[] = [];
    if (pId) filters.push(`product_id.eq.${pId}`);
    if (pSlug && pSlug !== pId) filters.push(`product_id.eq.${pSlug}`);

    if (filters.length > 0) {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .or(filters.join(','))
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data
          .map(normalizeReviewRecord)
          .filter((r) => !deletedIds.has(r.id));
      }
    }
  } catch {
    // Supabase query error - fallback below
  }

  // 2. Try localStorage cache for this product
  if (typeof window !== 'undefined') {
    try {
      const storedKey = `${LOCAL_STORAGE_REVIEWS_PREFIX}${pId || pSlug}`;
      const raw = localStorage.getItem(storedKey);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map(normalizeReviewRecord)
            .filter((r) => !deletedIds.has(r.id));
        }
      }
    } catch {
      // localStorage error - fallback below
    }
  }

  // 3. Fallback to predefined seed reviews or dynamically generated authentic reviews
  const defaultList =
    DEFAULT_PRODUCT_REVIEWS[pId] ||
    (pSlug ? DEFAULT_PRODUCT_REVIEWS[pSlug] : null) ||
    generateSeedReviewsForProduct(pId || pSlug || 'prod', productName || 'Product');

  const filteredDefaultList = defaultList.filter((r) => !deletedIds.has(r.id));

  // Cache defaults in localStorage so user interactions persist
  if (typeof window !== 'undefined' && filteredDefaultList && filteredDefaultList.length > 0) {
    try {
      const storedKey = `${LOCAL_STORAGE_REVIEWS_PREFIX}${pId || pSlug}`;
      localStorage.setItem(storedKey, JSON.stringify(filteredDefaultList));
    } catch {
      // ignore
    }
  }

  return filteredDefaultList;
}

/**
 * Submits a new review for a product by any normal customer/visitor
 */
export async function createProductReview(
  input: CreateReviewInput
): Promise<{ success: boolean; data?: ProductReview; error?: string }> {
  try {
    const rating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
    const cleanName = input.user_name?.trim() || 'Verified Customer';
    const cleanTitle = input.title?.trim() || '';
    const cleanComment = input.comment?.trim() || '';
    const cleanImages = (input.images || []).filter((img) => typeof img === 'string' && img.length > 0);

    if (!cleanComment) {
      return { success: false, error: 'Please write a review comment.' };
    }

    const reviewId = `rev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    const newReview: ProductReview = {
      id: reviewId,
      product_id: input.product_id,
      user_name: cleanName,
      user_email: input.user_email?.trim() || undefined,
      rating,
      title: cleanTitle,
      comment: cleanComment,
      images: cleanImages,
      verified_purchase: input.verified_purchase !== undefined ? input.verified_purchase : true,
      recommend: input.recommend !== undefined ? input.recommend : true,
      helpful_count: 0,
      created_at: nowIso,
      status: 'approved',
    };

    // 1. Save to Supabase if available
    try {
      const payload: any = {
        product_id: newReview.product_id,
        user_name: newReview.user_name,
        user_email: newReview.user_email || null,
        rating: newReview.rating,
        title: newReview.title,
        comment: newReview.comment,
        images: newReview.images,
        verified_purchase: newReview.verified_purchase,
        recommend: newReview.recommend,
        helpful_count: 0,
        status: 'approved',
      };
      await supabase.from('reviews').insert([payload]);
    } catch (dbErr) {
      console.warn('Supabase review insert warning (local fallback used):', dbErr);
    }

    // 2. Save to localStorage cache
    if (typeof window !== 'undefined') {
      try {
        // Product specific key
        const keys = [
          `${LOCAL_STORAGE_REVIEWS_PREFIX}${input.product_id}`,
          ...(input.product_slug ? [`${LOCAL_STORAGE_REVIEWS_PREFIX}${input.product_slug}`] : []),
        ];

        let currentReviews: ProductReview[] = [];
        const existingRaw = localStorage.getItem(keys[0]);
        if (existingRaw) {
          try {
            currentReviews = JSON.parse(existingRaw);
          } catch {
            currentReviews = [];
          }
        }
        if (currentReviews.length === 0) {
          currentReviews =
            DEFAULT_PRODUCT_REVIEWS[input.product_id] ||
            (input.product_slug ? DEFAULT_PRODUCT_REVIEWS[input.product_slug] : null) ||
            generateSeedReviewsForProduct(input.product_id, input.product_name || 'Product');
        }

        const updatedReviews = [newReview, ...currentReviews];
        keys.forEach((k) => localStorage.setItem(k, JSON.stringify(updatedReviews)));

        // Update Master list for Admin view
        const masterRaw = localStorage.getItem(LOCAL_STORAGE_ALL_REVIEWS_KEY);
        let masterList: ProductReview[] = [];
        if (masterRaw) {
          try {
            masterList = JSON.parse(masterRaw);
          } catch {
            masterList = [];
          }
        }
        masterList.unshift(newReview);
        localStorage.setItem(LOCAL_STORAGE_ALL_REVIEWS_KEY, JSON.stringify(masterList));

        // 3. Compute new average rating and review count
        const totalRating = updatedReviews.reduce((sum, r) => sum + r.rating, 0);
        const newAvg = Number((totalRating / updatedReviews.length).toFixed(1));
        const newCount = updatedReviews.length;

        // Update product metadata in DB / cache
        try {
          await updateProduct(input.product_id, {
            rating: newAvg,
            reviewCount: newCount,
          } as any);
        } catch {
          // ignore
        }
      } catch (storageErr) {
        console.error('Failed to save review in localStorage:', storageErr);
      }
    }

    broadcastDataChange('reviews');
    broadcastDataChange('products');

    return { success: true, data: newReview };
  } catch (error: any) {
    return { success: false, error: error.message || 'Failed to submit review' };
  }
}

/**
 * Vote a review as helpful
 */
export async function voteReviewHelpful(
  reviewId: string,
  productId?: string
): Promise<{ success: boolean; count: number; error?: string }> {
  if (typeof window === 'undefined') return { success: false, count: 0 };

  const votedKey = `koskool_voted_rev_${reviewId}`;
  if (localStorage.getItem(votedKey)) {
    return { success: false, count: 0, error: 'You have already voted this review as helpful' };
  }

  let newCount = 1;

  // 1. Try Supabase rpc / update
  try {
    const { data } = await supabase
      .from('reviews')
      .select('helpful_count')
      .eq('id', reviewId)
      .single();
    if (data) {
      newCount = (Number(data.helpful_count) || 0) + 1;
      await supabase
        .from('reviews')
        .update({ helpful_count: newCount })
        .eq('id', reviewId);
    }
  } catch {
    // fallback
  }

  // 2. Update localStorage
  if (productId) {
    const pKey = `${LOCAL_STORAGE_REVIEWS_PREFIX}${productId}`;
    const raw = localStorage.getItem(pKey);
    if (raw) {
      try {
        const list: ProductReview[] = JSON.parse(raw);
        const item = list.find((r) => r.id === reviewId);
        if (item) {
          item.helpful_count = (item.helpful_count || 0) + 1;
          newCount = item.helpful_count;
          localStorage.setItem(pKey, JSON.stringify(list));
        }
      } catch {
        // ignore
      }
    }
  }

  localStorage.setItem(votedKey, 'true');
  broadcastDataChange('reviews');
  return { success: true, count: newCount };
}

/**
 * Get all reviews across all products (for Admin)
 */
export async function getAllReviews(): Promise<ProductReview[]> {
  const deletedIds = getDeletedReviewIds();

  // 1. Try Supabase
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data && data.length > 0) {
      return data
        .map(normalizeReviewRecord)
        .filter((r) => !deletedIds.has(r.id));
    }
  } catch {
    // ignore
  }

  // 2. Gather from master localStorage + default reviews
  const allMap = new Map<string, ProductReview>();

  // Add default reviews
  Object.values(DEFAULT_PRODUCT_REVIEWS).forEach((list) => {
    list.forEach((r) => {
      if (!deletedIds.has(r.id)) {
        allMap.set(r.id, r);
      }
    });
  });

  if (typeof window !== 'undefined') {
    try {
      const masterRaw = localStorage.getItem(LOCAL_STORAGE_ALL_REVIEWS_KEY);
      if (masterRaw) {
        const masterList: ProductReview[] = JSON.parse(masterRaw);
        masterList.forEach((r) => {
          if (!deletedIds.has(r.id)) {
            allMap.set(r.id, r);
          }
        });
      }

      // Check all keys with prefix
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LOCAL_STORAGE_REVIEWS_PREFIX)) {
          const raw = localStorage.getItem(k);
          if (raw) {
            const list: ProductReview[] = JSON.parse(raw);
            if (Array.isArray(list)) {
              list.forEach((r) => {
                if (!deletedIds.has(r.id)) {
                  allMap.set(r.id, r);
                }
              });
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  const results = Array.from(allMap.values()).filter((r) => !deletedIds.has(r.id));
  results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return results;
}

/**
 * Delete a review (for Admin)
 */
export async function deleteReview(reviewId: string): Promise<{ success: boolean }> {
  recordDeletedReviewId(reviewId);

  try {
    await supabase.from('reviews').delete().eq('id', reviewId);
  } catch {
    // ignore
  }

  if (typeof window !== 'undefined') {
    try {
      // Remove from master
      const masterRaw = localStorage.getItem(LOCAL_STORAGE_ALL_REVIEWS_KEY);
      if (masterRaw) {
        const masterList: ProductReview[] = JSON.parse(masterRaw);
        const filtered = masterList.filter((r) => r.id !== reviewId);
        localStorage.setItem(LOCAL_STORAGE_ALL_REVIEWS_KEY, JSON.stringify(filtered));
      }

      // Remove from product keys
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LOCAL_STORAGE_REVIEWS_PREFIX)) {
          const raw = localStorage.getItem(k);
          if (raw) {
            const list: ProductReview[] = JSON.parse(raw);
            if (Array.isArray(list)) {
              const filtered = list.filter((r) => r.id !== reviewId);
              localStorage.setItem(k, JSON.stringify(filtered));
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  broadcastDataChange('reviews');
  return { success: true };
}

// ==========================================
// SAVED PRODUCT COLORS PALETTE
// ==========================================
const LOCAL_STORAGE_SAVED_COLORS_KEY = 'koskool_saved_colors_v1';

export async function getSavedColors(): Promise<SavedColor[]> {
  try {
    const { data: settingData, error: settingError } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'saved_colors')
      .maybeSingle();

    if (!settingError && settingData?.value && Array.isArray(settingData.value) && settingData.value.length > 0) {
      const colors = settingData.value as SavedColor[];
      registerCustomColors(colors);
      setCache(LOCAL_STORAGE_SAVED_COLORS_KEY, colors);
      return colors;
    }
  } catch (err) {
    console.warn('getSavedColors Supabase fallback:', err);
  }

  const cached = getCache<SavedColor[]>(LOCAL_STORAGE_SAVED_COLORS_KEY, DEFAULT_SAVED_COLORS);
  registerCustomColors(cached);
  return cached;
}

export async function saveSavedColors(colors: SavedColor[]): Promise<{ success: boolean }> {
  registerCustomColors(colors);
  try {
    await supabase.from('app_settings').upsert(
      { key: 'saved_colors', value: colors, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.warn('saveSavedColors Supabase app_settings error:', err);
  }

  setCache(LOCAL_STORAGE_SAVED_COLORS_KEY, colors);
  broadcastDataChange('saved_colors');
  return { success: true };
}


