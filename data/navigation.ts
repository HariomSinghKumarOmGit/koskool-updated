export interface SubcategoryItem {
  title: string;
  href: string;
  badge?: string;
}

export interface NavColumn {
  heading: string;
  href?: string;
  items: SubcategoryItem[];
}

export interface NavItem {
  title: string;
  href: string;
  isMega?: boolean;
  hasDropdown?: boolean;
  columns?: NavColumn[];
}

export const SCHOOL_SHOE_CATEGORIES = [
  { id: 'school-uniform-shoes', title: 'School Uniform Shoes', href: '/collections/school-shoes', badge: 'Uniform' },
  { id: 'velcro', title: 'Gola Velcro', href: '/collections/velcro', badge: 'Easy Strap' },
  { id: 'laces', title: 'Gola Laces', href: '/collections/laces', badge: 'Lace-Up' },
  { id: 'knitting', title: 'Knitting', href: '/collections/knitting', badge: 'Breathable' },
];

export const CUSTOMISED_SCHOOLS = [
  { id: 'mm-public-school', title: 'MM Public School', href: '/collections/mm-public-school' },
  { id: 'yuvashakti-model-school-sec-rohini', title: 'Yuvashakti Model School Sec Rohini', href: '/collections/yuvashakti-model-school-sec-rohini' },
  { id: 'yuvashakti-model-school-budh-vihar', title: 'Yuvashakti Model School Budh Vihar', href: '/collections/yuvashakti-model-school-budh-vihar' },
  { id: 'jaspal-kaur-school', title: 'Jaspal Kaur School', href: '/collections/jaspal-kaur-school' },
  { id: 'mata-jai-kaur-school', title: 'Mata Jai Kaur School', href: '/collections/mata-jai-kaur-school' },
  { id: 'maxfort-dwarka', title: 'Maxfort Dwarka', href: '/collections/maxfort-dwarka' },
];

export const MAIN_NAVIGATION: NavItem[] = [
  // 1. COMPANY PROFILE
  {
    title: 'COMPANY PROFILE',
    href: '/about',
  },

  // 2. OUR PRODUCTS +
  {
    title: 'OUR PRODUCTS',
    href: '/collections/all',
    isMega: true,
    hasDropdown: true,
    columns: [
      {
        heading: 'School Shoes',
        href: '/collections/all',
        items: SCHOOL_SHOE_CATEGORIES.map((cat) => ({
          title: cat.title,
          href: '/collections/all',
          badge: cat.badge,
        })),
      },
      {
        heading: 'Customised (Particular Schools)',
        href: '/collections/all',
        items: CUSTOMISED_SCHOOLS.map((school) => ({
          title: school.title,
          href: '/collections/all',
        })),
      },
    ],
  },

  // 3. MORE DETAILS +
  {
    title: 'MORE DETAILS',
    href: '/about#factory',
    hasDropdown: true,
    columns: [
      {
        heading: 'Store & Support',
        href: '/about#factory',
        items: [
          { title: 'Factory & Manufacturing', href: '/about#factory' },
          { title: 'Track Order', href: '/track-order' },
          { title: 'Shipping & Delivery', href: '/policies/shipping' },
          { title: 'Returns & Size Exchange', href: '/policies/refund' },
          { title: 'FAQs', href: '/policies/faqs' },
        ],
      },
    ],
  },

  // 4. CONTACT US
  {
    title: 'CONTACT US',
    href: '/contact',
  },
];
