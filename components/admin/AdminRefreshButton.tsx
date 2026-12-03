'use client';

import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface AdminRefreshButtonProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export default function AdminRefreshButton({
  variant = 'light',
  className = '',
}: AdminRefreshButtonProps) {
  const [spinning, setSpinning] = useState(false);

  const handleClick = () => {
    setSpinning(true);
    window.dispatchEvent(new CustomEvent('koskool_admin_refresh'));
    setTimeout(() => setSpinning(false), 450);
  };

  const baseStyles =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/20 text-white border-white/10 px-4 py-3 rounded-2xl'
      : 'bg-white hover:bg-gray-50 text-navy-950 border-gray-200 px-3.5 py-2 rounded-xl shadow-2xs';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={spinning}
      title="Refresh this admin section"
      className={`inline-flex items-center gap-1.5 text-xs font-bold border transition active:scale-[0.98] cursor-pointer disabled:opacity-70 shrink-0 ${baseStyles} ${className}`}
    >
      <RefreshCw
        className={`w-3.5 h-3.5 ${
          variant === 'dark' ? 'text-white' : 'text-brand-600'
        } ${spinning ? 'animate-spin' : ''}`}
      />
      <span>{spinning ? 'Refreshing...' : 'Refresh'}</span>
    </button>
  );
}
