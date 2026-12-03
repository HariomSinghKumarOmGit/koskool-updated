'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Product, PRODUCTS, getProductPriceForSize } from '@/data/products';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import ProductCard from '@/components/product/ProductCard';
import ProductReviewsSection from '@/components/product/ProductReviewsSection';
import { getColorStyle } from '@/data/colors';
import { getSavedColors } from '@/services/api';
import {
  Star,
  Ruler,
  Plus,
  Minus,
  HelpCircle,
  Mail,
  ChevronRight,
  ChevronDown,
  FileText,
  Info,
  ShieldCheck,
  Check,
  Truck,
  RotateCcw,
} from 'lucide-react';

interface ProductDetailViewProps {
  product?: Product;
  isHomePage?: boolean;
}

export default function ProductDetailView({ product: initialProduct, isHomePage = false }: ProductDetailViewProps) {
  const router = useRouter();
  const { addToCart, removePromoCode, shippingSettings } = useCart();
  const { user, openAuthModal } = useAuth();

  // Find featured or requested product
  const defaultProduct = PRODUCTS.find((p) => p.slug === 'school-shoes-black-dlx') || PRODUCTS[0];
  const product = initialProduct || defaultProduct;

  const [liveStats, setLiveStats] = useState<{ rating: number; reviewCount: number } | null>(null);
  const displayRating = liveStats?.rating ?? product.rating ?? 4.8;
  const displayReviewCount = liveStats?.reviewCount ?? product.reviewCount ?? 100;

  const categoryOptions = React.useMemo(() => {
    if (product.categoryOptions && product.categoryOptions.length > 0) {
      return product.categoryOptions;
    }
    const g = product.gender?.toLowerCase();
    if (g === 'women' || g === 'womens') return ['WOMENS', 'GIRLS'];
    if (g === 'girls') return ['GIRLS', 'WOMENS'];
    if (g === 'boys') return ['BOYS', 'MENS'];
    if (g === 'mens') return ['MENS', 'BOYS'];
    if (g === 'kids') return ['KIDS', 'BOYS', 'GIRLS'];
    if (g === 'unisex') return ['UNISEX', 'BOYS', 'GIRLS'];
    return [product.gender?.toUpperCase() || 'GENERAL'];
  }, [product]);

  const [selectedColour, setSelectedColour] = useState<string>(product.primaryColour || 'Tan');
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    if (product.categoryOptions?.[0]) return product.categoryOptions[0];
    const g = product.gender?.toLowerCase();
    if (g === 'women' || g === 'womens') return 'WOMENS';
    if (g === 'girls') return 'GIRLS';
    if (g === 'boys') return 'BOYS';
    if (g === 'mens') return 'MENS';
    if (g === 'kids') return 'KIDS';
    return product.gender?.toUpperCase() || 'BOYS';
  });

  React.useEffect(() => {
    if (product) {
      setSelectedColour(product.primaryColour || 'Tan');
      const g = product.gender?.toLowerCase();
      const defaultCat = product.categoryOptions?.[0] || 
        (g === 'women' || g === 'womens' ? 'WOMENS' :
         g === 'girls' ? 'GIRLS' :
         g === 'boys' ? 'BOYS' :
         g === 'mens' ? 'MENS' :
         g === 'kids' ? 'KIDS' : (product.gender?.toUpperCase() || 'BOYS'));
      setSelectedCategory(defaultCat);
      setSelectedSize(product.sizes?.[0] || '6');
    }
  }, [product]);

  React.useEffect(() => {
    if (categoryOptions.length > 0 && !categoryOptions.includes(selectedCategory)) {
      setSelectedCategory(categoryOptions[0]);
    }
  }, [categoryOptions, selectedCategory]);

  const [selectedSize, setSelectedSize] = useState<string>(product.sizes[0] || '6');
  const [quantity, setQuantity] = useState<number>(1);
  const [showSizeModal, setShowSizeModal] = useState<boolean>(false);
  const [addedToCart, setAddedToCart] = useState<boolean>(false);
  const [openAccordion, setOpenAccordion] = useState<'details' | 'additional' | 'faqs' | null>(null);
  const [activeMobileImg, setActiveMobileImg] = useState<number>(0);
  const [currentUrl, setCurrentUrl] = useState<string>('');

  // Image loading skeleton states
  const [heroImageLoading, setHeroImageLoading] = useState(true);
  const [loadedDesktopImages, setLoadedDesktopImages] = useState<Record<number, boolean>>({});
  const [loadedThumbnails, setLoadedThumbnails] = useState<Record<number, boolean>>({});
  const [, setColorsLoadedTick] = useState(0);

  React.useEffect(() => {
    getSavedColors().then(() => setColorsLoadedTick((t) => t + 1)).catch(() => {});
  }, []);

  React.useEffect(() => {
    setHeroImageLoading(true);
  }, [activeMobileImg, product?.id]);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentUrl(window.location.href);
    }
  }, []);

  // Mobile image touch swipe handling
  const touchStartRef = React.useRef<number | null>(null);
  const touchEndRef = React.useRef<number | null>(null);

  const handleMobileTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = e.targetTouches[0].clientX;
    touchEndRef.current = null;
  };

  const handleMobileTouchMove = (e: React.TouchEvent) => {
    touchEndRef.current = e.targetTouches[0].clientX;
  };

  const handleMobileTouchEnd = (totalImgs: number) => {
    if (touchStartRef.current !== null && touchEndRef.current !== null) {
      const diff = touchStartRef.current - touchEndRef.current;
      if (diff > 40) {
        setActiveMobileImg((prev) => (prev + 1) % totalImgs);
      } else if (diff < -40) {
        setActiveMobileImg((prev) => (prev - 1 + totalImgs) % totalImgs);
      }
    }
    touchStartRef.current = null;
    touchEndRef.current = null;
  };

  const handleAddToCart = () => {
    addToCart(product, selectedSize, selectedColour, quantity);
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const handleBuyItNow = () => {
    removePromoCode();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('reset_cart_promocode'));
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    addToCart(product, selectedSize, selectedColour, quantity);
    if (!user) {
      openAuthModal(() => router.push('/checkout'));
    } else {
      router.push('/checkout');
    }
  };

  // Color variants setup: use product variants, colours, or primaryColour without hardcoded fallbacks
  const colorVariants = React.useMemo(() => {
    const list: { name: string; image?: string; hex?: string; slug?: string }[] = [];
    const seen = new Set<string>();

    if (product.colorVariants && product.colorVariants.length > 0) {
      product.colorVariants.forEach((v) => {
        const key = v.name.trim().toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(v);
        }
      });
    }

    if (product.colours && product.colours.length > 0) {
      product.colours.forEach((c, i) => {
        const key = c.trim().toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            name: c.trim(),
            image: product.images[i] || product.images[0],
          });
        }
      });
    }

    if (list.length === 0 && product.primaryColour) {
      list.push({
        name: product.primaryColour,
        image: product.images[0],
      });
    }

    return list;
  }, [product]);

  const orderedColorVariants = React.useMemo(() => {
    const activeKey = (selectedColour || product.primaryColour || '').trim().toLowerCase();
    if (!activeKey) return colorVariants;
    const idx = colorVariants.findIndex((v) => v.name.trim().toLowerCase() === activeKey);
    if (idx <= 0) return colorVariants;
    return [colorVariants[idx], ...colorVariants.slice(0, idx), ...colorVariants.slice(idx + 1)];
  }, [colorVariants, selectedColour, product.primaryColour]);

  // Images for current selection
  const galleryImages = product.images.length > 0 ? product.images : [
    '/images/products/school-shoes-black-dlx.jpg',
  ];

  const activePrice = getProductPriceForSize(product, selectedSize);

  const recommendedProducts = PRODUCTS.filter(
    (p) => p.id !== product.id && (p.gender === product.gender || p.productType === product.productType)
  ).slice(0, 4);

  const productSpecs = React.useMemo(() => {
    if (product.specifications && product.specifications.length > 0) {
      return product.specifications.filter((s) => s.label?.trim() || s.value?.trim());
    }
    const rows: { label: string; value: string }[] = [];
    if (product.features?.[0]) rows.push({ label: 'Feature', value: product.features[0] });
    rows.push({
      label: 'Product Type',
      value: (product.productType || 'school-shoes').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    });
    if (product.material) rows.push({ label: 'Material', value: product.material });
    if (product.closureType) rows.push({ label: 'Closure', value: product.closureType });
    rows.push({ label: 'Season', value: 'Any Season' });
    rows.push({
      label: 'Size',
      value: product.sizes?.length ? `Standard (${product.sizes[0]} - ${product.sizes[product.sizes.length - 1]})` : 'Standard',
    });
    rows.push({ label: 'Color', value: selectedColour || product.primaryColour || 'Black' });
    rows.push({ label: 'Warranty', value: '6 Months' });
    return rows;
  }, [product, selectedColour]);

  const productTradeInfo = React.useMemo(() => {
    if (product.tradeInfo && product.tradeInfo.length > 0) {
      return product.tradeInfo.filter((t) => t.label?.trim() || t.value?.trim());
    }
    return [
      { label: 'Minimum Order Quantity', value: '1 Pair (Retail) / 100+ Pairs (Institutional)' },
      { label: 'Supply Ability', value: '1000 Pairs Per Week' },
      { label: 'Delivery Time', value: '2 - 6 Working Days' },
    ];
  }, [product]);

  const productFaqs = React.useMemo(() => {
    if (product.faqs && product.faqs.length > 0) {
      return product.faqs.filter((f) => f.question?.trim() && f.answer?.trim());
    }
    return [
      {
        question: `How do I choose the right size for ${product.name}?`,
        answer:
          'Use the Size Chart above the size selector to measure foot length in centimeters from heel to longest toe for an accurate school uniform fit.',
      },
      {
        question: 'What material and build quality does this footwear use?',
        answer: `${product.material || 'Durable school-grade upper with anti-slip outsole'}, designed for daily school wear, comfort, and playground durability.`,
      },
      {
        question: 'Is bulk or school institutional supply available?',
        answer:
          'Yes, KOSKOOL supplies directly from our Bawana Industrial Area, Delhi manufacturing unit for schools, dealers, and bulk uniform orders.',
      },
      {
        question: 'What is the shipping and exchange/warranty policy?',
        answer:
          product.shippingInfo ||
          'Orders typically dispatch quickly with 2 to 6 working days delivery, backed by our 7-day easy exchange policy and quality warranty against manufacturing defects.',
      },
    ];
  }, [product]);

  return (
    <div className={`bg-white overflow-x-hidden w-full max-w-full ${isHomePage ? '' : 'min-h-screen'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
        {/* Breadcrumb Navigation */}
        {!isHomePage && (
          <nav className="flex items-center gap-2 text-xs text-gray-500">
            <Link href="/" className="hover:text-brand-600 transition">Home</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
            <Link href={`/collections/${product.gender}`} className="capitalize hover:text-brand-600 transition">
              {product.gender}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
            <span className="font-semibold text-gray-900 truncate max-w-xs">{product.name}</span>
          </nav>
        )}

        {/* 2-Column Product Section:
            Left: Image Gallery (scrolling naturally)
            Right: Sticky Product Information (pinned until last image is scrolled) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start relative">
          
          {/* ================= LEFT GALLERY: MOBILE CAROUSEL & DESKTOP GRID ================= */}
          <div className="lg:col-span-7">
            {/* Mobile View: Single hero image with touch swipe & thumbnail row */}
            <div className="lg:hidden space-y-3">
              <div
                className="relative aspect-square bg-[#fbfbfb] rounded-2xl overflow-hidden border border-gray-100 flex items-center justify-center p-4 shadow-sm touch-pan-y"
                onTouchStart={handleMobileTouchStart}
                onTouchMove={handleMobileTouchMove}
                onTouchEnd={() => handleMobileTouchEnd(galleryImages.length)}
              >
                {/* Mobile Hero Loading Skeleton */}
                {heroImageLoading && (
                  <div className="absolute inset-0 z-10 bg-gradient-to-r from-gray-100 via-gray-200/70 to-gray-100 animate-pulse flex flex-col items-center justify-center gap-2">
                    <div className="w-10 h-10 border-2 border-gray-300 border-t-brand-600 rounded-full animate-spin" />
                    <span className="text-[10px] font-bold text-gray-400">Loading view...</span>
                  </div>
                )}
                <Image
                  src={galleryImages[activeMobileImg] || galleryImages[0]}
                  alt={`${product.name} view ${activeMobileImg + 1}`}
                  fill
                  priority
                  sizes="(max-width: 640px) 100vw, 500px"
                  className={`object-contain p-3 transition-opacity duration-300 ${heroImageLoading ? 'opacity-0' : 'opacity-100'}`}
                  onLoad={() => setHeroImageLoading(false)}
                />
                {(product.discountPercent ?? 0) > 0 && (
                  <span className="absolute top-3 left-3 z-20 bg-[#e86b62] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-md shadow">
                    {product.discountPercent}% OFF
                  </span>
                )}
                {/* Photo counter */}
                <span className="absolute top-3 right-3 z-20 bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                  {activeMobileImg + 1} / {galleryImages.length}
                </span>

                {/* Mobile Prev / Next Buttons */}
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setHeroImageLoading(true);
                        setActiveMobileImg((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
                      }}
                      className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/80 shadow border border-gray-200 flex items-center justify-center text-gray-800 active:scale-95 transition"
                      aria-label="Previous Image"
                    >
                      &lsaquo;
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHeroImageLoading(true);
                        setActiveMobileImg((prev) => (prev + 1) % galleryImages.length);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/80 shadow border border-gray-200 flex items-center justify-center text-gray-800 active:scale-95 transition"
                      aria-label="Next Image"
                    >
                      &rsaquo;
                    </button>
                  </>
                )}
              </div>

              {/* Thumbnails Row for Mobile - Wrapping cleanly with skeletons */}
              {galleryImages.length > 1 && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {galleryImages.map((imgSrc, idx) => {
                    const isThumbLoaded = loadedThumbnails[idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (activeMobileImg !== idx) {
                            setHeroImageLoading(true);
                            setActiveMobileImg(idx);
                          }
                        }}
                        className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 overflow-hidden bg-[#fbfbfb] shrink-0 p-1 transition-all ${
                          activeMobileImg === idx
                            ? 'border-gray-950 ring-1 ring-gray-950 scale-105'
                            : 'border-gray-200 hover:border-gray-400 opacity-70'
                        }`}
                      >
                        {!isThumbLoaded && (
                          <div className="absolute inset-0 bg-gray-200 animate-pulse" />
                        )}
                        <Image
                          src={imgSrc}
                          alt={`Thumbnail ${idx + 1}`}
                          fill
                          className={`object-contain p-0.5 transition-opacity duration-200 ${isThumbLoaded ? 'opacity-100' : 'opacity-0'}`}
                          sizes="56px"
                          onLoad={() => setLoadedThumbnails((prev) => ({ ...prev, [idx]: true }))}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Desktop View: 2-column image grid with loading skeletons */}
            <div className="hidden lg:grid grid-cols-2 gap-3 sm:gap-4">
              {galleryImages.map((imgSrc, idx) => {
                const isLoaded = loadedDesktopImages[idx];
                return (
                  <div
                    key={idx}
                    className="relative aspect-square bg-[#fbfbfb] rounded-2xl overflow-hidden border border-gray-100 flex items-center justify-center p-3 sm:p-4 group shadow-sm hover:shadow-md transition-shadow"
                  >
                    {!isLoaded && (
                      <div className="absolute inset-0 z-10 bg-gradient-to-r from-gray-100 via-gray-200/70 to-gray-100 animate-pulse flex flex-col items-center justify-center gap-1.5">
                        <div className="w-8 h-8 border-2 border-gray-300 border-t-brand-600 rounded-full animate-spin" />
                        <span className="text-[10px] font-bold text-gray-400">Loading view...</span>
                      </div>
                    )}
                    <Image
                      src={imgSrc}
                      alt={`${product.name} view ${idx + 1}`}
                      fill
                      priority={idx < 2}
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 45vw, 35vw"
                      className={`object-contain p-2 group-hover:scale-105 transition-all duration-300 ${
                        isLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                      onLoad={() => setLoadedDesktopImages((prev) => ({ ...prev, [idx]: true }))}
                    />
                    {idx === 0 && product.discountPercent && (
                      <span className="absolute top-3 left-3 z-20 bg-[#e86b62] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-md shadow">
                        {product.discountPercent}% OFF
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ================= RIGHT COLUMN: STICKY PRODUCT INFO & TABS ================= */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5 self-start bg-white z-10 pb-6">
            
            {/* 1. Brand Tag */}
            <div className="text-xs uppercase tracking-wider text-gray-700 font-bold">
              {product.brand}
            </div>

            {/* 2. Title & Pricing (Real Price and Crossed-out Original MRP matching Image 3) */}
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3 flex-wrap pt-0.5">
                {/* Real / Selling Price */}
                <div className="flex items-baseline font-black text-gray-950">
                  <span className="text-xl sm:text-2xl font-bold mr-0.5 leading-none">₹</span>
                  <span className="text-3xl sm:text-4xl tracking-tight leading-none">
                    {Math.floor(activePrice) === activePrice
                      ? activePrice.toLocaleString('en-IN')
                      : activePrice.toFixed(2)}
                  </span>
                </div>

                {/* Strikethrough / Crossed-out Original Price */}
                {product.originalPrice && product.originalPrice > activePrice && (
                  <span className="text-lg sm:text-xl text-gray-500 line-through font-semibold decoration-gray-600 decoration-[1.5px]">
                    ₹{Math.floor(product.originalPrice) === product.originalPrice
                      ? product.originalPrice.toLocaleString('en-IN')
                      : product.originalPrice.toFixed(2)}
                  </span>
                )}

                {/* Discount Percentage Badge */}
                {(product.discountPercent || (product.originalPrice && product.originalPrice > activePrice)) && (
                  <span className="text-xs font-black text-brand-600 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-md uppercase">
                    {product.discountPercent || Math.round(((product.originalPrice - activePrice) / product.originalPrice) * 100)}% OFF
                  </span>
                )}

                <span className="text-xs text-gray-500 font-normal">
                  (Inclusive of all taxes)
                </span>
              </div>

              {/* Shipping Info Badge */}
              <div className="flex items-center gap-1.5 text-xs font-semibold pt-0.5">
                <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                {!shippingSettings.shippingEnabled ? (
                  <span className="text-emerald-700">Free Shipping across store</span>
                ) : product.shippingCharge === 0 ? (
                  <span className="text-emerald-700">Free Shipping on this product</span>
                ) : product.shippingCharge !== undefined && product.shippingCharge !== null ? (
                  <span className="text-gray-700">Shipping charge: ₹{product.shippingCharge}</span>
                ) : shippingSettings.freeShippingThreshold > 0 && activePrice >= shippingSettings.freeShippingThreshold ? (
                  <span className="text-emerald-700">Eligible for Free Shipping</span>
                ) : shippingSettings.freeShippingThreshold > 0 ? (
                  <span className="text-gray-600">
                    Shipping ₹{shippingSettings.defaultShippingCharge} (Free on orders ₹{shippingSettings.freeShippingThreshold}+)
                  </span>
                ) : (
                  <span className="text-gray-600">
                    Shipping charge: ₹{shippingSettings.defaultShippingCharge}
                  </span>
                )}
              </div>

              {/* 3. Star Reviews */}
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('product-reviews');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                  }
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('koskool_expand_reviews'));
                  }
                }}
                className="flex items-center gap-1.5 pt-0.5 group cursor-pointer text-left focus:outline-none"
                title="Click to view all ratings & customer reviews"
              >
                <div className="flex items-center">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 transition ${
                        i < Math.floor(displayRating)
                          ? 'fill-amber-400 text-amber-400'
                          : i < displayRating
                          ? 'fill-amber-300 text-amber-300'
                          : 'fill-gray-200 text-gray-200'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-gray-700 font-semibold ml-1 group-hover:text-brand-600 transition">
                  {displayRating} ({displayReviewCount} reviews)
                </span>
                <span className="text-[11px] text-brand-600 font-bold underline ml-1 hidden sm:inline">
                  Customer Reviews &rarr;
                </span>
              </button>
            </div>

            {/* 4. Colour Swatches */}
            {orderedColorVariants.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-xs text-gray-900 font-medium">
                  Colour: <span className="font-semibold text-gray-950">{selectedColour}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {orderedColorVariants.map((variant) => {
                    const isSelected = selectedColour.trim().toLowerCase() === variant.name.trim().toLowerCase();
                    return (
                      <button
                        key={variant.name}
                        type="button"
                        onClick={() => {
                          if (variant.slug && variant.slug !== product.slug) {
                            router.push(`/products/${variant.slug}`);
                          } else {
                            setSelectedColour(variant.name);
                          }
                        }}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-all duration-300 cursor-pointer ${
                          isSelected
                            ? 'border-red-600 bg-red-50/40 font-bold text-gray-950 shadow-sm ring-1 ring-red-600/20'
                            : 'border-gray-200 bg-white hover:border-gray-400 text-gray-700 font-medium'
                        }`}
                        aria-label={`Select colour ${variant.name}`}
                        title={variant.name}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 inline-block shrink-0 shadow-xs"
                          style={getColorStyle(variant.name, variant.hex)}
                        />
                        <span>{variant.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. Category Selection */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                CATEGORY: {selectedCategory}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {categoryOptions.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-5 py-2 text-xs font-bold rounded-md transition-all ${
                        isSelected
                          ? 'bg-[#374151] text-white shadow-sm ring-1 ring-[#374151]'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. Size Chart Link & Size Selector */}
            <div className="space-y-2.5 pt-1">
              <div>
                <button
                  type="button"
                  onClick={() => setShowSizeModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-900 hover:text-brand-600 transition underline underline-offset-4"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Size Chart</span>
                </button>
              </div>

              <div className="text-xs text-gray-900 font-medium">
                Select a Size:
              </div>

              <div className="flex flex-wrap gap-2">
                {product.sizes.map((sz) => {
                  const isSelected = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`w-11 h-11 rounded-md text-xs sm:text-sm font-semibold border transition-all flex items-center justify-center ${
                        isSelected
                          ? 'border-2 border-gray-950 bg-white text-gray-950 shadow-sm'
                          : 'border-gray-200 bg-white text-gray-800 hover:border-gray-400'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7. Quantity Stepper & Select An Option (Add To Cart) */}
            <div className="flex items-center gap-3 pt-2">
              {/* Stepper < 1 > */}
              <div className="flex items-center border border-gray-300 rounded-full px-3 py-2 bg-white text-gray-800">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="text-gray-500 hover:text-gray-950 text-sm font-bold px-1 transition"
                  aria-label="Decrease quantity"
                >
                  &lsaquo;
                </button>
                <span className="px-3 text-xs font-bold text-gray-900 min-w-[24px] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="text-gray-500 hover:text-gray-950 text-sm font-bold px-1 transition"
                  aria-label="Increase quantity"
                >
                  &rsaquo;
                </button>
              </div>

              {/* Select an option Button */}
              <button
                type="button"
                onClick={handleAddToCart}
                className="flex-1 py-2.5 px-6 rounded-full border border-red-600 text-red-600 hover:bg-red-50 text-xs font-bold tracking-wide transition text-center flex items-center justify-center gap-1.5"
              >
                {addedToCart ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Added to Cart!</span>
                  </>
                ) : (
                  <span>Add to Cart</span>
                )}
              </button>
            </div>

            {/* 8. Full-width "Buy It Now" Button */}
            <div>
              <button
                type="button"
                onClick={handleBuyItNow}
                className="w-full bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-bold text-sm py-3.5 px-6 rounded-full shadow-md hover:shadow-lg transition text-center tracking-wide"
              >
                Buy It Now
              </button>
            </div>

            {/* 9. Share Links & Need Help */}
            <div className="flex items-center justify-between text-xs text-gray-700 pt-3">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-gray-700">Share:</span>
                
                {/* Facebook */}
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 hover:text-blue-600 transition font-bold"
                  aria-label="Share on Facebook"
                  suppressHydrationWarning
                >
                  f
                </a>

                {/* Twitter / X */}
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(product.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 hover:text-black transition font-bold"
                  aria-label="Share on X"
                >
                  &#120143;
                </a>

                {/* Pinterest */}
                <a
                  href={`https://pinterest.com/pin/create/button/?description=${encodeURIComponent(product.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 hover:text-red-600 transition font-bold"
                  aria-label="Share on Pinterest"
                >
                  p
                </a>

                {/* WhatsApp */}
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Check out ${product.name} on KOSKOOL: ` + currentUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 hover:text-emerald-600 transition"
                  aria-label="Share on WhatsApp"
                  suppressHydrationWarning
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.312.045-.697.073-2.127-.518-1.74-.72-2.883-2.482-2.97-2.597-.087-.116-.708-.941-.708-1.792s.448-1.27.607-1.444c.159-.175.348-.217.464-.217.116 0 .232.001.333.006.106.005.249-.04.39.299.144.348.492 1.2.535 1.287.043.087.072.189.014.305-.058.116-.087.189-.174.29-.087.102-.182.227-.26.305-.089.088-.182.184-.078.363.104.179.462.763.992 1.235.683.608 1.26.797 1.439.885.179.088.283.073.388-.047.106-.119.454-.529.576-.711.12-.181.242-.152.406-.091.164.061 1.04.49 1.218.578.179.089.298.132.342.207.044.075.044.436-.1.841z"/>
                  </svg>
                </a>

                {/* Email */}
                <a
                  href={`mailto:?subject=${encodeURIComponent(product.name)}&body=${encodeURIComponent('Check out this product: ' + product.name)}`}
                  className="text-gray-600 hover:text-gray-950 transition"
                  aria-label="Share via Email"
                >
                  <Mail className="w-4 h-4" />
                </a>
              </div>

              {/* Need help? */}
              <a
                href="https://wa.me/918130458265"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-950 font-semibold"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Need help?</span>
              </a>
            </div>

            {/* 10. Collapsible View Details, Additional Details & FAQs Accordion */}
            <div className="pt-2 border-t border-b border-gray-200 divide-y divide-gray-200">
              {/* Row 1: View Details (Specifications & Trade Info) */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'details' ? null : 'details')}
                  className="w-full flex items-center justify-between py-3.5 text-left group transition-colors cursor-pointer"
                  aria-expanded={openAccordion === 'details'}
                >
                  <span className="inline-flex items-center gap-2.5 text-sm font-bold text-navy-950 group-hover:text-red-600 transition-colors">
                    <FileText className="w-4 h-4 text-red-600 shrink-0" />
                    <span>View Details</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-500 group-hover:text-red-600 transition-transform duration-200 ${
                      openAccordion === 'details' ? 'rotate-180 text-red-600' : ''
                    }`}
                  />
                </button>

                {openAccordion === 'details' && (
                  <div className="pb-4 space-y-5 animate-fadeIn">
                    {/* Specification Table */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-950">
                        {product.name} Specification
                      </h4>
                      <div className="rounded-xl border border-gray-200 overflow-hidden">
                        <table className="w-full text-xs text-left border-collapse">
                          <tbody className="divide-y divide-gray-200">
                            {productSpecs.map((spec, idx) => (
                              <tr key={`${spec.label}-${idx}`}>
                                <td className="w-2/5 px-3.5 py-2.5 bg-gray-50 text-gray-600 font-semibold border-r border-gray-200">
                                  {spec.label}
                                </td>
                                <td className="w-3/5 px-3.5 py-2.5 bg-white text-navy-950 font-medium">
                                  {spec.value}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Trade Information Table */}
                    {productTradeInfo.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-950">
                          {product.name} Trade Information
                        </h4>
                        <div className="rounded-xl border border-gray-200 overflow-hidden">
                          <table className="w-full text-xs text-left border-collapse">
                            <tbody className="divide-y divide-gray-200">
                              {productTradeInfo.map((item, idx) => (
                                <tr key={`${item.label}-${idx}`}>
                                  <td className="w-2/5 px-3.5 py-2.5 bg-gray-50 text-gray-600 font-semibold border-r border-gray-200">
                                    {item.label}
                                  </td>
                                  <td className="w-3/5 px-3.5 py-2.5 bg-white text-navy-950 font-medium">
                                    {item.value}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Row 2: Additional Details */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'additional' ? null : 'additional')}
                  className="w-full flex items-center justify-between py-3.5 text-left group transition-colors cursor-pointer"
                  aria-expanded={openAccordion === 'additional'}
                >
                  <span className="inline-flex items-center gap-2.5 text-sm font-bold text-navy-950 group-hover:text-red-600 transition-colors">
                    <Info className="w-4 h-4 text-red-600 shrink-0" />
                    <span>Additional Details</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-500 group-hover:text-red-600 transition-transform duration-200 ${
                      openAccordion === 'additional' ? 'rotate-180 text-red-600' : ''
                    }`}
                  />
                </button>

                {openAccordion === 'additional' && (
                  <div className="pb-4 space-y-3 text-xs text-gray-700 leading-relaxed animate-fadeIn">
                    <div className="rounded-xl bg-gray-50/70 border border-gray-200 p-4 space-y-3">
                      <h4 className="text-sm font-extrabold text-navy-950">
                        About {product.name}
                      </h4>

                      {product.additionalInfo ? (
                        <div className="space-y-2.5 whitespace-pre-line text-gray-700">
                          {product.additionalInfo}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <p>
                            {product.description ||
                              `Crafted for daily school wear and comfort, ${product.name} delivers durable grip, breathable cushioning, and uniform-compliant styling.`}
                          </p>
                          {product.features && product.features.length > 0 && (
                            <ul className="list-disc pl-4 space-y-1 text-gray-700">
                              {product.features.map((feat, i) => (
                                <li key={i}>{feat}</li>
                              ))}
                            </ul>
                          )}
                          <p className="text-gray-600">
                            Manufactured by KOSKOOL Footwear, Sector 2, Bawana Industrial Area, Delhi - 110039, India.
                          </p>
                        </div>
                      )}

                      {product.shippingInfo && (
                        <div className="pt-2.5 border-t border-gray-200 space-y-1">
                          <h5 className="text-xs font-bold text-navy-950">Shipping &amp; Returns</h5>
                          <p className="whitespace-pre-line text-gray-600">{product.shippingInfo}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Row 3: FAQs */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'faqs' ? null : 'faqs')}
                  className="w-full flex items-center justify-between py-3.5 text-left group transition-colors cursor-pointer"
                  aria-expanded={openAccordion === 'faqs'}
                >
                  <span className="inline-flex items-center gap-2.5 text-sm font-bold text-navy-950 group-hover:text-red-600 transition-colors">
                    <HelpCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>FAQs</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-500 group-hover:text-red-600 transition-transform duration-200 ${
                      openAccordion === 'faqs' ? 'rotate-180 text-red-600' : ''
                    }`}
                  />
                </button>

                {openAccordion === 'faqs' && (
                  <div className="pb-4 space-y-3 animate-fadeIn">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-950">
                      FAQs of {product.name}
                    </h4>
                    <div className="space-y-2.5">
                      {productFaqs.map((faq, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-gray-200 bg-gray-50/60 p-3.5 space-y-1 text-xs"
                        >
                          <p className="font-bold text-navy-950">
                            <span className="text-red-600 mr-1">Q:</span>
                            {faq.question}
                          </p>
                          <p className="text-gray-700 leading-relaxed">
                            <span className="font-bold text-navy-950 mr-1">A:</span>
                            {faq.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>

        {/* ================= PRODUCT REVIEWS & COMMENTS SECTION ================= */}
        <ProductReviewsSection
          product={product}
          onReviewStatsChange={(stats) => setLiveStats(stats)}
        />

        {/* ================= RECOMMENDED PRODUCTS SECTION ================= */}
        {/* Appears after the last image when scrolling down as requested */}
        {!isHomePage && recommendedProducts.length > 0 && (
          <div className="pt-16 border-t border-gray-200 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-navy-950 tracking-tight">
                  Recommended For You
                </h2>
                <p className="text-xs text-gray-500 pt-1">
                  Popular daily comfort wear, school footwear, and accessories
                </p>
              </div>
              <Link
                href="/collections/boys"
                className="text-xs font-bold text-brand-600 hover:text-brand-700 transition"
              >
                Explore More &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {recommendedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Size Chart Modal */}
      {showSizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm" onClick={() => setShowSizeModal(false)} />
          <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl z-10 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h3 className="text-lg font-bold text-navy-950">KOSKOOL Size Chart</h3>
              <button
                onClick={() => setShowSizeModal(false)}
                className="text-gray-400 hover:text-gray-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-gray-600">
              Measure your foot length in centimeters from heel to longest toe to choose the perfect fit.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-navy-950 text-white">
                  <tr>
                    <th className="p-2.5 rounded-l-lg">India / UK Size</th>
                    <th className="p-2.5">Euro Size</th>
                    <th className="p-2.5">Foot Length (cm)</th>
                    <th className="p-2.5 rounded-r-lg">Foot Length (Inches)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="p-2.5 font-bold">6</td>
                    <td className="p-2.5">40</td>
                    <td className="p-2.5">25.0 cm</td>
                    <td className="p-2.5">9.8 in</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold">7</td>
                    <td className="p-2.5">41</td>
                    <td className="p-2.5">25.8 cm</td>
                    <td className="p-2.5">10.1 in</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold">8</td>
                    <td className="p-2.5">42</td>
                    <td className="p-2.5">26.6 cm</td>
                    <td className="p-2.5">10.5 in</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold">9</td>
                    <td className="p-2.5">43</td>
                    <td className="p-2.5">27.5 cm</td>
                    <td className="p-2.5">10.8 in</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold">10</td>
                    <td className="p-2.5">44</td>
                    <td className="p-2.5">28.3 cm</td>
                    <td className="p-2.5">11.1 in</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <button
              onClick={() => setShowSizeModal(false)}
              className="w-full bg-navy-950 text-white text-xs font-bold py-2.5 rounded-xl shadow"
            >
              Close Size Chart
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
