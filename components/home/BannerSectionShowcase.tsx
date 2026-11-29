'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, ShoppingCart, Check, ArrowRight } from 'lucide-react';
import { Product, PRODUCTS } from '@/data/products';
import { ProductGridSkeleton } from '@/components/product/ProductSkeletons';
import { useCart } from '@/context/CartContext';
import {
  getBannerShowcaseSections,
  BannerShowcaseSection,
  DEFAULT_BANNER_SHOWCASE_SECTIONS,
  getAllCatalogProducts,
} from '@/services/api';

function BannerProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const [added, setAdded] = useState(false);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, product.sizes[0] || '7');
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
    }, 1200);
  };

  const imageSrc =
    product.images[0] ||
    '/images/products/school-shoes-black-dlx.jpg';

  return (
    <div className="group relative bg-white rounded-2xl border border-gray-100 hover:border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
      {/* Product Image Area with Floating Rating & Red Cart Button */}
      <div className="relative aspect-square bg-[#fbfbfb] p-3 sm:p-4 overflow-hidden">
        {/* Top-Right Star Rating Pill */}
        {(product.rating ?? 0) > 0 && (
          <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10 inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-sm border border-gray-100 shadow-sm text-[10px] sm:text-[11px] font-bold text-gray-800">
            <Star className="w-2.5 sm:w-3 h-2.5 sm:h-3 fill-amber-400 text-amber-400" />
            <span>{product.rating.toFixed(1)}</span>
          </div>
        )}

        {/* Product Photo Link */}
        <Link
          href={`/products/${product.slug}`}
          className="relative w-full h-full flex items-center justify-center block"
          title={`View ${product.name}`}
        >
          <Image
            src={imageSrc}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, 25vw"
            className="object-contain p-2 group-hover:scale-105 transition-transform duration-300"
          />
        </Link>

        {/* Floating Red Circular Add to Cart Button */}
        <button
          type="button"
          onClick={handleQuickAdd}
          className={`absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white shadow-lg transition-transform duration-200 hover:scale-110 active:scale-95 ${
            added ? 'bg-emerald-600' : 'bg-brand-600 hover:bg-brand-500'
          }`}
          title={added ? 'Added to Cart' : 'Add to Cart'}
          aria-label={`Add ${product.name} to cart`}
        >
          {added ? (
            <Check className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
          ) : (
            <ShoppingCart className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
          )}
        </button>
      </div>

      {/* Product Details */}
      <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between gap-1 sm:gap-1.5">
        <div>
          {/* Brand Header */}
          <span className="text-[9px] sm:text-[11px] font-black uppercase text-gray-400 tracking-wider">
            {product.brand}
          </span>

          {/* Product Name */}
          <Link
            href={`/products/${product.slug}`}
            className="block mt-0.5 text-xs sm:text-sm font-semibold text-gray-900 group-hover:text-brand-600 transition-colors line-clamp-2 leading-snug"
          >
            {product.name}
          </Link>
        </div>

        {/* Price */}
        <div className="pt-1 flex items-baseline gap-1">
          <span className="text-xs sm:text-sm font-extrabold text-gray-950">
            {product.price ? `From ₹ ${product.price.toFixed(2)}` : '₹ 479.00'}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function BannerSectionShowcase() {
  const [sections, setSections] = useState<BannerShowcaseSection[]>(DEFAULT_BANNER_SHOWCASE_SECTIONS);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function loadBannerSections() {
      try {
        const [loadedSections, prods] = await Promise.all([
          getBannerShowcaseSections(),
          getAllCatalogProducts(),
        ]);
        if (isMounted) {
          if (loadedSections && loadedSections.length > 0) {
            setSections(loadedSections);
          }
          if (prods && prods.length > 0) {
            setCatalog(prods);
          } else {
            setCatalog((prev) => (prev.length > 0 ? prev : PRODUCTS));
          }
        }
      } catch (err) {
        console.error('Failed to load banner showcase sections:', err);
        if (isMounted) {
          setCatalog((prev) => (prev.length > 0 ? prev : PRODUCTS));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadBannerSections();

    const handleUpdate = () => {
      loadBannerSections();
    };

    window.addEventListener('koskool_banner_showcase_updated', handleUpdate);
    window.addEventListener('koskool_products_updated', handleUpdate);
    window.addEventListener('koskool_data_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_banner_showcase_updated', handleUpdate);
      window.removeEventListener('koskool_products_updated', handleUpdate);
      window.removeEventListener('koskool_data_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const activeSections = sections
    .filter((sec) => sec.is_active !== false)
    .sort((a, b) => a.display_order - b.display_order);

  if (loading && catalog.length === 0) {
    return (
      <div className="w-full space-y-12 sm:space-y-16 py-8">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="w-full aspect-[1000/500] sm:aspect-[5760/2345] rounded-2xl sm:rounded-3xl bg-gray-100 border border-gray-100 animate-pulse" />
          <ProductGridSkeleton count={4} />
        </section>
      </div>
    );
  }

  if (activeSections.length === 0) return null;

  return (
    <div className="w-full space-y-12 sm:space-y-16 py-8">
      {activeSections.map((section) => {
        // Resolve products from catalog matching assigned productIds in order
        const sectionProducts = section.productIds
          .map((id) => catalog.find((p) => p.id === id || p.slug === id))
          .filter(Boolean) as Product[];

        // Honor gridRows setting (1 row = up to 4, 2 rows = up to 8, or all)
        const displayLimit =
          section.gridRows === 1 ? 4 : section.gridRows === 2 ? 8 : sectionProducts.length;
        const productsToRender = sectionProducts.slice(0, displayLimit);

        return (
          <section key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* 1. Creative Banner Card (Same Images + Editorial Overlay & Motion) */}
            <div className="group relative w-full rounded-2xl sm:rounded-3xl overflow-hidden border border-gray-200/80 shadow-md hover:shadow-xl transition-all duration-500">
              <Link
                href={section.bannerLink || '/collections/school-shoes'}
                className="block relative aspect-[1000/1250] sm:aspect-[5760/2345] w-full overflow-hidden"
                title={section.bannerAlt || section.title}
              >
                <picture className="w-full h-full block">
                  <source media="(max-width: 640px)" srcSet={section.bannerMobile || section.bannerDesktop} />
                  <img
                    src={section.bannerDesktop}
                    alt={section.bannerAlt || section.title}
                    className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    loading="lazy"
                  />
                </picture>

                {/* Creative Gradient & Accent Frame */}
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/35 to-transparent sm:bg-gradient-to-r sm:from-navy-950/85 sm:via-navy-950/40 sm:to-transparent" />
                <div className="absolute top-4 right-4 sm:top-6 sm:right-6 hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[10px] font-bold uppercase tracking-widest">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                  <span>KOSKOOL Official</span>
                </div>

                {/* Main Text, Sub Text & CTA */}
                <div className="absolute inset-0 flex items-end sm:items-center p-5 sm:p-10 lg:p-14">
                  <div className="max-w-lg space-y-2.5 sm:space-y-3.5">
                    <span className="inline-block text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-brand-400">
                      Aaao School Chale Hum
                    </span>

                    <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight drop-shadow-md">
                      {section.title || 'KOSKOOL School Collection'}
                    </h2>

                    <p className="text-xs sm:text-sm text-gray-200 font-medium leading-relaxed max-w-md drop-shadow">
                      Engineered for daily assembly, playground grip, and all-day comfort across every school grade.
                    </p>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-white text-navy-950 group-hover:bg-brand-600 group-hover:text-white text-xs sm:text-sm font-bold shadow-lg transition-colors duration-300">
                        <span>Explore Collection</span>
                        <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </div>

            {/* 2. Responsive Product Grid (4 items per row on Desktop, 2 on Mobile - neatly forming 2 rows when 8 products) */}
            {productsToRender.length > 0 && (
              <div className="mt-6 sm:mt-8 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6">
                {productsToRender.map((product) => (
                  <BannerProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
