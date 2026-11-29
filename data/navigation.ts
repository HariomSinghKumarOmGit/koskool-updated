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
  columns?: NavColumn[];
}

export const MAIN_NAVIGATION: NavItem[] = [
  // 1. BOYS
  {
    title: 'BOYS',
    href: '/collections/boys',
    isMega: true,
    columns: [
      {
        heading: 'School Shoes',
        href: '/collections/boys-school-shoes-middle-wing',
        items: [
          { title: 'Kindergarten', href: '/collections/boys-school-shoes-kindergarten', badge: 'Velcro' },
          { title: 'Middle Wing', href: '/collections/boys-school-shoes-middle-wing', badge: 'Popular' },
          { title: 'Senior Wing', href: '/collections/boys-school-shoes-senior-wing' },
        ],
      },
      {
        heading: 'Sports Shoes',
        href: '/collections/boys-sports-shoes-middle-wing',
        items: [
          { title: 'Kindergarten', href: '/collections/boys-sports-shoes-kindergarten' },
          { title: 'Middle Wing', href: '/collections/boys-sports-shoes-middle-wing', badge: 'PT Approved' },
          { title: 'Senior Wing', href: '/collections/boys-sports-shoes-senior-wing' },
        ],
      },
      {
        heading: 'Fabric Shoes',
        href: '/collections/boys-fabric-shoes-middle-wing',
        items: [
          { title: 'Kindergarten', href: '/collections/boys-fabric-shoes-kindergarten' },
          { title: 'Middle Wing', href: '/collections/boys-fabric-shoes-middle-wing' },
          { title: 'Senior Wing', href: '/collections/boys-fabric-shoes-senior-wing', badge: 'Drill' },
        ],
      },
    ],
  },

  // 2. GIRLS
  {
    title: 'GIRLS',
    href: '/collections/girls',
    isMega: true,
    columns: [
      {
        heading: 'School Shoes',
        href: '/collections/girls-school-shoes-middle-wing',
        items: [
          { title: 'Kindergarten', href: '/collections/girls-school-shoes-kindergarten', badge: 'Mary Jane' },
          { title: 'Middle Wing', href: '/collections/girls-school-shoes-middle-wing', badge: 'Popular' },
          { title: 'Senior Wing', href: '/collections/girls-school-shoes-senior-wing' },
        ],
      },
      {
        heading: 'Sports Shoes',
        href: '/collections/girls-sports-shoes-middle-wing',
        items: [
          { title: 'Kindergarten', href: '/collections/girls-sports-shoes-kindergarten' },
          { title: 'Middle Wing', href: '/collections/girls-sports-shoes-middle-wing', badge: 'PT Approved' },
          { title: 'Senior Wing', href: '/collections/girls-sports-shoes-senior-wing' },
        ],
      },
      {
        heading: 'Fabric Shoes',
        href: '/collections/girls-fabric-shoes-middle-wing',
        items: [
          { title: 'Kindergarten', href: '/collections/girls-fabric-shoes-kindergarten' },
          { title: 'Middle Wing', href: '/collections/girls-fabric-shoes-middle-wing' },
          { title: 'Senior Wing', href: '/collections/girls-fabric-shoes-senior-wing' },
        ],
      },
    ],
  },

  // 3. ABOUT
  {
    title: 'ABOUT',
    href: '/about',
  },
];
