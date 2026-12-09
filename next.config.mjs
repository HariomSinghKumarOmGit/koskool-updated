/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    instrumentationHook: true,
  },
  images: {
    unoptimized: true,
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
