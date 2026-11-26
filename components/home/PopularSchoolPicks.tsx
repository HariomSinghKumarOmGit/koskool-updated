'use client';

import React, { useState, useRef, useEffect } from 'react';
import { PRODUCTS, Product } from '@/data/products';
import ProductCard from '@/components/product/ProductCard';
import { ProductGridSkeleton } from '@/components/product/ProductSkeletons';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPreviewProducts, getCategories, Category } from '@/services/api';

export default function PopularSchoolPicks() {
  const [activeTab, setActiveTab] = useState<string>('all');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [dynamicCategories, setDynamicCategories] = useState<Category[]>([]);

  useEffect(() => {
    let isMounted = true;
    getCategories().then((cats) => {
      if (isMounted && cats && cats.length > 0) {
        setDynamicCategories(cats);
      }
    });

    const handleUpdate = () => {
      getCategories().then((cats) => {
        if (isMounted && cats && cats.length > 0) {
          setDynamicCategories(cats);
        }
      });
    };

    window.addEventListener('koskool_categories_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener('koskool_categories_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const tabs = [
    { id: 'all', label: 'All Picks' },
    ...(dynamicCategories.length > 0
      ? dynamicCategories
          .filter((c) => c.is_active !== false)
          .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
          .map((c) => ({ id: c.slug, label: c.name }))
      : [
          { id: 'school-shoes', label: 'School Uniform Shoes' },
          { id: 'sports-shoes', label: 'PT & Sports Shoes' },
          { id: 'fabric-shoes', label: 'Fabric & Canvas Shoes' },
          { id: 'bags', label: 'School Backpacks' },
          { id: 'accessories', label: 'Student Accessories' },
        ]),
  ];

  // Load preview products with minimal images to save Supabase egress & client memory
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const fetchItems = () => {
      setLoading(true);
      getPreviewProducts({
        filter: 'all',
        category: activeTab === 'all' ? 'all' : activeTab,
        limit: 12,
      })
        .then((items) => {
          if (!isMounted) return;
          if (items && items.length > 0) {
            setProducts(items);
          } else if (activeTab === 'all') {
            setProducts(PRODUCTS.filter((p) => p.isPopular).slice(0, 10));
          } else {
            setProducts([]);
          }
        })
        .catch(() => {
          if (isMounted && activeTab === 'all') {
            setProducts((prev) =>
              prev.length > 0 ? prev : PRODUCTS.filter((p) => p.isPopular).slice(0, 10)
            );
          }
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    };

    fetchItems();

    window.addEventListener('koskool_products_updated', fetchItems);
    window.addEventListener('storage', fetchItems);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_products_updated', fetchItems);
      window.removeEventListener('storage', fetchItems);
    };
  }, [activeTab]);

  const filteredProducts = products;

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
    <section className="scroll-mt-24 py-12 sm:py-16 bg-gray-50 border-b border-gray-200 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8 space-y-2 max-w-2xl text-left">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-navy-950 tracking-tight">
            Popular School Picks
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            The most sought-after school shoes, drill canvas, sports trainers, and classroom essentials across India.
          </p>
        </div>

        {/* Interactive Filtering Tabs - Wrapping naturally, zero horizontal scroll */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
              }}
              className={`px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-bold rounded-xl transition ${
                activeTab === tab.id
                  ? 'bg-navy-950 text-white shadow-md'
                  : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Clean 2-Column Responsive Grid on Mobile - Zero Horizontal Scroll */}
        {loading ? (
          <ProductGridSkeleton count={8} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {filteredProducts.slice(0, 8).map((product) => (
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
