'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Building2,
  Navigation,
} from 'lucide-react';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <footer className="bg-[#181818] text-gray-300 pt-8 pb-6 border-t border-neutral-800 w-full max-w-full overflow-hidden">
      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8">
          {/* Column 1: Brand Info */}
          <div className="col-span-2 space-y-4">
            <Link href="/" className="inline-block group">
              <Image
                src="/logo.png"
                alt="KOSKOOL"
                width={150}
                height={46}
                className="h-9 sm:h-10 w-auto object-contain brightness-105 group-hover:scale-[1.02] transition-transform duration-150"
              />
              <span className="block text-[10px] font-bold text-brand-400 tracking-widest uppercase mt-2">
                Aaao School Chale Hum
              </span>
            </Link>
            <p className="text-xs text-gray-400 leading-relaxed pr-4">
              KOSKOOL is India’s dedicated brand for durable, comfortable school footwear for school-going kids. Engineered to support children from primary classes through high school milestones.
            </p>

            <div className="space-y-2 pt-2 text-xs">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-white font-semibold">Factory Address:</span>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-gray-300 hover:text-brand-400 transition underline underline-offset-2 mt-0.5"
                    title="Open Factory in Google Maps"
                  >
                    Sector 2, Bawana Industrial Area, Delhi - 110039 ↗
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white font-medium pl-6">Owner:</span>
                <span className="text-gray-300">Vipul Singla</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-brand-400 shrink-0" />
                <a href="tel:+918130458265" className="hover:text-white transition">
                  +91 8130458265
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-brand-400 shrink-0" />
                <a href="mailto:Koskoolshoes@gmail.com" className="hover:text-white transition">
                  Koskoolshoes@gmail.com
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: ABOUT KOSKOOL */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider border-b border-navy-800 pb-2">
              ABOUT KOSKOOL
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-white transition">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/about#story" className="hover:text-white transition">
                  Our Story
                </Link>
              </li>
              <li>
                <Link href="/about#factory" className="hover:text-white transition">
                  Factory &amp; Manufacturing
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: SHOP FOOTWEAR */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider border-b border-navy-800 pb-2">
              SHOP FOOTWEAR
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/collections/school-shoes" className="hover:text-white transition">
                  School Shoes
                </Link>
              </li>
              <li>
                <Link href="/collections/velcro" className="hover:text-white transition">
                  Gola Velcro
                </Link>
              </li>
              <li>
                <Link href="/collections/laces" className="hover:text-white transition">
                  Gola Laces
                </Link>
              </li>
              <li>
                <Link href="/collections/knitting" className="hover:text-white transition">
                  Knitting
                </Link>
              </li>
              <li>
                <Link href="/collections/customised" className="hover:text-white transition">
                  Customised Schools
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: CUSTOMER SUPPORT */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider border-b border-navy-800 pb-2">
              CUSTOMER SUPPORT
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/account" className="hover:text-white transition">
                  My Account
                </Link>
              </li>
              <li>
                <Link href="/track-order" className="hover:text-white transition">
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/policies/shipping" className="hover:text-white transition">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/refund" className="hover:text-white transition">
                  Return &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/cancellation" className="hover:text-white transition">
                  Cancellation Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-white transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-white transition">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/policies/faqs" className="hover:text-white transition">
                  FAQs
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Newsletter Section */}
        <div className="mt-8 pt-6 border-t border-neutral-800 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center md:text-left">
            <h4 className="text-sm font-bold text-white">Join the KOSKOOL School Club</h4>
            <p className="text-xs text-gray-400">
              Get back-to-school discount codes, size guides &amp; uniform tips straight to your inbox.
            </p>
          </div>

          <form onSubmit={handleSubscribe} className="flex w-full md:w-auto max-w-md gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              required
              className="px-4 py-2 text-xs rounded-xl bg-neutral-800 border border-neutral-700 text-white placeholder-gray-500 focus:outline-none focus:border-brand-500 flex-1 md:w-64"
            />
            <button
              type="submit"
              className="bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition shadow flex items-center gap-1 shrink-0"
            >
              {subscribed ? 'Subscribed!' : 'Subscribe'}
              {!subscribed && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </form>
        </div>

        {/* Bottom copyright & Socials */}
        <div className="mt-6 pt-5 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <p>
            © 2026 KOSKOOL. Owner: Vipul Singla. Factory:{' '}
            <a
              href="https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-brand-400 underline underline-offset-2 transition"
              title="Open factory in Google Maps"
            >
              Sector 2, Bawana Industrial Area, Delhi
            </a>
            . All rights reserved.
          </p>

          <div className="flex items-center gap-4">
            <a
              href="https://wa.me/918130458265"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-emerald-400 transition"
              title="WhatsApp KOSKOOL"
            >
              WhatsApp
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-pink-400 transition"
            >
              Instagram
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-blue-400 transition"
            >
              Facebook
            </a>
            <a
              href="https://youtube.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-red-400 transition"
            >
              YouTube
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
