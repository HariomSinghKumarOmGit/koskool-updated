import { Product, getProductPriceForSize } from '@/data/products';
import { PromoCode } from '@/data/promocodes';

export interface ShippingSettings {
  /** Master toggle: when false, shipping is disabled store-wide (all orders ship free ₹0) */
  shippingEnabled: boolean;
  /** Default shipping charge (₹) applied when order subtotal is below freeShippingThreshold */
  defaultShippingCharge: number;
  /** Orders with subtotal >= freeShippingThreshold get free default shipping. 0 = always charge defaultShippingCharge */
  freeShippingThreshold: number;
}

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  shippingEnabled: true,
  defaultShippingCharge: 100,
  freeShippingThreshold: 500,
};

export interface ShippingCartItemInput {
  product: Product;
  selectedSize: string;
  quantity: number;
}

export interface ShippingCalculationResult {
  shippingCost: number;
  baseShippingWithoutPromo: number;
  freeShippingByPromo: boolean;
  freeShippingByThreshold: boolean;
  shippingDisabled: boolean;
  hasCustomOverride: boolean;
  allItemsFreeOverride: boolean;
  promoMatchesCart: boolean;
  promoMissingTargetProduct: boolean;
}

export function normalizeProductShippingCharge(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

export function promoGrantsFreeShipping(promo: PromoCode | null | undefined): boolean {
  if (!promo) return false;
  const discType = promo.discountType || (promo as any).discount_type;
  const freeShipFlag = promo.freeShipping ?? (promo as any).free_shipping;
  return Boolean(freeShipFlag || discType === 'free_shipping');
}

export function getPromoShippingScope(promo: PromoCode | null | undefined): 'all' | 'specific_products' {
  if (!promo) return 'all';
  const rawScope = promo.shippingScope || (promo as any).shipping_scope;
  const ids = getPromoApplicableProductIds(promo);
  if (rawScope === 'specific_products' || (rawScope !== 'all' && ids.length > 0)) {
    return 'specific_products';
  }
  return 'all';
}

export function getPromoApplicableProductIds(promo: PromoCode | null | undefined): string[] {
  if (!promo) return [];
  const raw = promo.applicableProductIds ?? (promo as any).applicable_product_ids;
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x).trim()).filter(Boolean);
}

export function itemMatchesProductIds(product: Product, targetIds: string[]): boolean {
  if (!targetIds || targetIds.length === 0) return false;
  const set = new Set(targetIds.map((x) => x.toLowerCase()));
  return (
    set.has((product.id || '').toLowerCase()) ||
    set.has((product.slug || '').toLowerCase())
  );
}

function computeItemsShipping(
  items: ShippingCartItemInput[],
  totalCartSubtotal: number,
  settings: ShippingSettings
): { cost: number; hasCustomOverride: boolean; allItemsFreeOverride: boolean; freeByThreshold: boolean } {
  if (items.length === 0) {
    return { cost: 0, hasCustomOverride: false, allItemsFreeOverride: false, freeByThreshold: false };
  }

  let maxOverride = 0;
  let hasOverride = false;
  let hasZeroOverride = false;
  let allOverride = true;
  let hasDefaultItems = false;

  for (const item of items) {
    const override = normalizeProductShippingCharge(item.product.shippingCharge);
    if (override !== null) {
      hasOverride = true;
      if (override === 0) hasZeroOverride = true;
      if (override > maxOverride) maxOverride = override;
    } else {
      allOverride = false;
      hasDefaultItems = true;
    }
  }

  const threshold = Math.max(0, Number(settings.freeShippingThreshold) || 0);
  const defaultCharge = Math.max(0, Number(settings.defaultShippingCharge) || 0);

  let defaultPortion = 0;
  let freeByThreshold = false;

  if (hasDefaultItems) {
    if (threshold > 0 && totalCartSubtotal >= threshold) {
      defaultPortion = 0;
      freeByThreshold = true;
    } else {
      defaultPortion = defaultCharge;
    }
  }

  const cost = Math.max(maxOverride, defaultPortion);
  const allItemsFreeOverride = allOverride && hasZeroOverride && maxOverride === 0;

  return {
    cost,
    hasCustomOverride: hasOverride,
    allItemsFreeOverride,
    freeByThreshold,
  };
}

