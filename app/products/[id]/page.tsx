'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Home, ArrowLeft } from 'lucide-react';
import { PRODUCTS, Product } from '@/data/products';
import ProductDetailView from '@/components/product/ProductDetailView';
import { ProductDetailSkeleton } from '@/components/product/ProductSkeletons';
import { getProductBySlugOrId } from '@/services/api';

function findStaticProduct(slugOrId: string): Product | null {
  if (!slugOrId) return null;
  return PRODUCTS.find((p) => p.slug === slugOrId || p.id === slugOrId) || null;
}

export default function ProductDetailPage() {
  const params = useParams();
  const slug = (params?.id as string) || '';

  const [product, setProduct] = useState<Product | null>(() => findStaticProduct(slug));
  const [loading, setLoading] = useState<boolean>(() => !findStaticProduct(slug));

  useEffect(() => {
    let isMounted = true;

    async function loadProduct(forceRefresh = false) {
      if (!slug) {
        setProduct(null);
        setLoading(false);
        return;
      }

      if (!forceRefresh) {
        const staticMatch = findStaticProduct(slug);
        setProduct(staticMatch);
        setLoading(!staticMatch);
      }

      try {
        const liveProduct = await getProductBySlugOrId(slug, { forceRefresh });
        if (isMounted && liveProduct) {
          setProduct(liveProduct);
        }
      } catch (err) {
        console.warn('Could not load dynamic product from Supabase:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProduct();

    const handleRefresh = () => {
      loadProduct(true);
    };

    window.addEventListener('koskool_products_updated', handleRefresh);
    window.addEventListener('koskool_data_updated', handleRefresh);
    window.addEventListener('storage', handleRefresh);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_products_updated', handleRefresh);
      window.removeEventListener('koskool_data_updated', handleRefresh);
      window.removeEventListener('storage', handleRefresh);
    };
  }, [slug]);

  const staticMatch = findStaticProduct(slug);
  const currentMatchesSlug = Boolean(product && (product.slug === slug || product.id === slug));
  const displayedProduct = currentMatchesSlug ? product : staticMatch;

  if (!displayedProduct && (loading || (product !== null && !currentMatchesSlug))) {
    return <ProductDetailSkeleton />;
  }

  if (!displayedProduct) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-16 bg-white">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-brand-50 text-brand-600 font-black text-3xl">
            404
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-navy-950 tracking-tight">
              Product Not Found
            </h1>
            <p className="text-sm text-gray-500">
              Sorry, we couldn&apos;t find the product you were looking for.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md transition"
            >
              <Home className="w-4 h-4" />
              <span>Back to Home</span>
            </Link>
            <Link
              href="/collections/boys"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-sm transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Browse Footwear</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <ProductDetailView key={displayedProduct.id} product={displayedProduct} isHomePage={false} />;
}
