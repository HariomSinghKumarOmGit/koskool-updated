'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { MAIN_NAVIGATION, NavItem } from '@/data/navigation';
import MegaMenu from './MegaMenu';
import MobileNav from './MobileNav';
import SearchModal from './SearchModal';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import {
  Search,
  ShoppingBag,
  User,
  Menu,
  Plus,
  Minus,
} from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const { totalItems, removePromoCode } = useCart();
  const { user, isAdmin, openAuthModal } = useAuth();

  const [activeMega, setActiveMega] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [hideOnMobileScroll, setHideOnMobileScroll] = useState(false);
  const lastScrollYRef = useRef(0);
  const isHiddenRef = useRef(false);

  useEffect(() => {
    const handleOpenMenu = () => setIsMobileMenuOpen(true);
    const handleOpenSearch = () => setIsSearchOpen(true);

    window.addEventListener('koskool_open_mobile_menu', handleOpenMenu);
    window.addEventListener('koskool_open_search', handleOpenSearch);

    return () => {
      window.removeEventListener('koskool_open_mobile_menu', handleOpenMenu);
      window.removeEventListener('koskool_open_search', handleOpenSearch);
    };
  }, []);

  useEffect(() => {
    setHideOnMobileScroll(false);
    isHiddenRef.current = false;
    lastScrollYRef.current = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0;
  }, [pathname]);

  useEffect(() => {
    let ticking = false;
    lastScrollYRef.current = Math.max(0, window.scrollY);

    const updateVisibility = () => {
      ticking = false;
      const currentY = Math.max(0, window.scrollY);
      const lastY = lastScrollYRef.current;

      if (currentY <= 48) {
        if (isHiddenRef.current) {
          isHiddenRef.current = false;
          setHideOnMobileScroll(false);
        }
        lastScrollYRef.current = currentY;
        return;
      }

      if (currentY > lastY) {
        if (isHiddenRef.current) {
          lastScrollYRef.current = currentY;
        } else if (currentY > 80 && currentY - lastY >= 8) {
          isHiddenRef.current = true;
          setHideOnMobileScroll(true);
          lastScrollYRef.current = currentY;
        }
      } else if (currentY < lastY) {
        if (!isHiddenRef.current) {
          lastScrollYRef.current = currentY;
        } else if (lastY - currentY >= 8) {
          isHiddenRef.current = false;
          setHideOnMobileScroll(false);
          lastScrollYRef.current = currentY;
        }
      }
    };

    const handleScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateVisibility);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const shouldHideMobileHeader =
    hideOnMobileScroll && !isMobileMenuOpen && !isSearchOpen;

  return (
    <>
      {/* Main Sticky Header */}
      <header
        className={`sticky top-0 z-40 bg-white/75 backdrop-blur-xl backdrop-saturate-150 border-b border-white/40 shadow-xs w-full max-w-full transition-[transform,background-color,border-color] duration-300 ease-out ${
          shouldHideMobileHeader
            ? '-translate-y-full pointer-events-none md:translate-y-0 md:pointer-events-auto'
            : 'translate-y-0'
        }`}
        onMouseLeave={() => setActiveMega(null)}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Mobile Hamburger Button - Hidden on phone, accessible via bottom nav */}
            <div className="hidden md:flex items-center lg:hidden">
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="p-2 -ml-1 rounded-lg text-navy-950 hover:bg-gray-100 active:bg-gray-200 transition"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>

            {/* Brand Logo */}
            <div className="flex-shrink-0 flex items-center">
              <Link href="/" className="group flex flex-col items-start select-none py-1">
                <div className="flex items-center">
                  <Image
                    src="/logo.png"
                    alt="KOSKOOL"
                    width={150}
                    height={46}
                    priority
                    className="h-8 sm:h-9 md:h-10 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <span className="text-[8px] sm:text-[9.5px] tracking-widest font-bold uppercase text-brand-600 group-hover:text-navy-900 transition mt-0.5 pl-0.5 select-none">
                  Aaao School Chale Hum
                </span>
              </Link>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center space-x-1 xl:space-x-2 h-full">
              {MAIN_NAVIGATION.map((item) => {
                const hasColumns = item.columns && item.columns.length > 0;
                const isActive = pathname.startsWith(item.href) && item.href !== '/';
                const isOpen = activeMega === item.title;

                return (
                  <div
                    key={item.title}
                    className="relative h-full flex items-center"
                    onMouseEnter={() => setActiveMega(hasColumns ? item.title : null)}
                  >
                    <Link
                      href={item.href}
                      className={`inline-flex items-center gap-1 px-4 py-2 text-sm font-bold tracking-wider rounded-lg transition duration-150 ${
                        isActive
                          ? 'text-brand-600 bg-brand-50/50'
                          : isOpen
                          ? 'text-brand-600 bg-gray-50'
                          : 'text-navy-950 hover:text-brand-600 hover:bg-gray-50'
                      }`}
                      onClick={() => !hasColumns && setActiveMega(null)}
                    >
                      <span>{item.title}</span>
                      {hasColumns && (
                        isOpen ? (
                          <Minus className="w-3.5 h-3.5 text-brand-600 transition-transform duration-200" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-gray-400 transition-transform duration-200" />
                        )
                      )}
                    </Link>

                    {/* Anchored Dropdown for non-mega menus */}
                    {!item.isMega && hasColumns && isOpen && (
                      <div
                        className="absolute top-full left-1/2 -translate-x-1/2 w-80 bg-white rounded-b-2xl shadow-2xl border border-gray-100 p-6 z-50 animate-fadeIn"
                        style={{ left: '50%', transform: 'translateX(-50%)' }}
                        onMouseEnter={() => setActiveMega(item.title)}
                      >
                        {item.columns!.map((col, idx) => (
                          <div key={idx}>
                            <div className="border-b-2 border-brand-500 pb-2 mb-4">
                              <Link
                                href={col.href || item.href}
                                onClick={() => setActiveMega(null)}
                                className="block text-xs font-black tracking-wider text-navy-950 uppercase hover:text-brand-600 transition"
                              >
                                {col.heading}
                              </Link>
                            </div>

                            <ul className="space-y-3.5 pt-1">
                              {col.items.map((sub, sIdx) => (
                                <li key={sIdx}>
                                  <Link
                                    href={sub.href}
                                    onClick={() => setActiveMega(null)}
                                    className="group flex items-center justify-between text-sm text-gray-700 hover:text-brand-600 transition duration-150 py-0.5"
                                  >
                                    <span className="font-normal group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all">
                                      {sub.title}
                                    </span>
                                    {sub.badge && (
                                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-red-50 text-brand-600">
                                        {sub.badge}
                                      </span>
                                    )}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* WhatsApp Direct Link adjacent to Contact Us */}
              <a
                href="https://wa.me/918130458265?text=Hello%20KOSKOOL%2C%20I%20would%20like%20to%20inquire%20about%20school%20shoes."
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => setActiveMega(null)}
                className="inline-flex items-center justify-center p-2 rounded-full text-[#25D366] hover:bg-emerald-50 hover:scale-110 active:scale-95 transition duration-150"
                aria-label="Chat on WhatsApp"
                title="Chat on WhatsApp (+91 8130458265)"
              >
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 32 32"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <circle cx="16" cy="16" r="15" fill="#25D366" />
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M16.004 7.5C11.314 7.5 7.5 11.31 7.5 15.996C7.5 17.656 7.982 19.205 8.814 20.512L7.75 24.395L11.734 23.35C12.996 24.038 14.451 24.492 16.004 24.492C20.694 24.492 24.5 20.682 24.5 15.996C24.5 11.31 20.694 7.5 16.004 7.5ZM20.996 19.486C20.788 20.071 19.79 20.604 19.308 20.676C18.876 20.74 18.33 20.768 17.73 20.577C17.365 20.461 16.897 20.306 16.302 20.049C13.792 18.966 12.153 16.439 12.027 16.271C11.902 16.104 11.006 14.914 11.006 13.682C11.006 12.45 11.651 11.845 11.88 11.594C12.109 11.344 12.379 11.281 12.546 11.281C12.712 11.281 12.879 11.283 13.025 11.29C13.178 11.298 13.384 11.232 13.587 11.721C13.795 12.223 14.294 13.455 14.356 13.581C14.419 13.706 14.46 13.852 14.377 14.019C14.294 14.186 14.252 14.291 14.127 14.437C14.002 14.583 13.865 14.763 13.752 14.875C13.627 15 13.497 15.136 13.642 15.387C13.788 15.637 14.291 16.458 15.036 17.122C15.994 17.976 16.801 18.241 17.051 18.366C17.301 18.491 17.446 18.47 17.592 18.303C17.738 18.136 18.217 17.572 18.383 17.322C18.55 17.071 18.716 17.113 18.945 17.196C19.174 17.28 20.402 17.885 20.652 18.01C20.902 18.135 21.069 18.198 21.131 18.302C21.193 18.406 21.193 18.907 20.996 19.486Z"
                    fill="white"
                  />
                </svg>
              </a>
            </nav>

            {/* Right Action Icons (Search, Account, Cart) */}
            <div className="flex items-center space-x-1 sm:space-x-3">
              {/* Search Trigger */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className="p-2.5 rounded-full text-navy-900 hover:text-brand-600 hover:bg-gray-100 transition"
                aria-label="Search products"
              >
                <Search className="w-5 h-5" />
              </button>

              {/* Login / Profile */}
              {user ? (
                <Link
                  href={isAdmin ? '/admin' : '/account'}
                  className="flex items-center gap-1.5 p-2 sm:p-2.5 md:py-1.5 md:px-3 rounded-full text-navy-900 md:bg-gray-100 hover:bg-gray-100 md:hover:bg-gray-200 text-navy-950 text-xs font-bold transition"
                  aria-label="Account"
                >
                  <User className="w-5 h-5 md:w-3.5 md:h-3.5 text-brand-600" />
                  <span className="hidden md:inline max-w-[100px] truncate">
                    {user.name ? user.name.split(' ')[0] : 'Account'}
                  </span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 p-2 sm:p-2.5 md:py-1.5 md:px-3 rounded-full text-navy-900 md:bg-gray-100 hover:bg-gray-100 md:hover:bg-gray-200 text-navy-950 text-xs font-bold transition"
                  aria-label="Account"
                >
                  <User className="w-5 h-5 md:w-3.5 md:h-3.5 text-navy-600" />
                  <span className="hidden md:inline">Account</span>
                </Link>
              )}

              {/* Shopping Cart Trigger */}
              <Link
                href="/cart"
                onClick={() => {
                  removePromoCode();
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('reset_cart_promocode'));
                  }
                }}
                className="relative p-2 sm:p-2.5 rounded-full text-navy-900 hover:text-brand-600 hover:bg-gray-100 transition"
                aria-label="View Cart"
              >
                <ShoppingBag className="w-5 h-5" />
                {totalItems > 0 && (
                  <span className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] sm:text-[11px] font-black flex items-center justify-center shadow animate-scaleIn">
                    {totalItems}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </div>

        {/* Desktop Mega Menus (Full Width for BOYS, GIRLS) */}
        {MAIN_NAVIGATION.map((item) => {
          if (activeMega === item.title && item.isMega && item.columns) {
            return (
              <MegaMenu
                key={item.title}
                item={item}
                onClose={() => setActiveMega(null)}
              />
            );
          }
          return null;
        })}
      </header>

      {/* Mobile Drawer Navigation */}
      <MobileNav isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      {/* Search Modal */}
      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}
