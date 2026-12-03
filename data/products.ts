export interface ColorVariant {
  name: string;
  image: string;
  slug?: string;
  hex?: string;
  productId?: string;
  productName?: string;
}

export interface ProductSpecItem {
  label: string;
  value: string;
}

export interface ProductFaqItem {
  question: string;
  answer: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  price: number;
  originalPrice: number;
  discountPercent?: number;
  sizePrices?: Record<string, number>;
  gender: 'boys' | 'girls' | 'kids' | 'unisex' | 'mens' | 'women';
  schoolLevel: string[];
  productType: 'school-shoes' | 'sports-shoes' | 'fabric-shoes' | 'customised' | 'bags' | 'accessories' | 'sandals' | 'daily-wear' | (string & {});
  accessoryCategory?:
    | 'bag-accessories'
    | 'geometry-accessories'
    | 'stationery-accessories'
    | 'school-essentials'
    | 'water-bottles'
    | 'pencil-cases'
    | 'hair-accessories'
    | 'dress-accessories'
    | 'head-accessories'
    | 'face-accessories';
  bagCategory?:
    | 'boys-school-bags'
    | 'girls-school-bags'
    | 'kids-school-bags'
    | 'school-backpacks'
    | 'multi-compartment-bags';
  sizes: string[];
  colours: string[];
  primaryColour: string;
  subcategory?: string;
  colorVariants?: ColorVariant[];
  categoryOptions?: string[];
  additionalInfo?: string;
  shippingInfo?: string;
  specifications?: ProductSpecItem[];
  tradeInfo?: ProductSpecItem[];
  faqs?: ProductFaqItem[];
  /** null/undefined = use store default shipping rule; 0 = free shipping; >0 = custom flat charge */
  shippingCharge?: number | null;
  capacity?: string;
  images: string[];
  rating: number;
  reviewCount: number;
  isPopular?: boolean;
  isNewArrival?: boolean;
  features: string[];
  description: string;
  material: string;
  closureType?: string;
  inStock: boolean;
  showOnHomepage?: boolean;
}

export const SHOE_STYLE_OPTIONS = [
  { id: 'laces', label: 'Laces' },
  { id: 'velcro', label: 'Velcro' },
  { id: 'knitting', label: 'Knitting' },
] as const;

export const CUSTOMISED_SCHOOL_OPTIONS = [
  { id: 'mm-public-school', label: 'MM Public School' },
  { id: 'yuvashakti-model-school-sec-rohini', label: 'Yuvashakti Model School Sec Rohini' },
  { id: 'yuvashakti-model-school-budh-vihar', label: 'Yuvashakti Model School Budh Vihar' },
  { id: 'jaspal-kaur-school', label: 'Jaspal Kaur School' },
  { id: 'mata-jai-kaur-school', label: 'Mata Jai Kaur School' },
  { id: 'maxfort-dwarka', label: 'Maxfort Dwarka' },
] as const;

const CUSTOMISED_SCHOOL_IDS = CUSTOMISED_SCHOOL_OPTIONS.map((s) => s.id as string);