export function calculateCartShipping(
  items: ShippingCartItemInput[],
  subtotal: number,
  settings: ShippingSettings,
  appliedPromo: PromoCode | null
): ShippingCalculationResult {
  if (items.length === 0 || subtotal <= 0) {
    return {
      shippingCost: 0,
      baseShippingWithoutPromo: 0,
      freeShippingByPromo: false,
      freeShippingByThreshold: false,
      shippingDisabled: false,
      hasCustomOverride: false,
      allItemsFreeOverride: false,
      promoMatchesCart: false,
      promoMissingTargetProduct: false,
    };
  }

  if (!settings.shippingEnabled) {
    return {
      shippingCost: 0,
      baseShippingWithoutPromo: 0,
      freeShippingByPromo: false,
      freeShippingByThreshold: false,
      shippingDisabled: true,
      hasCustomOverride: false,
      allItemsFreeOverride: false,
      promoMatchesCart: false,
      promoMissingTargetProduct: false,
    };
  }

  const baseResult = computeItemsShipping(items, subtotal, settings);
  const grantsFreeShip = promoGrantsFreeShipping(appliedPromo);

  if (!grantsFreeShip || !appliedPromo || !appliedPromo.isActive) {
    return {
      shippingCost: baseResult.cost,
      baseShippingWithoutPromo: baseResult.cost,
      freeShippingByPromo: false,
      freeShippingByThreshold: baseResult.freeByThreshold && baseResult.cost === 0,
      shippingDisabled: false,
      hasCustomOverride: baseResult.hasCustomOverride,
      allItemsFreeOverride: baseResult.allItemsFreeOverride,
      promoMatchesCart: false,
      promoMissingTargetProduct: false,
    };
  }

  const minVal = Number(appliedPromo.minOrderValue ?? (appliedPromo as any).min_order_amount ?? 0);
  if (minVal > 0 && subtotal < minVal) {
    return {
      shippingCost: baseResult.cost,
      baseShippingWithoutPromo: baseResult.cost,
      freeShippingByPromo: false,
      freeShippingByThreshold: baseResult.freeByThreshold && baseResult.cost === 0,
      shippingDisabled: false,
      hasCustomOverride: baseResult.hasCustomOverride,
      allItemsFreeOverride: baseResult.allItemsFreeOverride,
      promoMatchesCart: false,
      promoMissingTargetProduct: false,
    };
  }

  const scope = getPromoShippingScope(appliedPromo);
  const targetIds = getPromoApplicableProductIds(appliedPromo);

  if (scope === 'all' || targetIds.length === 0) {
    return {
      shippingCost: 0,
      baseShippingWithoutPromo: baseResult.cost,
      freeShippingByPromo: true,
      freeShippingByThreshold: false,
      shippingDisabled: false,
      hasCustomOverride: baseResult.hasCustomOverride,
      allItemsFreeOverride: baseResult.allItemsFreeOverride,
      promoMatchesCart: true,
      promoMissingTargetProduct: false,
    };
  }

  // Specific product(s) free shipping coupon
  const uncoveredItems = items.filter((item) => !itemMatchesProductIds(item.product, targetIds));
  const hasMatchingItem = uncoveredItems.length < items.length;

  if (!hasMatchingItem) {
    return {
      shippingCost: baseResult.cost,
      baseShippingWithoutPromo: baseResult.cost,
      freeShippingByPromo: false,
      freeShippingByThreshold: baseResult.freeByThreshold && baseResult.cost === 0,
      shippingDisabled: false,
      hasCustomOverride: baseResult.hasCustomOverride,
      allItemsFreeOverride: baseResult.allItemsFreeOverride,
      promoMatchesCart: false,
      promoMissingTargetProduct: true,
    };
  }

  if (uncoveredItems.length === 0) {
    return {
      shippingCost: 0,
      baseShippingWithoutPromo: baseResult.cost,
      freeShippingByPromo: true,
      freeShippingByThreshold: false,
      shippingDisabled: false,
      hasCustomOverride: baseResult.hasCustomOverride,
      allItemsFreeOverride: baseResult.allItemsFreeOverride,
      promoMatchesCart: true,
      promoMissingTargetProduct: false,
    };
  }

  // Calculate shipping only for uncovered items using uncovered subtotal
  const uncoveredSubtotal = uncoveredItems.reduce(
    (sum, item) => sum + getProductPriceForSize(item.product, item.selectedSize) * item.quantity,
    0
  );
  const uncoveredResult = computeItemsShipping(uncoveredItems, uncoveredSubtotal, settings);

  return {
    shippingCost: uncoveredResult.cost,
    baseShippingWithoutPromo: baseResult.cost,
    freeShippingByPromo: uncoveredResult.cost < baseResult.cost || uncoveredResult.cost === 0,
    freeShippingByThreshold: uncoveredResult.freeByThreshold && uncoveredResult.cost === 0,
    shippingDisabled: false,
    hasCustomOverride: uncoveredResult.hasCustomOverride,
    allItemsFreeOverride: uncoveredResult.allItemsFreeOverride,
    promoMatchesCart: true,
    promoMissingTargetProduct: false,
  };
}
