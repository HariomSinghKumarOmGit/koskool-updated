'use client';

import React, { useState } from 'react';
import { User, Smartphone, Send as LocationIcon, CheckCircle2, PhoneCall, MessageCircle } from 'lucide-react';
import { createInquiry } from '@/services/api';

const INQUIRY_TABS = ['Get Quotation', 'Get Price List', 'Discuss Requirement'] as const;
type InquiryTab = (typeof INQUIRY_TABS)[number];

const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039';
const PHONE_NUMBER = '+918130458265';
const WHATSAPP_URL =
  'https://wa.me/918130458265?text=Hello%20KOSKOOL%2C%20I%20would%20like%20to%20inquire%20about%20school%20shoes.';

export default function QuotationInquiryForm() {
  const [selectedTab, setSelectedTab] = useState<InquiryTab>('Get Quotation');
  const [message, setMessage] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobile.trim() && !message.trim()) return;
    setLoading(true);

    try {
      await createInquiry({
        customer_name: 'Website Visitor',
        phone: `${countryCode} ${mobile.trim()}`.trim(),
        inquiry_type: selectedTab,
        subject: selectedTab,
        message: message.trim() || `${selectedTab} request`,
      });
      setSubmitted(true);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="contact" className="bg-slate-50/70 rounded-3xl p-6 sm:p-10 lg:p-12 border border-gray-200/80 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column: Contact Details */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-800 pb-2 border-b-2 border-slate-400 inline-block pr-16">
              Contact Details
            </h2>
          </div>

          <div className="space-y-5 text-sm text-slate-700">
            {/* Owner & Operations */}
            <div className="flex items-start gap-3.5">
              <User className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900 text-base">Vipul Singla</p>
                <p className="text-slate-500 text-xs sm:text-sm">Owner &amp; Operations</p>
              </div>
            </div>

            {/* Inquiries / Dispatch */}
            <div className="flex items-center gap-3.5">
              <Smartphone className="w-5 h-5 text-slate-500 shrink-0" />
              <p className="text-slate-700">
                <span className="font-medium text-slate-600">Inquiries / Dispatch:</span>{' '}
                <a
                  href={`tel:${PHONE_NUMBER}`}
                  className="font-semibold text-slate-900 hover:text-brand-600 transition"
                >
                  +91 8130458265
                </a>
              </p>
            </div>

            {/* Factory Address */}
            <div className="flex items-start gap-3.5">
              <LocationIcon className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
              <p className="text-slate-700 leading-relaxed">
                <span className="font-medium text-slate-600">Factory Address:</span>{' '}
                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-800 hover:text-brand-600 underline underline-offset-2 transition"
                >
                  Sector 2, Bawana Industrial Area, Delhi - 110039, India
                </a>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={`tel:${PHONE_NUMBER}`}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg border border-slate-400 bg-white text-slate-800 font-semibold text-xs sm:text-sm tracking-wide hover:bg-slate-100 hover:border-slate-500 transition shadow-xs"
            >
              <PhoneCall className="w-4 h-4 text-slate-600" />
              <span>CALL ME</span>
            </a>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg border border-slate-400 bg-white text-slate-800 font-semibold text-xs sm:text-sm tracking-wide hover:bg-emerald-50 hover:border-emerald-500 hover:text-emerald-800 transition shadow-xs"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>SEND MSG</span>
            </a>
          </div>
        </div>

        {/* Right Column: Contact Us Card */}
        <div className="lg:col-span-6">
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200/90 shadow-lg">
            <h3 className="text-center text-base sm:text-lg font-bold text-slate-800 mb-5">
              Contact Us
            </h3>

            {submitted ? (
              <div className="p-6 bg-emerald-50 rounded-xl border border-emerald-200 text-center space-y-3">
                <div className="w-11 h-11 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-emerald-900">Inquiry Sent!</h4>
                <p className="text-xs text-emerald-700">
                  Thank you for contacting KOSKOOL. Our team will reach out to{' '}
                  <strong>{countryCode} {mobile}</strong> shortly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setMessage('');
                    setMobile('');
                  }}
                  className="text-xs font-bold text-emerald-800 underline hover:text-emerald-950 pt-1"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* 3 Pill Tabs */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {INQUIRY_TABS.map((tab) => {
                    const isActive = selectedTab === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setSelectedTab(tab)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                          isActive
                            ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>

                {/* Requirement Textarea */}
                <div>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us your requirement"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-400 resize-none"
                  />
                </div>

                {/* Country Code + Mobile Number */}
                <div className="flex items-stretch gap-2">
                  <div className="flex items-center gap-1.5 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 shrink-0">
                    <span aria-hidden="true">🇮🇳</span>
                    <select
                      aria-label="Country code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
                    >
                      <option value="+91">+91</option>
                      <option value="+971">+971</option>
                      <option value="+1">+1</option>
                      <option value="+44">+44</option>
                    </select>
                  </div>

                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="Mobile number"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-400"
                  />
                </div>

                {/* Contact Now Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold text-sm py-3 px-6 rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Sending...' : 'Contact Now'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