export function matchesShoeStyle(product: Product, styleId: string): boolean {
  const closure = (product.closureType || '').toLowerCase();
  const material = (product.material || '').toLowerCase();
  const sub = (product.subcategory || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  const levels = (product.schoolLevel || []).map((l) => l.toLowerCase());
  const opts = (product.categoryOptions || []).map((o) => o.toLowerCase());

  if (styleId === 'laces') {
    return (
      levels.includes('laces') ||
      opts.includes('laces') ||
      product.productType === 'laces' ||
      closure.includes('lace') ||
      sub.includes('lace') ||
      name.includes('lace')
    );
  }
  if (styleId === 'velcro') {
    return (
      levels.includes('velcro') ||
      opts.includes('velcro') ||
      product.productType === 'velcro' ||
      closure.includes('velcro') ||
      sub.includes('velcro') ||
      name.includes('velcro')
    );
  }
  if (styleId === 'knitting') {
    return (
      levels.includes('knitting') ||
      opts.includes('knitting') ||
      product.productType === 'knitting' ||
      product.productType === 'fabric-shoes' ||
      closure.includes('knit') ||
      material.includes('knit') ||
      sub.includes('knit') ||
      name.includes('knit') ||
      name.includes('sock')
    );
  }
  return false;
}

export function matchesCustomisedSchool(product: Product, schoolId: string): boolean {
  const schoolMeta = CUSTOMISED_SCHOOL_OPTIONS.find((s) => s.id === schoolId);
  const schoolLabel = (schoolMeta?.label || schoolId.replace(/-/g, ' ')).toLowerCase();
  const levels = (product.schoolLevel || []).map((l) => l.toLowerCase());
  const opts = (product.categoryOptions || []).map((o) => o.toLowerCase());
  const sub = (product.subcategory || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  const desc = (product.description || '').toLowerCase();

  return (
    product.productType === schoolId ||
    levels.includes(schoolId) ||
    levels.includes(schoolLabel) ||
    opts.includes(schoolId) ||
    opts.includes(schoolLabel) ||
    sub === schoolId ||
    sub === schoolLabel ||
    name.includes(schoolLabel) ||
    desc.includes(schoolLabel)
  );
}

export function getProductPriceForSize(product: Product, size?: string): number {
  if (size && product.sizePrices && product.sizePrices[size] !== undefined) {
    return Number(product.sizePrices[size]);
  }
  return Number(product.price) || 0;
}

const ALL_SCHOOL_SIZES = [
  '7C', '8C', '9C', '10C',
  '11C', '12C', '13C', '1',
  '2', '3', '4', '5',
  '6', '7', '8', '9', '10',
];

function buildTierSizePrices(p7_10: number, p11_1: number, p2_5: number, p6_10: number): Record<string, number> {
  return {
    '7C': p7_10, '8C': p7_10, '9C': p7_10, '10C': p7_10,
    '11C': p11_1, '12C': p11_1, '13C': p11_1, '1': p11_1,
    '2': p2_5, '3': p2_5, '4': p2_5, '5': p2_5,
    '6': p6_10, '7': p6_10, '8': p6_10, '9': p6_10, '10': p6_10,
  };
}

export const PRODUCTS: Product[] = [
  {
    id: 'school-shoes-white-dlx',
    slug: 'school-shoes-white-dlx',
    name: 'School shoes white (dlx)',
    brand: 'KOSKOOL',
    price: 399,
    originalPrice: 399,
    sizePrices: buildTierSizePrices(399, 429, 449, 499),
    gender: 'unisex',
    schoolLevel: ['velcro'],
    productType: 'school-shoes',
    sizes: ALL_SCHOOL_SIZES,
    colours: ['White'],
    primaryColour: 'White',
    categoryOptions: ['BOYS', 'GIRLS', 'KIDS', 'Velcro'],
    additionalInfo: 'Size Availability & Pricing: 7-10 (Small 7C–10C): ₹399 | 11-1 (11C–1): ₹429 | 2-5 (2–5): ₹449 | 6-10 (6–10): ₹499.',
    images: ['/images/products/school-shoes-white-dlx.jpg'],
    rating: 4.8,
    reviewCount: 0,
    isPopular: true,
    isNewArrival: true,
    features: [
      '7-10 (Small 7C–10C): ₹399',
      '11-1 (11C–1): ₹429',
      '2-5 (2–5): ₹449',
      '6-10 (6–10): ₹499',
    ],
    description: 'School shoes white (dlx) — available across all school size groups: 7-10 (₹399), 11-1 (₹429), 2-5 (₹449), and 6-10 (₹499).',
    material: 'Durable Synthetic Upper & Cushioned Sole',
    closureType: 'Velcro',
    inStock: true,
    showOnHomepage: true,
  },
  {
    id: 'school-shoes-black-dlx',
    slug: 'school-shoes-black-dlx',
    name: 'School shoes black (dlx)',
    brand: 'KOSKOOL',
    price: 359,
    originalPrice: 359,
    sizePrices: buildTierSizePrices(359, 379, 399, 429),
    gender: 'unisex',
    schoolLevel: ['velcro'],
    productType: 'school-shoes',
    sizes: ALL_SCHOOL_SIZES,
    colours: ['Black'],
    primaryColour: 'Black',
    categoryOptions: ['BOYS', 'GIRLS', 'KIDS', 'Velcro'],
    additionalInfo: 'Size Availability & Pricing: 7-10 (Small 7C–10C): ₹359 | 11-1 (11C–1): ₹379 | 2-5 (2–5): ₹399 | 6-10 (6–10): ₹429.',
    images: ['/images/products/school-shoes-black-dlx.jpg'],
    rating: 4.9,
    reviewCount: 0,
    isPopular: true,
    isNewArrival: true,
    features: [
      '7-10 (Small 7C–10C): ₹359',
      '11-1 (11C–1): ₹379',
      '2-5 (2–5): ₹399',
      '6-10 (6–10): ₹429',
    ],
    description: 'School shoes black (dlx) — available across all school size groups: 7-10 (₹359), 11-1 (₹379), 2-5 (₹399), and 6-10 (₹429).',
    material: 'Durable Synthetic Upper & Anti-Skid Sole',
    closureType: 'Velcro',
    inStock: true,
    showOnHomepage: true,
  },
  {
    id: 'black-socks-shoes',
    slug: 'black-socks-shoes',
    name: 'Black socks shoes',
    brand: 'KOSKOOL',
    price: 499,
    originalPrice: 499,
    sizePrices: buildTierSizePrices(499, 549, 599, 649),
    gender: 'unisex',
    schoolLevel: ['knitting'],
    productType: 'fabric-shoes',
    sizes: ALL_SCHOOL_SIZES,
    colours: ['Black'],
    primaryColour: 'Black',
    categoryOptions: ['BOYS', 'GIRLS', 'KIDS', 'Knitting'],
    additionalInfo: 'Size Availability & Price Range: 7-10 (Small 7-8-9-10): ₹499 | 11-1 (11-12-13-1): ₹549 | 2-5 (2-3-4-5): ₹599 | 6-10 (6-7-8-9-10): ₹649.',
    images: ['/images/products/black-socks-shoes.jpg'],
    rating: 4.9,
    reviewCount: 0,
    isPopular: true,
    isNewArrival: true,
    features: [
      '7-10 (Small 7-8-9-10): ₹499',
      '11-1 (11-12-13-1): ₹549',
      '2-5 (2-3-4-5): ₹599',
      '6-10 (6-7-8-9-10): ₹649',
    ],
    description: 'Black socks shoes — size availability: 7-10 (small 7-8-9-10) ₹499, 11-1 (11-12-13-1) ₹549, 2-5 (2-3-4-5) ₹599, 6-10 (6-7-8-9-10) ₹649.',
    material: 'Breathable Knit Sock Upper & Cushioned Sole',
    closureType: 'Slip-On',
    inStock: true,
    showOnHomepage: true,
  },
];

export function filterProductsByCollection(productList: Product[], slug: string): Product[] {
  if (!slug || slug === 'all') return productList;

  if (slug === 'laces' || slug === 'school-shoes-laces') {
    return productList.filter((p) => matchesShoeStyle(p, 'laces'));
  }
  if (slug === 'velcro' || slug === 'school-shoes-velcro') {
    return productList.filter((p) => matchesShoeStyle(p, 'velcro'));
  }
  if (slug === 'knitting' || slug === 'school-shoes-knitting') {
    return productList.filter((p) => matchesShoeStyle(p, 'knitting'));
  }
  if (slug === 'customised') {
    return productList.filter(
      (p) =>
        p.productType === 'customised' ||
        CUSTOMISED_SCHOOL_IDS.some((sid) => matchesCustomisedSchool(p, sid)) ||
        (p.categoryOptions || []).some((o) => o.toLowerCase() === 'customised')
    );
  }
  if (CUSTOMISED_SCHOOL_IDS.includes(slug)) {
    return productList.filter((p) => matchesCustomisedSchool(p, slug));
  }

  switch (slug) {
    case 'boys':
      return productList.filter((p) => p.gender === 'boys' || p.gender === 'unisex');
    case 'girls':
      return productList.filter((p) => p.gender === 'girls' || p.gender === 'unisex');
    case 'school-shoes':
      return productList.filter((p) => p.productType === 'school-shoes');
    case 'sports-shoes':
      return productList.filter((p) => p.productType === 'sports-shoes');
    case 'fabric-shoes':
      return productList.filter((p) => p.productType === 'fabric-shoes');
    case 'sandals':
      return productList.filter((p) => p.productType === 'sandals');

    default:
      return productList;
  }
}

export function getProductsByCollection(slug: string): Product[] {
  return filterProductsByCollection(PRODUCTS, slug);
}

export function getCollectionTitle(slug: string): { title: string; subtitle: string; category: string } {
  const map: Record<string, { title: string; subtitle: string; category: string }> = {
    'all': { title: 'All School Footwear', subtitle: 'Explore KOSKOOL school shoes, sports trainers, knitting socks shoes, and customised school collections.', category: 'Our Products' },
    'boys': { title: "Boys' School Footwear", subtitle: 'Built tough for everyday school wear, drill, and playground sport.', category: 'Boys' },
    'girls': { title: "Girls' School Footwear", subtitle: 'Uniform compliance and lasting foot support.', category: 'Girls' },
    'school-shoes': { title: 'School Shoes', subtitle: 'CBSE and ICSE uniform compliant black and white shoes for all grades.', category: 'School Shoes' },
    'sports-shoes': { title: 'School Sports & PT Shoes', subtitle: 'High-cushion, non-marking athletic shoes for physical education.', category: 'Footwear' },
    'fabric-shoes': { title: 'School Canvas & Socks Shoes', subtitle: 'Breathable, comfortable shoes for daily school wear.', category: 'Footwear' },
    'laces': { title: 'Laces School Shoes', subtitle: 'Classic lace-up school shoes engineered for secure fit and daily uniform compliance.', category: 'School Shoes' },
    'velcro': { title: 'Velcro School Shoes', subtitle: 'Easy-strap velcro school shoes designed for quick fastening and all-day comfort.', category: 'School Shoes' },
    'knitting': { title: 'Knitting School Shoes', subtitle: 'Breathable knitted and socks-style school shoes for lightweight flexibility.', category: 'School Shoes' },
    'customised': { title: 'Customised School Shoes', subtitle: 'Uniform-specific shoes tailored for partner schools across Delhi NCR.', category: 'Customised' },
    'mm-public-school': { title: 'MM Public School', subtitle: 'Customised uniform-approved school footwear for MM Public School students.', category: 'Customised' },
    'yuvashakti-model-school-sec-rohini': { title: 'Yuvashakti Model School Sec Rohini', subtitle: 'Customised uniform-approved school footwear for Yuvashakti Model School Sec Rohini.', category: 'Customised' },
    'yuvashakti-model-school-budh-vihar': { title: 'Yuvashakti Model School Budh Vihar', subtitle: 'Customised uniform-approved school footwear for Yuvashakti Model School Budh Vihar.', category: 'Customised' },
    'jaspal-kaur-school': { title: 'Jaspal Kaur School', subtitle: 'Customised uniform-approved school footwear for Jaspal Kaur School students.', category: 'Customised' },
    'mata-jai-kaur-school': { title: 'Mata Jai Kaur School', subtitle: 'Customised uniform-approved school footwear for Mata Jai Kaur School students.', category: 'Customised' },
    'maxfort-dwarka': { title: 'Maxfort Dwarka', subtitle: 'Customised uniform-approved school footwear for Maxfort Dwarka students.', category: 'Customised' },
  };

  return map[slug] || {
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    subtitle: 'Explore KOSKOOL school footwear.',
    category: 'Collection',
  };
}
