import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/admin/',
          '/api/',
          '/checkout',
          '/account',
          '/cart',
          '/collections/boys-accessories',
          '/collections/girls-accessories',
          '/collections/kids-accessories',
          '/collections/accessories',
          '/collections/bags',
          '/collections/boys-bags',
          '/collections/girls-bags',
          '/collections/school-bags',
          '/collections/backpacks',
        ],
      },
    ],
    sitemap: 'https://www.koskool.com/sitemap.xml',
  };
}
