'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { useAuth, UserProfile } from '@/context/AuthContext';

type OtpStep = 'phone' | 'otp' | 'profile';

interface OtpAuthFormProps {
  onSuccess?: (user: UserProfile) => void;
  submitLabel?: string;
}

const OTP_LENGTH = 6;

function sanitizePhoneInput(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
}

function formatDisplay(phone10: string): string {
  if (phone10.length !== 10) return phone10;
  return `+91 ${phone10.slice(0, 5)} ${phone10.slice(5)}`;
}

export default function OtpAuthForm({ onSuccess, submitLabel }: OtpAuthFormProps) {
  const { completePhoneAuth, guestProfile } = useAuth();

  const [step, setStep] = useState<OtpStep>('phone');
  const [phone, setPhone] = useState(() => sanitizePhoneInput(guestProfile?.phone || ''));
  const [formattedPhone, setFormattedPhone] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [cooldown, setCooldown] = useState(0);

  const [name, setName] = useState(guestProfile?.name || '');
  const [email, setEmail] = useState(guestProfile?.email || '');

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const autoVerifyTriggeredRef = useRef(false);

  // Countdown timer for Resend OTP
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Focus first OTP box when entering OTP step
  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 60);
    }
  }, [step]);

  const sendOtpRequest = async (isResend = false) => {
    const cleanPhone = sanitizePhoneInput(phone);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setError('');
    setInfoMsg('');
    if (isResend) {
      setResending(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        setError(data?.error || 'Failed to send OTP. Please try again.');
        if (typeof data?.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setCooldown(data.retryAfterSeconds);
        }
        return;
      }

      setPhone(cleanPhone);
      setFormattedPhone(data.formattedPhone || formatDisplay(cleanPhone));
      setOtpToken(data.otpToken);
      setDigits(Array(OTP_LENGTH).fill(''));
      autoVerifyTriggeredRef.current = false;
      setCooldown(data.cooldownSeconds || 30);
      setStep('otp');
      setInfoMsg(
        isResend
          ? `A new 6-digit OTP has been sent to ${data.formattedPhone || formatDisplay(cleanPhone)}.`
          : `6-digit OTP sent via SMS to ${data.formattedPhone || formatDisplay(cleanPhone)}.`
      );
    } catch {
      setError('Network error while sending OTP. Please check your connection and try again.');
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  const finalizeSession = async (
    tokenToUse: string,
    profileName?: string,
    profileEmail?: string
  ) => {
    const res = await fetch('/api/auth/phone-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        verifiedToken: tokenToUse,
        name: profileName?.trim() || undefined,
        email: profileEmail?.trim() || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.success || !data?.user) {
      setError(data?.error || 'Could not sign you in. Please try again.');
      return false;
    }

    await completePhoneAuth(data.user, data.supabaseSession || null);
    if (onSuccess) {
      onSuccess(data.user);
    }
    return true;
  };

  const verifyOtpCode = async (codeOverride?: string) => {
    const code = (codeOverride ?? digits.join('')).replace(/\D/g, '');
    if (code.length !== OTP_LENGTH) {
      setError(`Please enter all ${OTP_LENGTH} digits of the OTP.`);
      return;
    }

    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otpToken, code }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.verifiedToken) {
        const extra =
          typeof data?.attemptsRemaining === 'number' && data.attemptsRemaining > 0
            ? ` (${data.attemptsRemaining} attempts left)`
            : '';
        setError((data?.error || 'Incorrect OTP code. Please try again.') + extra);
        autoVerifyTriggeredRef.current = false;
        return;
      }

      setVerifiedToken(data.verifiedToken);

      if (data.isNewUser) {
        if (data.existingProfile?.name) setName(data.existingProfile.name);
        if (data.existingProfile?.email) setEmail(data.existingProfile.email);
        setInfoMsg('Mobile number verified! Enter your name to complete your account.');
        setStep('profile');
      } else {
        setInfoMsg('Mobile verified! Signing you in...');
        await finalizeSession(
          data.verifiedToken,
          data.existingProfile?.name || undefined,
          data.existingProfile?.email || undefined
        );
      }
    } catch {
      setError('Network error while verifying OTP. Please try again.');
      autoVerifyTriggeredRef.current = false;
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtpRequest(false);
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyOtpCode();
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name to continue.');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }

    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      await finalizeSession(verifiedToken, trimmedName, trimmedEmail);
    } catch {
      setError('Failed to create your account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    setError('');

    // Handle multi-digit paste or autofill into a single box
    if (clean.length > 1) {
      const next = [...digits];
      const pasted = clean.slice(0, OTP_LENGTH).split('');
      for (let i = 0; i < OTP_LENGTH; i++) {
        next[i] = pasted[i] || '';
      }
      setDigits(next);
      const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();

      if (pasted.length === OTP_LENGTH && !autoVerifyTriggeredRef.current && !loading) {
        autoVerifyTriggeredRef.current = true;
        verifyOtpCode(next.join(''));
      }
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);

    if (clean && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    const combined = next.join('');
    if (
      clean &&
      index === OTP_LENGTH - 1 &&
      combined.length === OTP_LENGTH &&
      !autoVerifyTriggeredRef.current &&
      !loading
    ) {
      autoVerifyTriggeredRef.current = true;
      verifyOtpCode(combined);
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setDigits(next);
    setError('');
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();

    if (pasted.length === OTP_LENGTH && !autoVerifyTriggeredRef.current && !loading) {
      autoVerifyTriggeredRef.current = true;
      verifyOtpCode(next.join(''));
    }
  };

  const handleChangeNumber = () => {
    setStep('phone');
    setDigits(Array(OTP_LENGTH).fill(''));
    setOtpToken('');
    setVerifiedToken('');
    setError('');
    setInfoMsg('');
    autoVerifyTriggeredRef.current = false;
  };

  return (
    <div className="space-y-4">
      {/* Error Alert */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span className="flex-1 leading-relaxed">{error}</span>
        </div>
      )}

      {/* Info / Success Alert */}
      {infoMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <span className="flex-1 leading-relaxed">{infoMsg}</span>
        </div>
      )}

      {/* STEP 1: Enter Mobile Number */}
      {step === 'phone' && (
        <form onSubmit={handlePhoneSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Mobile Number *
            </label>
            <div className="flex items-stretch rounded-xl border border-gray-200 bg-gray-50 overflow-hidden focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 transition">
              <div className="flex items-center gap-1.5 px-3.5 bg-gray-100 border-r border-gray-200 text-xs font-bold text-navy-950 select-none shrink-0">
                <Smartphone className="w-3.5 h-3.5 text-brand-600" />
                <span>+91</span>
              </div>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                autoFocus
                required
                value={phone}
                onChange={(e) => {
                  setPhone(sanitizePhoneInput(e.target.value));
                  setError('');
                }}
                placeholder="Enter 10-digit mobile number"
                className="flex-1 bg-transparent px-3.5 py-3 text-sm text-navy-950 font-semibold tracking-wide focus:outline-none placeholder:text-gray-400 placeholder:font-normal placeholder:tracking-normal"
              />
            </div>
            <p className="text-[11px] text-gray-500 mt-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>No password needed — we&apos;ll send a 6-digit OTP via SMS.</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || phone.length < 10}
            className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs py-3.5 px-6 rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending OTP...</span>
              </>
            ) : (
              <>
                <span>{submitLabel || 'Send OTP'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}

      {/* STEP 2: Enter 6-Digit OTP */}
      {step === 'otp' && (
        <form onSubmit={handleOtpSubmit} className="space-y-4">
          <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs">
            <div>
              <span className="text-gray-500 block text-[10px] uppercase tracking-wider font-bold">
                OTP sent to
              </span>
              <span className="font-black text-navy-950 font-mono text-sm">
                {formattedPhone || formatDisplay(phone)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleChangeNumber}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:text-brand-700 hover:underline shrink-0"
            >
              <Pencil className="w-3 h-3" />
              <span>Change number</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-2 text-center">
              Enter 6-Digit OTP
            </label>
            <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={idx === 0 ? OTP_LENGTH : 1}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  onPaste={handleOtpPaste}
                  aria-label={`OTP digit ${idx + 1}`}
                  className="w-full h-12 sm:h-13 text-center text-lg font-black text-navy-950 bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 focus:bg-white transition"
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || digits.join('').length !== OTP_LENGTH}
            className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs py-3.5 px-6 rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <span>Verify &amp; Continue</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-center pt-1">
            <button
              type="button"
              onClick={() => sendOtpRequest(true)}
              disabled={cooldown > 0 || resending || loading}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-950 hover:text-brand-600 disabled:text-gray-400 transition"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              <span>
                {resending
                  ? 'Sending new OTP...'
                  : cooldown > 0
                  ? `Resend OTP in ${cooldown}s`
                  : 'Resend OTP'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: New User Profile Completion */}
      {step === 'profile' && (
        <form onSubmit={handleProfileSubmit} className="space-y-3.5">
          <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold font-mono">{formattedPhone || formatDisplay(phone)}</span>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
              Verified
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Full Name *</label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Parent or Student Full Name"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Email Address <span className="text-gray-400 font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="name@example.com (for receipts)"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || name.trim().length < 2}
            className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs py-3.5 px-6 rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Create Account &amp; Continue</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
