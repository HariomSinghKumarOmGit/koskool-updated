'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Database,
  Building,
  ShieldCheck,
  Copy,
  Check,
  RefreshCw,
  HardDrive,
  Truck,
  Save,
  Package,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  getShippingSettings,
  saveShippingSettings,
  ShippingSettings,
  DEFAULT_SHIPPING_SETTINGS,
} from '@/services/api';

export default function AdminSettingsPage() {
  const [supabaseConnected, setSupabaseConnected] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Global Shipping Settings
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);
  const [savingShipping, setSavingShipping] = useState(false);
  const [shippingSaved, setShippingSaved] = useState(false);

  const checkConnection = async () => {
    setChecking(true);
    try {
      const { error } = await supabase.from('products').select('count', { count: 'exact' });
      // If error is PGRST205 (table doesn't exist yet), connection is still reachable!
      if (!error || (error && error.code === 'PGRST205')) {
        setSupabaseConnected(true);
      } else {
        setSupabaseConnected(false);
      }
    } catch {
      setSupabaseConnected(false);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkConnection();
    getShippingSettings().then((s) => setShippingSettings(s)).catch(() => {});
  }, []);

  const handleSaveShippingSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingShipping(true);
    setShippingSaved(false);
    try {
      const res = await saveShippingSettings(shippingSettings);
      setShippingSettings(res.data);
      setShippingSaved(true);
      setTimeout(() => setShippingSaved(false), 3000);
    } finally {
      setSavingShipping(false);
    }
  };

  const handleToggleMasterShipping = async () => {
    const next = { ...shippingSettings, shippingEnabled: !shippingSettings.shippingEnabled };
    setShippingSettings(next);
    await saveShippingSettings(next);
    setShippingSaved(true);
    setTimeout(() => setShippingSaved(false), 2500);
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(`-- KOSKOOL Supabase SQL Schema
-- Run in Supabase Dashboard -> SQL Editor
-- File located at: supabase/schema.sql in project repository`);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-black text-navy-950">System Settings &amp; Architecture</h1>
        <p className="text-xs text-gray-500">
          Manufacturing facility metadata, Supabase credentials, storage buckets, and database sync.
        </p>
      </div>

      {/* Global Shipping Charges & Default Rules */}
      <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                Default Store Shipping Charges
              </h2>
              <p className="text-xs text-gray-500">
                Turn shipping ON/OFF globally and set default shipping fee below a minimum order amount. Individual products can still override this.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleMasterShipping}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer shadow-sm border ${
              shippingSettings.shippingEnabled
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-300'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                shippingSettings.shippingEnabled ? 'bg-white' : 'bg-gray-400'
              }`}
            />
            <span>
              {shippingSettings.shippingEnabled ? 'Shipping Charges: ON' : 'Shipping Charges: OFF (Free)'}
            </span>
          </button>
        </div>

        <form onSubmit={handleSaveShippingSettings} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Default Shipping Charge */}
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
              <label className="block text-xs font-bold text-gray-700">
                Default Shipping Charge (₹)
              </label>
              <input
                type="number"
                min={0}
                disabled={!shippingSettings.shippingEnabled}
                value={shippingSettings.defaultShippingCharge}
                onChange={(e) =>
                  setShippingSettings({
                    ...shippingSettings,
                    defaultShippingCharge: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-black text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-gray-400 font-bold">Quick:</span>
                {[0, 40, 50, 100, 150].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={!shippingSettings.shippingEnabled}
                    onClick={() => setShippingSettings({ ...shippingSettings, defaultShippingCharge: amt })}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition ${
                      shippingSettings.defaultShippingCharge === amt
                        ? 'bg-navy-950 text-white border-navy-950'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                    } disabled:opacity-40`}
                  >
                    {amt === 0 ? '₹0 (Free)' : `₹${amt}`}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-500">
                Charged when order subtotal is below the free-shipping threshold (unless overridden per product).
              </p>
            </div>

            {/* Free Shipping Below Threshold */}
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-700">
                  Charge Shipping Below Order Amount (₹)
                </label>
                <button
                  type="button"
                  disabled={!shippingSettings.shippingEnabled}
                  onClick={() =>
                    setShippingSettings({
                      ...shippingSettings,
                      freeShippingThreshold: shippingSettings.freeShippingThreshold === 0 ? 500 : 0,
                    })
                  }
                  className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border transition ${
                    shippingSettings.freeShippingThreshold === 0
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'
                  } disabled:opacity-40`}
                >
                  {shippingSettings.freeShippingThreshold === 0 ? '✓ Always Charge' : 'Always Charge'}
                </button>
              </div>
              <input
                type="number"
                min={0}
                disabled={!shippingSettings.shippingEnabled}
                value={shippingSettings.freeShippingThreshold}
                onChange={(e) =>
                  setShippingSettings({
                    ...shippingSettings,
                    freeShippingThreshold: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-black text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-gray-400 font-bold">Quick:</span>
                {[0, 399, 500, 799, 999].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={!shippingSettings.shippingEnabled}
                    onClick={() => setShippingSettings({ ...shippingSettings, freeShippingThreshold: amt })}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition ${
                      shippingSettings.freeShippingThreshold === amt
                        ? 'bg-navy-950 text-white border-navy-950'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                    } disabled:opacity-40`}
                  >
                    {amt === 0 ? 'No Free Limit' : `₹${amt}`}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-500">
                {shippingSettings.freeShippingThreshold > 0
                  ? `Orders ≥ ₹${shippingSettings.freeShippingThreshold} ship FREE. Orders below ₹${shippingSettings.freeShippingThreshold} pay ₹${shippingSettings.defaultShippingCharge}.`
                  : `All orders pay ₹${shippingSettings.defaultShippingCharge} shipping (set > 0 for free shipping above an amount).`}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs font-semibold text-gray-600 bg-blue-50/70 border border-blue-100 px-3.5 py-2 rounded-xl">
              {!shippingSettings.shippingEnabled ? (
                <span className="text-emerald-700 font-bold">
                  Active Rule: Shipping is OFF — all products ship FREE (₹0) across the store.
                </span>
              ) : shippingSettings.freeShippingThreshold > 0 ? (
                <span>
                  Active Rule: <strong>₹{shippingSettings.defaultShippingCharge}</strong> shipping on orders below{' '}
                  <strong>₹{shippingSettings.freeShippingThreshold}</strong> • <strong>FREE</strong> on ₹
                  {shippingSettings.freeShippingThreshold}+ (unless overridden per product).
                </span>
              ) : (
                <span>
                  Active Rule: <strong>₹{shippingSettings.defaultShippingCharge}</strong> flat shipping on all orders
                  (unless overridden per product).
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {shippingSaved && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                  <Check className="w-4 h-4" />
                  Saved!
                </span>
              )}
              <button
                type="submit"
                disabled={savingShipping}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow transition disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingShipping ? 'Saving...' : 'Save Shipping Rules'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Delhivery One Courier Integration (Suspended for Next Update) */}
      <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                  Courier Delivery API (Delhivery One)
                </h2>
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-200">
                  Suspended for Next Update
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Automated courier API calls (serviceability, AWB generation, live API tracking) are paused. All deliveries are currently managed manually.
              </p>
            </div>
          </div>

          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold shadow-sm transition self-start sm:self-auto shrink-0"
          >
            <span>Manage Manual Deliveries</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Factory & Brand Profile */}
        <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <Building className="w-5 h-5 text-brand-600" />
            <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
              Manufacturing Facility Profile
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="font-bold text-gray-500 uppercase text-[10px] block">Brand Name</span>
              <span className="font-black text-navy-950 text-sm">KOSKOOL Footwear</span>
              <p className="text-gray-500 text-[11px]">Motto: &quot;Aaao School Chale Hum&quot;</p>
            </div>

            <div>
              <span className="font-bold text-gray-500 uppercase text-[10px] block">
                Manufacturing Unit
              </span>
              <span className="font-bold text-navy-950">
                Sector 2, Bawana Industrial Area, Delhi
              </span>
              <p className="text-gray-500 text-[11px]">
                Primary production &amp; dispatch hub for school shoes.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="font-bold text-gray-400 text-[10px] block uppercase">
                  Founder &amp; Owner
                </span>
                <span className="font-bold text-navy-950">Vipul Singla</span>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="font-bold text-gray-400 text-[10px] block uppercase">
                  Institutional Hotline
                </span>
                <span className="font-bold text-navy-950 font-mono">+91 8130458265</span>
              </div>
            </div>

            <div className="p-3 bg-brand-50/60 rounded-xl border border-brand-100">
              <span className="font-bold text-brand-900 block">Uniform Standard:</span>
              <p className="text-[11px] text-brand-800 mt-0.5">
                Strict adherence to CBSE, ICSE and State Board uniform footwear specifications with anti-skid rubber soles.
              </p>
            </div>
          </div>
        </div>

        {/* Supabase Connection & Storage Status */}
        <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                Supabase Backend Engine
              </h2>
            </div>
            <button
              onClick={checkConnection}
              disabled={checking}
              className="p-1.5 text-gray-400 hover:text-navy-950 rounded-lg hover:bg-gray-100 transition"
              title="Re-check Connection"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="space-y-0.5">
                <span className="font-bold text-navy-950 block">Project Reference</span>
                <span className="font-mono text-[11px] text-gray-500">srndqucwzvtfsjyagheg</span>
              </div>
              <span
                className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${
                  supabaseConnected
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {supabaseConnected ? 'Online & Connected' : 'Checking / Connecting'}
              </span>
            </div>

            <div>
              <span className="font-bold text-gray-500 uppercase text-[10px] block">
                API Endpoint URL
              </span>
              <code className="block bg-gray-100 p-2 rounded-xl font-mono text-[11px] text-navy-950 overflow-x-auto">
                https://srndqucwzvtfsjyagheg.supabase.co
              </code>
            </div>

            <div className="space-y-2">
              <span className="font-bold text-gray-500 uppercase text-[10px] block">
                Supabase Storage Buckets
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-brand-600" />
                    <span className="font-bold text-navy-950">product-images</span>
                  </div>
                  <span className="text-[10px] text-emerald-600 font-bold">Public</span>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-purple-600" />
                    <span className="font-bold text-navy-950">promotions</span>
                  </div>
                  <span className="text-[10px] text-emerald-600 font-bold">Public</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Database Migration & SQL Setup */}
        <div className="col-span-full bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                  Supabase SQL Migration File Ready
                </h2>
                <p className="text-xs text-gray-500">
                  Located in project root: <code className="font-bold">supabase/schema.sql</code>
                </p>
              </div>
            </div>

            <button
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-navy-950 text-xs font-bold transition"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Path Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy SQL Reference</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-1">
              <span className="font-bold text-navy-950 block">Step 1: Open SQL Editor</span>
              <p className="text-[11px] text-gray-500">
                Go to your Supabase Dashboard and click <strong>SQL Editor</strong> in the left menu.
              </p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-1">
              <span className="font-bold text-navy-950 block">Step 2: Paste Schema</span>
              <p className="text-[11px] text-gray-500">
                Open <code className="bg-white px-1 rounded">supabase/schema.sql</code>, copy its content, and paste it into the editor.
              </p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-1">
              <span className="font-bold text-navy-950 block">Step 3: Click Run</span>
              <p className="text-[11px] text-gray-500">
                Click <strong>Run</strong>. All tables, RLS policies, buckets, and promo codes will be created in seconds!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
