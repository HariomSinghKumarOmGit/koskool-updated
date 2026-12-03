'use client';

import React, { useState, useEffect } from 'react';
import { PRODUCTS, Product } from '@/data/products';
import ProductDetailView from '@/components/product/ProductDetailView';
import { ProductDetailSkeleton } from '@/components/product/ProductSkeletons';
import { getFeaturedSpotlightConfig, getProductById, FeaturedSpotlightConfig } from '@/services/api';

export default function FeaturedProductShowcase() {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [config, setConfig] = useState<FeaturedSpotlightConfig>({
    productSlug: 'school-shoes-black-dlx',
    badge: 'Trending Product Spotlight',
    subtitle: 'Scroll images on left • Sticky order details on right',
  });

  useEffect(() => {
    let isMounted = true;
    async function loadSpotlight(forceRefresh = false) {
      try {
        const cfg = await getFeaturedSpotlightConfig();
        if (isMounted && cfg) {
          setConfig(cfg);
          if (cfg.productSlug) {
            const found = await getProductById(cfg.productSlug, { forceRefresh });
            if (isMounted && found) {
              setProduct(found);
              return;
            }
          }
        }
        if (isMounted) {
          setProduct(
            (prev) =>
              prev ||
              PRODUCTS.find((p) => p.slug === 'school-shoes-black-dlx') ||
              PRODUCTS[0]
          );
        }
      } catch (e) {
        console.error('Failed to load spotlight product:', e);
        if (isMounted) {
          setProduct(
            (prev) =>
              prev ||
              PRODUCTS.find((p) => p.slug === 'school-shoes-black-dlx') ||
              PRODUCTS[0]
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadSpotlight();

    const handleUpdate = () => {
      loadSpotlight(true);
    };

    window.addEventListener('koskool_homepage_config_updated', handleUpdate);
    window.addEventListener('koskool_data_updated', handleUpdate);
    window.addEventListener('koskool_products_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_homepage_config_updated', handleUpdate);
      window.removeEventListener('koskool_data_updated', handleUpdate);
      window.removeEventListener('koskool_products_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return (
    <section className="py-12 bg-white border-t border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <h2 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
          Featured Product
        </h2>
      </div>

      {loading && !product ? (
        <ProductDetailSkeleton isHomePage={true} />
      ) : product ? (
        <ProductDetailView key={product.id} product={product} isHomePage={true} />
      ) : null}
    </section>
  );
}
