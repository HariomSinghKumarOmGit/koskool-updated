'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { PRODUCTS, Product } from '@/data/products';
import ProductCard from '@/components/product/ProductCard';
import { ProductGridSkeleton } from '@/components/product/ProductSkeletons';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { getPreviewProducts } from '@/services/api';

export default function PopularBags() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const [bagProducts, setBagProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const fetchBags = () => {
      getPreviewProducts({ category: 'bags', limit: 8 })
        .then((items) => {
          if (!isMounted) return;
          if (items && items.length > 0) {
            setBagProducts(items);
          } else {
            setBagProducts((prev) =>
              prev.length > 0 ? prev : PRODUCTS.filter((p) => p.productType === 'bags')
            );
          }
        })
        .catch(() => {
          if (isMounted) {
            setBagProducts((prev) =>
              prev.length > 0 ? prev : PRODUCTS.filter((p) => p.productType === 'bags')
            );
          }
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    };

    fetchBags();

    window.addEventListener('koskool_products_updated', fetchBags);
    window.addEventListener('storage', fetchBags);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_products_updated', fetchBags);
      window.removeEventListener('storage', fetchBags);
    };
  }, []);

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const cardWidth = scrollRef.current.clientWidth < 640 ? 260 : 320;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -cardWidth * 2 : cardWidth * 2,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section className="scroll-mt-24 py-12 sm:py-16 bg-white border-b border-gray-200 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-navy-950 tracking-tight">
              Popular School Bags
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Orthopedic spine-relief padding, multi-compartment organizers, and waterproof materials designed to carry heavy school loads with ease.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-end shrink-0">
            <Link
              href="/collections/bags"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 transition group"
            >
              <span>View All Bags ({bagProducts.length})</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
            </Link>
          </div>
        </div>

        {/* Clean 2-Column Responsive Grid on Mobile - Zero Horizontal Scroll */}
        {loading && bagProducts.length === 0 ? (
          <ProductGridSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {bagProducts.slice(0, 8).map((product) => (
              <div key={product.id} className="w-full">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
