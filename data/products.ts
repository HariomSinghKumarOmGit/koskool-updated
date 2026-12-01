export interface ColorVariant {
  name: string;
  image: string;
  slug?: string;
  hex?: string;
  productId?: string;
  productName?: string;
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
  schoolLevel: ('kindergarten' | 'middle-wing' | 'senior-wing')[];
  productType: 'school-shoes' | 'sports-shoes' | 'fabric-shoes' | 'bags' | 'accessories' | 'sandals' | 'daily-wear' | (string & {});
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
    schoolLevel: ['kindergarten', 'middle-wing', 'senior-wing'],
    productType: 'school-shoes',
    sizes: ALL_SCHOOL_SIZES,
    colours: ['White'],
    primaryColour: 'White',
    categoryOptions: ['BOYS', 'GIRLS', 'KIDS'],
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
    schoolLevel: ['kindergarten', 'middle-wing', 'senior-wing'],
    productType: 'school-shoes',
    sizes: ALL_SCHOOL_SIZES,
    colours: ['Black'],
    primaryColour: 'Black',
    categoryOptions: ['BOYS', 'GIRLS', 'KIDS'],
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
    schoolLevel: ['kindergarten', 'middle-wing', 'senior-wing'],
    productType: 'fabric-shoes',
    sizes: ALL_SCHOOL_SIZES,
    colours: ['Black'],
    primaryColour: 'Black',
    categoryOptions: ['BOYS', 'GIRLS', 'KIDS'],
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

  switch (slug) {
    case 'boys-school-shoes-kindergarten':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'school-shoes' && p.schoolLevel.includes('kindergarten'));
    case 'boys-school-shoes-middle-wing':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'school-shoes' && p.schoolLevel.includes('middle-wing'));
    case 'boys-school-shoes-senior-wing':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'school-shoes' && p.schoolLevel.includes('senior-wing'));

    case 'boys-sports-shoes-kindergarten':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'sports-shoes' && p.schoolLevel.includes('kindergarten'));
    case 'boys-sports-shoes-middle-wing':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'sports-shoes' && p.schoolLevel.includes('middle-wing'));
    case 'boys-sports-shoes-senior-wing':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'sports-shoes' && p.schoolLevel.includes('senior-wing'));

    case 'boys-fabric-shoes-kindergarten':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'fabric-shoes' && p.schoolLevel.includes('kindergarten'));
    case 'boys-fabric-shoes-middle-wing':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'fabric-shoes' && p.schoolLevel.includes('middle-wing'));
    case 'boys-fabric-shoes-senior-wing':
      return productList.filter((p) => (p.gender === 'boys' || p.gender === 'unisex') && p.productType === 'fabric-shoes' && p.schoolLevel.includes('senior-wing'));

    case 'girls-school-shoes-kindergarten':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'school-shoes' && p.schoolLevel.includes('kindergarten'));
    case 'girls-school-shoes-middle-wing':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'school-shoes' && p.schoolLevel.includes('middle-wing'));
    case 'girls-school-shoes-senior-wing':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'school-shoes' && p.schoolLevel.includes('senior-wing'));

    case 'girls-sports-shoes-kindergarten':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'sports-shoes' && p.schoolLevel.includes('kindergarten'));
    case 'girls-sports-shoes-middle-wing':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'sports-shoes' && p.schoolLevel.includes('middle-wing'));
    case 'girls-sports-shoes-senior-wing':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'sports-shoes' && p.schoolLevel.includes('senior-wing'));

    case 'girls-fabric-shoes-kindergarten':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'fabric-shoes' && p.schoolLevel.includes('kindergarten'));
    case 'girls-fabric-shoes-middle-wing':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'fabric-shoes' && p.schoolLevel.includes('middle-wing'));
    case 'girls-fabric-shoes-senior-wing':
      return productList.filter((p) => (p.gender === 'girls' || p.gender === 'unisex') && p.productType === 'fabric-shoes' && p.schoolLevel.includes('senior-wing'));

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
    case 'kindergarten':
      return productList.filter((p) => p.schoolLevel && p.schoolLevel.includes('kindergarten'));
    case 'middle-wing':
      return productList.filter((p) => p.schoolLevel && p.schoolLevel.includes('middle-wing'));
    case 'senior-wing':
      return productList.filter((p) => p.schoolLevel && p.schoolLevel.includes('senior-wing'));

    case 'boys-accessories':
      return productList.filter((p) => p.productType === 'accessories' && (p.gender === 'boys' || p.gender === 'unisex'));
    case 'girls-accessories':
      return productList.filter((p) => p.productType === 'accessories' && (p.gender === 'girls' || p.gender === 'unisex'));
    case 'kids-accessories':
    case 'accessories':
      return productList.filter((p) => p.productType === 'accessories');

    case 'bags':
      return productList.filter((p) => p.productType === 'bags');
    case 'boys-school-bags':
      return productList.filter((p) => p.productType === 'bags' && (p.gender === 'boys' || p.gender === 'unisex'));
    case 'girls-school-bags':
      return productList.filter((p) => p.productType === 'bags' && (p.gender === 'girls' || p.gender === 'unisex'));
    case 'kids-school-bags':
      return productList.filter((p) => p.productType === 'bags' && (p.gender === 'kids' || (p.schoolLevel && p.schoolLevel.includes('kindergarten'))));
    case 'school-backpacks':
    case 'multi-compartment-bags':
      return productList.filter((p) => p.productType === 'bags');

    default:
      return productList;
  }
}

export function getProductsByCollection(slug: string): Product[] {
  return filterProductsByCollection(PRODUCTS, slug);
}

export function getCollectionTitle(slug: string): { title: string; subtitle: string; category: string } {
  const map: Record<string, { title: string; subtitle: string; category: string }> = {
    'boys': { title: "Boys' School Footwear", subtitle: 'Built tough for everyday school wear, drill, and playground sport.', category: 'Boys' },
    'girls': { title: "Girls' School Footwear", subtitle: 'Uniform compliance and lasting foot support.', category: 'Girls' },
    'school-shoes': { title: 'School Uniform Shoes', subtitle: 'CBSE and ICSE uniform compliant black and white shoes for all grades.', category: 'Footwear' },
    'sports-shoes': { title: 'School Sports & PT Shoes', subtitle: 'High-cushion, non-marking athletic shoes for physical education.', category: 'Footwear' },
    'fabric-shoes': { title: 'School Canvas & Socks Shoes', subtitle: 'Breathable, comfortable shoes for daily school wear.', category: 'Footwear' },
    'kindergarten': { title: 'Kindergarten Footwear', subtitle: 'Comfortable shoes for nursery and KG students.', category: 'School Wing' },
    'middle-wing': { title: 'Middle Wing Footwear', subtitle: 'Heavy-duty footwear built for classes 1 through 8.', category: 'School Wing' },
    'senior-wing': { title: 'Senior Wing Footwear', subtitle: 'Long-lasting footwear for classes 9 through 12.', category: 'School Wing' },
  };

  return map[slug] || {
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    subtitle: 'Explore KOSKOOL school footwear.',
    category: 'Collection',
  };
}
