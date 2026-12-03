'use client';

import React from 'react';
import Link from 'next/link';
import { NavItem } from '@/data/navigation';
import { ChevronRight } from 'lucide-react';

interface MegaMenuProps {
  item: NavItem;
  onClose: () => void;
}

export default function MegaMenu({ item, onClose }: MegaMenuProps) {
  if (!item.columns || item.columns.length === 0) return null;

  const gridColsClass =
    item.columns.length === 1
      ? 'grid-cols-1'
      : item.columns.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-3';

  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-full z-50 w-max min-w-[560px] max-w-[90vw] bg-white border border-t-0 border-gray-200/90 rounded-b-3xl shadow-[0_22px_50px_-12px_rgba(15,23,42,0.18)] px-8 py-6 animate-fadeIn">
      {/* Subtle top-edge highlight connecting seamlessly to navbar */}
      <div className="absolute top-0 left-6 right-6 h-[2px] bg-gradient-to-r from-transparent via-brand-500/40 to-transparent" />

      <div className={`grid ${gridColsClass} gap-10`}>
        {item.columns.map((col, idx) => (
          <div key={idx} className="space-y-3 min-w-[165px]">
            {col.href ? (
              <Link
                href={col.href}
                onClick={onClose}
                className="group inline-flex items-center text-sm font-bold tracking-wider text-navy-900 uppercase border-b-2 border-brand-500 pb-1.5 hover:text-brand-600 transition"
              >
                <span>{col.heading}</span>
                <ChevronRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:translate-x-0.5 transition" />
              </Link>
            ) : (
              <h3 className="text-xs font-bold tracking-wider text-navy-900 uppercase border-b-2 border-brand-500 pb-1.5">
                {col.heading}
              </h3>
            )}

            <ul className="space-y-2 pt-1">
              {col.items.map((sub, sIdx) => (
                <li key={sIdx}>
                  <Link
                    href={sub.href}
                    onClick={onClose}
                    className="group flex items-center justify-between gap-4 text-sm text-gray-600 hover:text-brand-600 hover:translate-x-1 transition duration-150 py-1 whitespace-nowrap"
                  >
                    <span className="group-hover:font-medium">{sub.title}</span>
                    {sub.badge && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          sub.badge === 'Popular'
                            ? 'bg-amber-100 text-amber-800'
                            : sub.badge === 'PT Approved'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-red-50 text-brand-600'
                        }`}
                      >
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
    </div>
  );
}
