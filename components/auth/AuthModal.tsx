'use client';

import React from 'react';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import OtpAuthForm from '@/components/auth/OtpAuthForm';

export default function AuthModal() {
  const { isAuthModalOpen, closeAuthModal } = useAuth();
  const router = useRouter();

  if (!isAuthModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-2xl space-y-5 animate-scaleIn">
        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-5 right-5 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center space-y-1.5">
          <Image
            src="/logo-circle.png"
            alt="KOSKOOL"
            width={48}
            height={48}
            className="w-12 h-12 rounded-full mx-auto shadow-md object-contain"
          />
          <h2 className="text-xl sm:text-2xl font-black text-navy-950">
            Sign In / Create Account
          </h2>
          <p className="text-xs text-gray-500">
            Verify your mobile number with OTP to access saved addresses, track orders, and checkout.
          </p>
        </div>

        <OtpAuthForm
          onSuccess={(u) => {
            if (u.role === 'admin') {
              router.push('/admin');
            }
          }}
        />
      </div>
    </div>
  );
}
