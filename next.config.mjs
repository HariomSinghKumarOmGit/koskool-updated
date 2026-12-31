/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    instrumentationHook: true,
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/uploads/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/collections/boys-accessories',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/girls-accessories',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/kids-accessories',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/accessories',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/bags',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/boys-bags',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/girls-bags',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/school-bags',
        destination: '/collections/school-shoes',
        permanent: true,
      },
      {
        source: '/collections/backpacks',
        destination: '/collections/school-shoes',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
