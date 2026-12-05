import type { Metadata } from 'next';
import { getCollectionTitle } from '@/data/products';

const REMOVED_SLUG_RE = /(accessor|bag|backpack|sandal)/i;

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const slug = params?.slug || 'all';

  if (REMOVED_SLUG_RE.test(slug)) {
    return {
      title: 'School Shoes',
      description:
        'KOSKOOL is India’s dedicated brand for durable, comfortable school shoes for boys and girls.',
      robots: {
        index: false,
        follow: false,
      },
      alternates: {
        canonical: 'https://www.koskool.com/collections/school-shoes',
      },
    };
  }

  const info = getCollectionTitle(slug);
  const title = info.title;
  const description = `${info.subtitle} Engineered by KOSKOOL for durable, comfortable everyday school shoes from kindergarten through high school.`;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | KOSKOOL`,
      description,
      url: `https://www.koskool.com/collections/${slug}`,
    },
    alternates: {
      canonical: `https://www.koskool.com/collections/${slug}`,
    },
  };
}

export default function CollectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
