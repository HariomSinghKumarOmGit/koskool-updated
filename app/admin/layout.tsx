'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Package,
  Layers,
  Image as ImageIcon,
  Lock,
  Truck,
  MessageSquare,
  TicketPercent,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import { invalidateProductCaches } from '@/services/api';

interface NavItem {
  name: string;
  href: string;
  icon: any;
  badge?: string;
}

const NAVIGATION: NavItem[] = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Homepage & Layout', href: '/admin/homepage', icon: SlidersHorizontal, badge: 'Live Order' },
  { name: 'Hero Slides', href: '/admin/hero', icon: ImageIcon },
  { name: 'Categories', href: '/admin/categories', icon: Layers },
  { name: 'Products', href: '/admin/products', icon: Package },
  { name: 'Customer Reviews', href: '/admin/reviews', icon: Star, badge: 'Live' },
  { name: 'Promotional Board', href: '/admin/banners', icon: Sparkles },
  { name: 'Deliveries / Orders', href: '/admin/orders', icon: Truck },
  { name: 'Messages & Quotes', href: '/admin/inquiries', icon: MessageSquare },
  { name: 'Promo Codes', href: '/admin/promo-codes', icon: TicketPercent },
  { name: 'Settings', href: '/admin/settings', icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAdmin, isLoading, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminRefreshKey, setAdminRefreshKey] = useState(0);

  useEffect(() => {
    const onAdminRefresh = () => {
      invalidateProductCaches();
      setAdminRefreshKey((prev) => prev + 1);
      router.refresh();
    };
    window.addEventListener('koskool_admin_refresh', onAdminRefresh);
    return () => window.removeEventListener('koskool_admin_refresh', onAdminRefresh);
  }, [router]);

  // If on admin/login, do not wrap with sidebar
  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    if (!isLoading && !isAdmin && !isLoginPage) {
      router.replace(`/account/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAdmin, isLoading, isLoginPage, pathname, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-navy-950 border-t-brand-600 rounded-full animate-spin" />
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">
            Verifying Access...
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-gray-200 shadow-xl text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black text-navy-950">Sign In Required</h2>
          <p className="text-xs text-gray-500">
            You must be logged in with authorized privileges to access this page. Redirecting to login...
          </p>
          <div className="pt-2">
            <Link
              href={`/account/login?redirect=${encodeURIComponent(pathname)}`}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs rounded-xl shadow transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    router.replace('/account/login');
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row font-sans">
      {/* Mobile Top Bar */}
      <header className="md:hidden bg-navy-950 text-white px-4 py-3 flex items-center justify-between border-b border-navy-900 sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <Image
            src="/logo-circle.png"
            alt="KOSKOOL"
            width={32}
            height={32}
            className="w-8 h-8 rounded-full object-contain shadow shrink-0"
          />
          <div>
            <span className="font-black text-sm tracking-wider block">KOSKOOL</span>
            <span className="text-[9px] text-gray-400 block -mt-0.5">Management Portal</span>
          </div>
        </div>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-gray-300 hover:text-white rounded-lg hover:bg-navy-900 transition"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-navy-950 text-gray-300 flex flex-col justify-between transform transition-transform duration-200 ease-in-out md:translate-x-0 md:static md:inset-auto ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Logo & Store Header */}
          <div className="p-6 border-b border-navy-900">
            <Link href="/admin" className="flex items-center gap-3">
              <Image
                src="/logo-circle.png"
                alt="KOSKOOL"
                width={40}
                height={40}
                className="w-10 h-10 rounded-full object-contain shadow-lg shrink-0"
              />
              <div>
                <span className="font-black text-base text-white tracking-wider block">
                  KOSKOOL
                </span>
                <span className="text-[10px] text-brand-400 font-bold uppercase tracking-widest block">
                  Control Panel
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1.5 flex-1">
            <div className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-gray-500">
              Navigation
            </div>
            {NAVIGATION.map((item) => {
              const isActive =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-md shadow-brand-600/20'
                      : 'text-gray-400 hover:text-white hover:bg-navy-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] bg-navy-900 text-brand-300 px-2 py-0.5 rounded-full border border-brand-500/30">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer / User Profile & Logout */}
        <div className="p-4 border-t border-navy-900 space-y-3">
          <div className="p-3 bg-navy-900/60 rounded-xl border border-navy-800/80 flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <span className="text-xs font-bold text-white block truncate">
                {user?.name || 'Vipul Singla'}
              </span>
              <span className="text-[10px] text-gray-400 block font-mono truncate">
                {user?.email || 'manager@koskool.com'}
              </span>
            </div>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="Online" />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-gray-300 hover:text-white text-xs font-bold transition border border-navy-800"
            >
              <span>Live Site</span>
              <ExternalLink className="w-3 h-3" />
            </Link>

            <button
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 text-red-300 text-xs font-bold transition border border-red-800/40"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          <div key={adminRefreshKey} className="space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
