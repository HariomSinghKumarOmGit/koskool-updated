'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { MAIN_NAVIGATION } from '@/data/navigation';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Phone,
  MapPin,
  User,
  Truck,
  Search,
  LayoutGrid,
  Info,
  Sparkles,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

const WHATSAPP_URL =
  'https://wa.me/918130458265?text=Hello%20Koskool%2C%20I%20need%20help%20with%20school%20shoes%20sizing%20or%20bulk%20order.';
const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039';

function formatNavLabel(title: string) {
  return title
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function MobileNav({ isOpen, onClose }: MobileNavProps) {
  const pathname = usePathname();
  const { user, isAdmin } = useAuth();

  const [isMounted, setIsMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  // Default "OUR PRODUCTS" (index 1) expanded to show clean tree navigation on open
  const [expandedIndex, setExpandedIndex] = useState<number | null>(1);

  useEffect(() => {
    if (isOpen) {
      setIsMounted(true);
      const animTimer = setTimeout(() => setIsVisible(true), 20);
      return () => clearTimeout(animTimer);
    } else {
      setIsVisible(false);
      const unmountTimer = setTimeout(() => setIsMounted(false), 280);
      return () => clearTimeout(unmountTimer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleOpenSearch = () => {
    onClose();
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('koskool_open_search'));
    }, 150);
  };

  const toggleMain = (idx: number) => {
    setExpandedIndex((prev) => (prev === idx ? null : idx));
  };

  const getCategoryIcon = (title: string) => {
    switch (title.toUpperCase()) {
      case 'OUR PRODUCTS':
        return <LayoutGrid className="w-[18px] h-[18px] stroke-[1.75]" />;
      case 'MORE DETAILS':
        return <Sparkles className="w-[18px] h-[18px] stroke-[1.75]" />;
      case 'COMPANY PROFILE':
        return <Info className="w-[18px] h-[18px] stroke-[1.75]" />;
      case 'CONTACT US':
        return <Phone className="w-[18px] h-[18px] stroke-[1.75]" />;
      default:
        return <LayoutGrid className="w-[18px] h-[18px] stroke-[1.75]" />;
    }
  };

  if (!isMounted) return null;

  const accountHref = user ? (isAdmin ? '/admin' : '/account') : '/login';
  const accountTitle = user ? (user.name || (isAdmin ? 'Vipul Singla' : 'My Account')) : 'Sign In / Login';
  const accountSubtitle = user
    ? isAdmin
      ? 'Admin Panel'
      : 'Customer Account'
    : 'Orders & Saved Sizes';

  return (
    <div
      className={`fixed inset-0 z-50 lg:hidden transition-all duration-300 ${
        isVisible ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      aria-modal="true"
      role="dialog"
      aria-label="Mobile Navigation"
    >
      {/* Soft Dimmed Backdrop */}
      <div
        className={`fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Floating Rounded Light Sidebar Container */}
      <div
        className={`relative w-[84vw] max-w-[310px] h-[calc(100%-16px)] m-2 rounded-[26px] bg-white border border-gray-200/80 flex flex-col shadow-2xl z-10 transform transition-transform duration-300 ease-out ${
          isVisible ? 'translate-x-0' : '-translate-x-[110%]'
        }`}
      >
        {/* Floating Edge Collapse Pill Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="absolute -right-3.5 top-7 w-7 h-7 rounded-full bg-white border border-gray-200 shadow-md flex items-center justify-center text-gray-500 hover:text-gray-900 active:scale-95 transition z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Minimal Brand Header */}
        <div className="px-5 pt-5 pb-3.5 flex items-center justify-between shrink-0">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-2.5 active:opacity-80 transition"
          >
            <div className="relative w-8 h-8 rounded-xl bg-gray-50 border border-gray-200/80 p-1 overflow-hidden shrink-0">
              <Image
                src="/logo-circle.png"
                alt="KOSKOOL"
                width={32}
                height={32}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="font-bold text-[15px] tracking-tight text-navy-950 block leading-none">
                KOSKOOL
              </span>
              <span className="text-[11px] text-gray-400 font-medium block mt-0.5">
                School Footwear
              </span>
            </div>
          </Link>
        </div>

        {/* Clean Rounded Search Input */}
        <div className="px-4 pb-3 shrink-0">
          <button
            type="button"
            onClick={handleOpenSearch}
            className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-gray-200/90 text-gray-400 hover:border-gray-300 hover:text-gray-600 transition text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <span className="flex items-center gap-2.5 min-w-0 text-sm">
              <Search className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="truncate text-[13px]">Search</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <kbd className="px-1.5 py-0.5 text-[10px] font-medium text-gray-400 bg-gray-50 border border-gray-200 rounded-md">
                ⌘
              </kbd>
              <kbd className="px-1.5 py-0.5 text-[10px] font-medium text-gray-400 bg-gray-50 border border-gray-200 rounded-md">
                K
              </kbd>
            </span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-5">
          {/* MAIN Section */}
          <div>
            <p className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-gray-400">
              Main
            </p>

            <nav className="space-y-0.5" aria-label="Primary">
              {MAIN_NAVIGATION.map((item, idx) => {
                const hasSub = !!item.columns && item.columns.length > 0;
                const isExpanded = expandedIndex === idx;
                const isActive =
                  item.href !== '/' &&
                  (pathname === item.href || pathname.startsWith(item.href + '/'));
                const label = formatNavLabel(item.title);

                // Flatten sub-items for clean tree view
                const subItems = hasSub
                  ? [
                      ...item.columns!.flatMap((col) =>
                        col.items.map((sub) => ({
                          title: sub.title,
                          href: sub.href,
                          badge: sub.badge,
                        }))
                      ),
                    ]
                  : [];

                return (
                  <div key={idx}>
                    {hasSub ? (
                      <button
                        type="button"
                        onClick={() => toggleMain(idx)}
                        aria-expanded={isExpanded}
                        className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-[14px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                          isExpanded || isActive
                            ? 'bg-gray-100/90 text-gray-900 font-medium'
                            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 font-normal'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className={isExpanded || isActive ? 'text-gray-900' : 'text-gray-400'}>
                            {getCategoryIcon(item.title)}
                          </span>
                          <span className="truncate">{label}</span>
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-400 transition-transform duration-200 shrink-0 ${
                            isExpanded ? 'rotate-180 text-gray-700' : ''
                          }`}
                        />
                      </button>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                          isActive
                            ? 'bg-gray-100/90 text-gray-900 font-medium'
                            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 font-normal'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className={isActive ? 'text-gray-900' : 'text-gray-400'}>
                            {getCategoryIcon(item.title)}
                          </span>
                          <span className="truncate">{label}</span>
                        </span>
                      </Link>
                    )}

                    {/* Tree-branch nested submenu (Image 2 inspired) */}
                    {hasSub && isExpanded && subItems.length > 0 && (
                      <div className="relative ml-5 pl-4 mt-1 mb-2 space-y-0.5">
                        {/* Vertical trunk line */}
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-0 bottom-4 w-px bg-gray-200"
                        />

                        {subItems.map((sub, sIdx) => {
                          const subActive = pathname === sub.href;
                          return (
                            <div key={sIdx} className="relative">
                              {/* Curved horizontal branch connector */}
                              <span
                                aria-hidden="true"
                                className="absolute -left-4 top-0 w-3.5 h-5 border-l border-b border-gray-200 rounded-bl-lg pointer-events-none"
                              />
                              <Link
                                href={sub.href}
                                onClick={onClose}
                                className={`min-h-[38px] flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-colors ${
                                  subActive
                                    ? 'bg-gray-100 text-gray-900 font-medium'
                                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50/90 font-normal'
                                }`}
                              >
                                <span className="truncate">{sub.title}</span>
                                {sub.badge && (
                                  <span className="text-[10px] font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded-md shrink-0 ml-2">
                                    {sub.badge}
                                  </span>
                                )}
                              </Link>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Quick Track Order Link */}
              <Link
                href="/track-order"
                onClick={onClose}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-[14px] transition-colors ${
                  pathname === '/track-order'
                    ? 'bg-gray-100/90 text-gray-900 font-medium'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 font-normal'
                }`}
              >
                <Truck
                  className={`w-[18px] h-[18px] stroke-[1.75] ${
                    pathname === '/track-order' ? 'text-gray-900' : 'text-gray-400'
                  }`}
                />
                <span>Track Order</span>
              </Link>
            </nav>
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-gray-100" />

          {/* SUPPORT / CONNECT Section (inspired by Messages section in Image 2) */}
          <div>
            <div className="flex items-center justify-between px-2 mb-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-gray-400">
                Support
              </p>
              <Link
                href="/contact"
                onClick={onClose}
                className="text-gray-400 hover:text-gray-700 text-xs font-medium transition"
                aria-label="Open contact page"
              >
                +
              </Link>
            </div>

            <div className="space-y-1">
              {/* WhatsApp Support */}
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13.5px] text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
              >
                <span className="relative flex items-center justify-center w-7 h-7 rounded-full bg-emerald-50 text-emerald-600 shrink-0">
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </span>
                <span className="truncate">WhatsApp Support</span>
              </a>

              {/* Direct Call */}
              <a
                href="tel:+918130458265"
                className="min-h-[44px] flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13.5px] text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
              >
                <span className="relative flex items-center justify-center w-7 h-7 rounded-full bg-red-50 text-red-600 shrink-0">
                  <Phone className="w-3.5 h-3.5" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                </span>
                <span className="truncate">+91 8130458265</span>
              </a>

              {/* Bawana Factory */}
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13.5px] text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
              >
                <span className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 text-slate-600 shrink-0">
                  <MapPin className="w-3.5 h-3.5" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </span>
                <span className="truncate">Bawana Factory</span>
              </a>

              {/* Uniform Compliance Note */}
              <div className="mt-2 px-2.5 py-2 rounded-xl bg-gray-50/80 border border-gray-100 flex items-center gap-2.5 text-[11.5px] text-gray-500">
                <ShieldCheck className="w-4 h-4 text-red-600 shrink-0" />
                <span className="truncate">100% School Uniform Compliant</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Floating Account Pill (inspired by Image 2 profile card) */}
        <div className="p-3 pt-2 shrink-0 safe-area-bottom">
          <Link
            href={accountHref}
            onClick={onClose}
            className="min-h-[54px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border border-gray-200/90 bg-white hover:bg-gray-50/80 active:scale-[0.99] transition shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-navy-950 text-white flex items-center justify-center shrink-0 text-xs font-bold">
                {user ? (
                  <span>{(user.name || 'K').charAt(0).toUpperCase()}</span>
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-gray-900 truncate leading-tight">
                  {accountTitle}
                </p>
                <p className="text-[11px] text-gray-400 truncate mt-0.5">
                  {accountSubtitle}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
