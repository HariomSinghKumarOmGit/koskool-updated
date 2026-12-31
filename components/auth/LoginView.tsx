'use client';

import React, { useEffect, Suspense } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import OtpAuthForm from '@/components/auth/OtpAuthForm';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get('redirect') || '';
  const isAdminRedirect = redirectUrl.startsWith('/admin');

  const { user, isLoading } = useAuth();

  // If already logged in, redirect appropriately
  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === 'admin') {
        router.replace(redirectUrl || '/admin');
      } else if (!isAdminRedirect) {
        router.replace(redirectUrl || '/account');
      }
    }
  }, [user, isLoading, redirectUrl, isAdminRedirect, router]);

  return (
    <div className="bg-gray-50 min-h-screen py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-gray-200 shadow-xl space-y-6 animate-scaleIn">
        <div className="text-center space-y-2">
          <Image
            src="/logo-circle.png"
            alt="KOSKOOL"
            width={48}
            height={48}
            className="w-12 h-12 rounded-full mx-auto shadow-md object-contain"
          />
          <h1 className="text-2xl font-black text-navy-950">Sign In / Create Account</h1>
          <p className="text-xs text-gray-500">
            Enter your mobile number to receive a 6-digit SMS OTP. New customers will create an account in seconds.
          </p>
        </div>

        <OtpAuthForm
          onSuccess={(u) => {
            if (u.role === 'admin') {
              router.replace(redirectUrl || '/admin');
            } else {
              router.replace(redirectUrl || '/account');
            }
          }}
        />
      </div>
    </div>
  );
}

export default function LoginView() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
