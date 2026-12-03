'use client';

import React from 'react';
import { Truck, ShieldCheck, Sparkles, Tag } from 'lucide-react';

interface AnnouncementItem {
  text: string;
  renderIcon: () => React.ReactNode;
}

function IndiaFlagIcon() {
  return (
    <svg
      viewBox="0 0 24 16"
      className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-white/20"
      aria-hidden="true"
    >
      <rect width="24" height="5.33" y="0" fill="#FF9933" />
      <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
      <rect width="24" height="5.33" y="10.67" fill="#138808" />
      <circle cx="12" cy="8" r="1.8" fill="none" stroke="#000080" strokeWidth="0.7" />
      <circle cx="12" cy="8" r="0.45" fill="#000080" />
    </svg>
  );
}

const ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    text: 'Free Shipping Across India',
    renderIcon: () => <Truck className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />,
  },
  {
    text: '100% Genuine Leather Footwear',
    renderIcon: () => <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />,
  },
  {
    text: 'Advance Technology & Craftsmanship',
    renderIcon: () => <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />,
  },
  {
    text: 'Extra 5% OFF Above ₹2000',
    renderIcon: () => <Tag className="w-3.5 h-3.5 text-brand-400 shrink-0" aria-hidden="true" />,
  },
  {
    text: 'Made in India',
    renderIcon: () => <IndiaFlagIcon />,
  },
];

// 6 identical groups (3 per 50% half) ensure seamless right-to-left looping across all viewport widths.
const TRACK_COPIES = [0, 1, 2, 3, 4, 5];

export default function AnnouncementRibbon() {
  return (
    <div
      role="region"
      aria-label="Store announcements"
      className="w-full max-w-full bg-black text-white overflow-hidden select-none border-b border-neutral-800/80"
    >
      <div className="animate-top-ribbon flex items-center py-2">
        {TRACK_COPIES.map((copyIdx) => (
          <div
            key={copyIdx}
            className="flex items-center shrink-0"
            aria-hidden={copyIdx > 0 ? true : undefined}
          >
            {ANNOUNCEMENTS.map((item, itemIdx) => (
              <div
                key={`${copyIdx}-${itemIdx}`}
                className="inline-flex items-center gap-2 px-5 sm:px-7 whitespace-nowrap"
              >
                {item.renderIcon()}
                <span className="text-[11.5px] sm:text-xs font-medium tracking-wide text-white/95">
                  {item.text}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
