'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Smartphone,
} from 'lucide-react';
import OtpAuthForm from '@/components/auth/OtpAuthForm';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get('redirect') || '';
  const isAdminRedirect = redirectUrl.startsWith('/admin');

  const { login, user, isLoading } = useAuth();

  const [useAdminLogin, setUseAdminLogin] = useState(isAdminRedirect);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAdminRedirect) {
      setUseAdminLogin(true);
    }
  }, [isAdminRedirect]);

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

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await login(email, password);
      if (!res.success) {
        setError(res.error || 'Invalid credentials');
      } else if (res.role === 'admin') {
        router.replace(redirectUrl || '/admin');
      } else {
        setError('Access Denied: This login is for store administrators only.');
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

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
          <h1 className="text-2xl font-black text-navy-950">
            {useAdminLogin ? 'Admin Sign In' : 'Sign In / Create Account'}
          </h1>
          <p className="text-xs text-gray-500">
            {useAdminLogin
              ? 'Sign in with your administrator email and password.'
              : 'Enter your mobile number to receive a 6-digit SMS OTP. New customers will create an account in seconds.'}
          </p>
        </div>

        {useAdminLogin ? (
          <>
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Admin Email *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@gmail.com"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Password *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-10 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs py-3 px-6 rounded-xl shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{loading ? 'Signing in...' : 'Sign In to Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {!isAdminRedirect && (
              <div className="pt-2 border-t border-gray-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setUseAdminLogin(false);
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:underline"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Customer Login with Mobile OTP</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <OtpAuthForm
              onSuccess={(u) => {
                if (u.role === 'admin') {
                  router.replace(redirectUrl || '/admin');
                } else {
                  router.replace(redirectUrl || '/account');
                }
              }}
            />

            <div className="pt-2 border-t border-gray-100 text-center">
              <button
                type="button"
                onClick={() => {
                  setUseAdminLogin(true);
                  setError('');
                }}
                className="text-[11px] font-semibold text-gray-400 hover:text-navy-950 transition"
              >
                Store Admin Sign In
              </button>
            </div>
          </>
        )}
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
