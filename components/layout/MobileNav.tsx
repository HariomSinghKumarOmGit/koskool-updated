'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { MAIN_NAVIGATION } from '@/data/navigation';
import {
  X,
  ChevronDown,
  ChevronRight,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  User,
  Truck,
  Search,
  Sparkles,
  GraduationCap,
  Info,
  ArrowRight,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileNav({ isOpen, onClose }: MobileNavProps) {
  const pathname = usePathname();
  const { user, isAdmin, openAuthModal } = useAuth();

  // Animation states for smooth app-like entrance and exit
  const [isMounted, setIsMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  // Accordion state: which main category is open (BOYS, GIRLS, etc.)
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  // Handle drawer mount/unmount and smooth slide transition
  useEffect(() => {
    if (isOpen) {
      setIsMounted(true);
      // Small tick for CSS transition to trigger after mount
      const animTimer = setTimeout(() => setIsVisible(true), 20);
      return () => clearTimeout(animTimer);
    } else {
      setIsVisible(false);
      const unmountTimer = setTimeout(() => setIsMounted(false), 300);
      return () => clearTimeout(unmountTimer);
    }
  }, [isOpen]);

  // Lock background body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Open search modal from inside drawer
  const handleOpenSearch = () => {
    onClose();
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('koskool_open_search'));
    }, 150);
  };

  const toggleMain = (idx: number) => {
    setExpandedIndex((prev) => (prev === idx ? null : idx));
  };

  // Helper to get category icon & subtitle
  const getCategoryMeta = (title: string) => {
    switch (title.toUpperCase()) {
      case 'OUR PRODUCTS':
        return {
          icon: <GraduationCap className="w-[18px] h-[18px]" />,
          iconBg: 'bg-brand-50 text-brand-600 ring-1 ring-brand-200/60',
          subtitle: 'School Shoes & Customised Schools',
        };
      case 'MORE DETAILS':
        return {
          icon: <Sparkles className="w-[18px] h-[18px]" />,
          iconBg: 'bg-blue-50 text-blue-600 ring-1 ring-blue-200/60',
          subtitle: 'Factory, Track Order, Policies & FAQs',
        };
      case 'COMPANY PROFILE':
        return {
          icon: <Info className="w-[18px] h-[18px]" />,
          iconBg: 'bg-teal-50 text-teal-600 ring-1 ring-teal-200/60',
          subtitle: 'Bawana Factory & Heritage',
        };
      case 'CONTACT US':
        return {
          icon: <Phone className="w-[18px] h-[18px]" />,
          iconBg: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60',
          subtitle: 'Direct Inquiries & Factory Support',
        };
      default:
        return {
          icon: null,
          iconBg: 'bg-gray-100 text-gray-600',
          subtitle: '',
        };
    }
  };

  if (!isMounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 lg:hidden transition-all duration-300 ${
        isVisible ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      aria-modal="true"
      role="dialog"
    >
      {/* Backdrop with smooth blur and fade */}
      <div
        className={`fixed inset-0 bg-navy-950/60 backdrop-blur-sm transition-opacity duration-300 ease-out ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Container */}
      <div
        className={`relative w-[86vw] max-w-sm bg-white h-full flex flex-col shadow-2xl z-10 overflow-hidden transform transition-transform duration-300 ease-out ${
          isVisible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3.5 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-950 text-white border-b border-white/10 shrink-0">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-3 active:opacity-80 transition"
          >
            <div className="relative w-9 h-9 rounded-full bg-white/10 p-0.5 ring-1 ring-white/25 shadow-sm overflow-hidden shrink-0">
              <Image
                src="/logo-circle.png"
                alt="KOSKOOL"
                width={36}
                height={36}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-wider text-white leading-none">
                  KOSKOOL
                </span>
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-brand-600 text-white tracking-wider leading-none">
                  APP
                </span>
              </div>
              <p className="text-[11px] text-navy-200/80 tracking-wide mt-0.5">
                Aaao School Chale Hum
              </p>
            </div>
          </Link>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-300 hover:text-white bg-white/10 hover:bg-white/20 ring-1 ring-white/10 active:scale-95 transition"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Search Bar */}
        <div className="px-4 py-3 bg-gray-50/80 border-b border-gray-100 shrink-0">
          <button
            type="button"
            onClick={handleOpenSearch}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white border border-gray-200/90 text-gray-400 hover:text-gray-600 hover:border-gray-300 shadow-sm active:bg-gray-50 transition text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 text-xs">
              <Search className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="truncate text-gray-400">
                Search school shoes, PT kit...
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md shrink-0">
              Search
            </span>
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain flex flex-col">
          {/* Main Navigation Accordion List */}
          <div className="py-2 divide-y divide-gray-100/80">
            {MAIN_NAVIGATION.map((item, idx) => {
              const hasSub = !!item.columns && item.columns.length > 0;
              const isExpanded = expandedIndex === idx;
              const isActive = pathname.startsWith(item.href) && item.href !== '/';
              const meta = getCategoryMeta(item.title);

              return (
                <div key={idx} className="transition-colors">
                  {/* Category Row */}
                  {hasSub ? (
                    <button
                      type="button"
                      onClick={() => toggleMain(idx)}
                      className={`w-full flex items-center justify-between px-4 py-3 text-left transition select-none active:bg-gray-100 ${
                        isExpanded
                          ? 'bg-brand-50/40 text-brand-700'
                          : isActive
                          ? 'text-brand-600 bg-gray-50/70'
                          : 'text-navy-950 hover:bg-gray-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isExpanded
                              ? 'bg-brand-100 text-brand-600 ring-1 ring-brand-200'
                              : meta.iconBg
                          }`}
                        >
                          {meta.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm tracking-wide uppercase">
                              {item.title}
                            </span>
                            {isActive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                            )}
                          </div>
                          {meta.subtitle && (
                            <p className="text-[11px] text-gray-500 font-medium truncate">
                              {meta.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.title === 'OUR PRODUCTS' && (
                          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-600 border border-brand-200/60">
                            Catalog
                          </span>
                        )}
                        <ChevronDown
                          className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-brand-600' : ''
                          }`}
                        />
                      </div>
                    </button>
                  ) : (
                    /* Simple Link for items without subcategories (e.g. ABOUT) */
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={`w-full flex items-center justify-between px-4 py-3 transition select-none active:bg-gray-100 ${
                        isActive ? 'text-brand-600 bg-brand-50/50' : 'text-navy-950 hover:bg-gray-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBg}`}>
                          {meta.icon}
                        </div>
                        <div className="min-w-0">
                          <span className="font-extrabold text-sm tracking-wide uppercase block">
                            {item.title}
                          </span>
                          {meta.subtitle && (
                            <p className="text-[11px] text-gray-500 font-medium truncate">
                              {meta.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                    </Link>
                  )}

                  {/* Submenu Accordion Body */}
                  {hasSub && isExpanded && (
                    <div className="px-3 pb-3 pt-1 space-y-3 bg-gray-50/80 border-y border-gray-100 animate-fadeIn">
                      {/* Top Action: View All in this Category */}
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-gray-200/80 shadow-2xs hover:border-brand-300 text-brand-600 hover:text-brand-700 font-bold text-xs transition group"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Explore All {item.title}</span>
                          <span className="text-[10px] text-gray-400 font-normal">
                            (Full Collection)
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </Link>

                      {/* Grouped categories inside accordion */}
                      {hasSub && (
                        <div className="space-y-2.5">
                          {item.columns!.map((col, cIdx) => (
                            <div
                              key={cIdx}
                              className="bg-white rounded-xl p-3 border border-gray-100 shadow-2xs space-y-2"
                            >
                              <div className="flex items-center justify-between border-b border-gray-100 pb-1.5">
                                <span className="text-xs font-black uppercase tracking-wider text-navy-950">
                                  {col.heading}
                                </span>
                                {col.href && (
                                  <Link
                                    href={col.href}
                                    onClick={onClose}
                                    className="text-[10px] font-bold text-brand-600 hover:underline"
                                  >
                                    View All →
                                  </Link>
                                )}
                              </div>

                              <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                                {col.items.map((sub, sIdx) => (
                                  <Link
                                    key={sIdx}
                                    href={sub.href}
                                    onClick={onClose}
                                    className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-gray-700 hover:text-brand-600 hover:bg-brand-50/50 active:bg-brand-100/50 transition border border-transparent hover:border-brand-100"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                                      <span>{sub.title}</span>
                                    </div>
                                    {sub.badge && (
                                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-600 border border-brand-200/40">
                                        {sub.badge}
                                      </span>
                                    )}
                                  </Link>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Shop By School Shoes Style */}
          <div className="px-4 py-3.5 bg-gray-50/70 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                School Shoes Categories
              </span>
              <span className="text-[10px] text-brand-600 font-semibold bg-brand-50 px-2 py-0.5 rounded-full">
                All Sizes
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Link
                href="/collections/laces"
                onClick={onClose}
                className="group relative overflow-hidden py-2.5 px-1.5 rounded-xl bg-white border border-gray-200/80 text-center hover:border-amber-300 active:scale-[0.97] transition shadow-sm"
              >
                <span className="absolute inset-x-0 top-0 h-0.5 bg-amber-400" />
                <span className="block text-[11px] font-extrabold text-navy-950 leading-tight">
                  Laces
                </span>
                <span className="block text-[9.5px] text-gray-500 mt-0.5">Lace-Up</span>
              </Link>
              <Link
                href="/collections/velcro"
                onClick={onClose}
                className="group relative overflow-hidden py-2.5 px-1.5 rounded-xl bg-white border border-gray-200/80 text-center hover:border-navy-300 active:scale-[0.97] transition shadow-sm"
              >
                <span className="absolute inset-x-0 top-0 h-0.5 bg-navy-600" />
                <span className="block text-[11px] font-extrabold text-navy-950 leading-tight">
                  Velcro
                </span>
                <span className="block text-[9.5px] text-gray-500 mt-0.5">Easy Strap</span>
              </Link>
              <Link
                href="/collections/knitting"
                onClick={onClose}
                className="group relative overflow-hidden py-2.5 px-1.5 rounded-xl bg-white border border-gray-200/80 text-center hover:border-emerald-300 active:scale-[0.97] transition shadow-sm"
              >
                <span className="absolute inset-x-0 top-0 h-0.5 bg-emerald-500" />
                <span className="block text-[11px] font-extrabold text-navy-950 leading-tight">
                  Knitting
                </span>
                <span className="block text-[9.5px] text-gray-500 mt-0.5">Breathable</span>
              </Link>
            </div>
          </div>

          {/* School Uniform Compliance Trust Card */}
          <div className="px-4 py-3.5 mt-auto">
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-50 to-white border border-slate-200/80 shadow-sm flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-200/60 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-navy-950 block">100% School Uniform Compliant</span>
                <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed">
                  Manufactured to strict school dress codes: PT white, uniform black, durable non-marking soles.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Unified Bottom Action Dock */}
        <div className="px-3.5 pt-3 pb-2.5 bg-gray-50/90 border-t border-gray-200/80 shrink-0 space-y-2.5 safe-area-bottom">
          {/* User Account & Track Order */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {user ? (
              <Link
                href={isAdmin ? '/admin' : '/account'}
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-navy-950 hover:bg-navy-900 active:scale-[0.98] text-white font-bold transition shadow-sm"
              >
                <User className="w-3.5 h-3.5 text-brand-400" />
                <span className="truncate">{isAdmin ? 'Admin Panel' : 'My Account'}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-navy-950 hover:bg-navy-900 active:scale-[0.98] text-white font-bold transition shadow-sm"
              >
                <User className="w-3.5 h-3.5" />
                <span>Sign In / Login</span>
              </Link>
            )}

            <Link
              href="/track-order"
              onClick={onClose}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-gray-200/90 bg-white hover:bg-gray-100/80 active:scale-[0.98] text-navy-950 font-bold transition shadow-sm"
            >
              <Truck className="w-3.5 h-3.5 text-brand-600" />
              <span>Track Order</span>
            </Link>
          </div>

          {/* Direct WhatsApp Assistance Button */}
          <a
            href="https://wa.me/918130458265?text=Hello%20Koskool%2C%20I%20need%20help%20with%20school%20shoes%20sizing%20or%20bulk%20order."
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-bold transition shadow-sm"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>WhatsApp Support (9 AM – 7 PM)</span>
          </a>

          {/* Quick factory location & call info */}
          <div className="flex items-center justify-between text-[11px] text-gray-500 pt-0.5 px-1">
            <a
              href="tel:+918130458265"
              className="flex items-center gap-1.5 hover:text-brand-600 font-medium transition"
            >
              <Phone className="w-3 h-3 text-brand-600" />
              <span>+91 8130458265</span>
            </a>

            <span className="text-gray-300" aria-hidden="true">•</span>

            <a
              href="https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 hover:text-brand-600 font-medium transition"
            >
              <MapPin className="w-3 h-3 text-brand-600" />
              <span>Bawana Factory</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
