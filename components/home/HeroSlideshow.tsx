'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import HeroSkeleton from './HeroSkeleton';
import {
  getHeroSlides,
  HeroSlide,
  DEFAULT_HERO_SLIDES,
} from '@/services/api';

export default function HeroSlideshow() {
  const [slides, setSlides] = useState<HeroSlide[]>(DEFAULT_HERO_SLIDES);
  const [isLoading, setIsLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Mobile touch swipe handling
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPlaying(false);
    touchStartXRef.current = e.targetTouches[0].clientX;
    touchEndXRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current !== null && touchEndXRef.current !== null) {
      const diff = touchStartXRef.current - touchEndXRef.current;
      if (diff > 45) {
        nextSlide();
      } else if (diff < -45) {
        prevSlide();
      }
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
    setIsPlaying(true);
  };

  useEffect(() => {
    let isMounted = true;
    async function loadDynamicSlides() {
      try {
        const loadedHero = await getHeroSlides().catch(() => DEFAULT_HERO_SLIDES);

        if (isMounted) {
          const activeSlides = (loadedHero && loadedHero.length > 0 ? loadedHero : DEFAULT_HERO_SLIDES)
            .filter((s) => s.is_active !== false)
            .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));

          if (activeSlides.length > 0) {
            setSlides(activeSlides);
            setCurrentSlide((prev) => (prev >= activeSlides.length ? 0 : prev));
          }
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Failed to load hero slides:', err);
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadDynamicSlides();

    const handleUpdate = () => {
      loadDynamicSlides();
    };

    window.addEventListener('koskool_homepage_config_updated', handleUpdate);
    window.addEventListener('koskool_data_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_homepage_config_updated', handleUpdate);
      window.removeEventListener('koskool_data_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const nextSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  useEffect(() => {
    if (isPlaying && slides.length > 1 && !isLoading) {
      timerRef.current = setInterval(() => {
        nextSlide();
      }, 5500);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, currentSlide, slides.length, isLoading]);

  // If still loading hero data on startup, show skeleton
  if (isLoading) {
    return <HeroSkeleton />;
  }

  const activeIndex = currentSlide < slides.length ? currentSlide : 0;
  const fallbackImage = DEFAULT_HERO_SLIDES[0]?.desktopImage || '/images/banners/hb1-desktop.jpg';

  return (
    <div
      className="relative w-full bg-gray-100 select-none overflow-hidden animate-fadeIn"
      onMouseEnter={() => setIsPlaying(false)}
      onMouseLeave={() => setIsPlaying(true)}
    >
      {/* Visual Banner Area - 100% clean, no text collision, subjects in forefront */}
      <div
        className="relative w-full aspect-[1000/1250] sm:aspect-[16/9] md:aspect-[5760/2345] max-h-[75vh] sm:max-h-[82vh] overflow-hidden group touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {slides.map((slide, idx) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
              idx === activeIndex ? 'opacity-100 z-10 pointer-events-auto' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            <div className="block w-full h-full relative">
              <picture className="w-full h-full block">
                <source
                  media="(max-width: 767px)"
                  srcSet={slide.mobileImage || slide.desktopImage || fallbackImage}
                />
                <img
                  src={slide.desktopImage || fallbackImage}
                  alt={slide.title || 'KOSKOOL Hero Banner'}
                  className={`w-full h-full object-cover object-center transition-transform duration-[6000ms] ease-out ${
                    idx === activeIndex ? 'scale-105' : 'scale-100'
                  }`}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.src !== fallbackImage) {
                      target.src = fallbackImage;
                    }
                  }}
                />
              </picture>

              {/* Creative directional gradient overlays for crisp text contrast */}
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/40 to-transparent sm:bg-gradient-to-r sm:from-navy-950/85 sm:via-navy-950/45 sm:to-transparent pointer-events-none" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(220,38,38,0.14),transparent_45%)] pointer-events-none" />

              {/* Editorial Main Text, Sub Text & CTAs */}
              <div className="absolute inset-0 flex items-end sm:items-center pb-12 sm:pb-0">
                <div className="max-w-7xl mx-auto w-full px-5 sm:px-8 lg:px-12">
                  <div className="max-w-xl space-y-3 sm:space-y-4">
                    {slide.badge && (
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.18em] shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
                        <span>{slide.badge}</span>
                      </div>
                    )}

                    {slide.title && (
                      <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.08] drop-shadow-md">
                        {slide.title}
                      </h1>
                    )}

                    {slide.subtitle && (
                      <p className="text-xs sm:text-sm lg:text-base text-gray-200/95 font-medium leading-relaxed max-w-md drop-shadow">
                        {slide.subtitle}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                      <Link
                        href={slide.primaryCtaLink || '/collections/school-shoes'}
                        className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full bg-brand-600 hover:bg-brand-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-brand-600/30 hover:shadow-brand-500/40 transition-all hover:-translate-y-0.5"
                      >
                        <span>{slide.primaryCtaText || 'Shop School Shoes'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>

                      {slide.secondaryCtaText && slide.secondaryCtaLink && (
                        <Link
                          href={slide.secondaryCtaLink}
                          className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white text-xs sm:text-sm font-bold transition-all"
                        >
                          <span>{slide.secondaryCtaText}</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Carousel Edge Arrows (hidden on mobile, subtle hover on desktop) */}
        {slides.length > 1 && (
          <>
            <button
              onClick={prevSlide}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-navy-950/70 hover:bg-navy-900 text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-xl hover:scale-105 active:scale-95"
              aria-label="Previous Slide"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={nextSlide}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-navy-950/70 hover:bg-navy-900 text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-xl hover:scale-105 active:scale-95"
              aria-label="Next Slide"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Slide Indicator Dots */}
        {slides.length > 1 && (
          <div className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/50 backdrop-blur-sm px-3 py-1 sm:py-1.5 rounded-full">
            {slides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                className={`h-2 transition-all duration-300 rounded-full p-0.5 ${
                  idx === activeIndex
                    ? 'w-6 bg-brand-500 shadow-sm'
                    : 'w-2 bg-white/60 hover:bg-white'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
