'use client';

import React, { useEffect, useState } from 'react';
import {
  Truck,
  Check,
  AlertCircle,
  RefreshCw,
  Save,
  Zap,
  MapPin,
} from 'lucide-react';
import {
  DEFAULT_SHIPROCKET_SETTINGS,
  ShiprocketCourierStrategy,
  ShiprocketPickupLocation,
  ShiprocketSettings,
} from '@/lib/shiprocketTypes';

interface ShiprocketConfigStatus {
  configured: boolean;
  email: string | null;
  hasPassword: boolean;
  pickupLocation: string;
  originPin: string;
  autoShipEnv: boolean;
}

export default function ShiprocketSettingsCard() {
  const [settings, setSettings] = useState<ShiprocketSettings>(DEFAULT_SHIPROCKET_SETTINGS);
  const [config, setConfig] = useState<ShiprocketConfigStatus | null>(null);
  const [pickupLocations, setPickupLocations] = useState<ShiprocketPickupLocation[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/shiprocket/settings')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json?.data) {
          setSettings(json.data);
        }
        if (json?.config) {
          setConfig(json.config);
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e?: React.FormEvent, override?: ShiprocketSettings) => {
    if (e) e.preventDefault();
    const payload = override || settings;
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/api/shiprocket/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json?.success && json?.data) {
        setSettings(json.data);
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
      if (json?.config) {
        setConfig(json.config);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestAuth = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/shiprocket/auth-test');
      const json = await res.json();
      if (json?.config) setConfig(json.config);
      if (res.ok && json?.success) {
        const locs: ShiprocketPickupLocation[] = Array.isArray(json.pickupLocations)
          ? json.pickupLocations
          : [];
        setPickupLocations(locs);
        if (typeof json.walletBalance === 'number') {
          setWalletBalance(json.walletBalance);
        }
        const walletText =
          typeof json.walletBalance === 'number'
            ? ` Wallet balance: ₹${json.walletBalance.toFixed(2)}.`
            : '';
        setTestResult({
          ok: true,
          message: `Authenticated successfully!${walletText} ${
            locs.length > 0
              ? `Found ${locs.length} pickup location(s): ${locs.map((l) => l.pickup_location).join(', ')}.`
              : 'Connected to Shiprocket API.'
          }`,
        });
      } else {
        setTestResult({
          ok: false,
          message: json?.error || 'Shiprocket authentication failed.',
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.message || 'Unable to reach Shiprocket auth endpoint.',
      });
    } finally {
      setTesting(false);
    }
  };

  const toggleAutoShip = async () => {
    const next = { ...settings, autoShipOnOrder: !settings.autoShipOnOrder };
    setSettings(next);
    await handleSave(undefined, next);
  };

  const isConfigured = Boolean(config?.configured);

  return (
    <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                Shiprocket Auto-Shipping API
              </h2>
              <span
                className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                  isConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {isConfigured ? 'Credentials Ready' : 'Needs SHIPROCKET_EMAIL'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Automatically creates Shiprocket orders, selects the best courier, assigns AWB, and schedules pickup — zero manual intervention. Promo discounts and shipping fees stay synced automatically.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={toggleAutoShip}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              settings.autoShipOnOrder
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-gray-100 text-gray-600 border-gray-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{settings.autoShipOnOrder ? 'Auto-Ship: ON' : 'Auto-Ship: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handleTestAuth}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'Testing...' : 'Test Auth'}</span>
          </button>
        </div>
      </div>

      {testResult && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
            testResult.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {testResult.ok ? (
            <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      {walletBalance !== null && walletBalance < 100 && (
        <div className="p-3 rounded-2xl border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            <strong>Action needed for 100% auto-delivery:</strong> Your Shiprocket wallet balance is{' '}
            <strong>₹{walletBalance.toFixed(2)}</strong>. Shiprocket requires at least{' '}
            <strong>₹100</strong> in your wallet to auto-assign AWBs and schedule courier pickups. Orders are still created automatically and ready for dispatch once recharged.
          </span>
        </div>
      )}

      {config && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">API User Email</span>
            <span className="font-bold text-navy-950 font-mono truncate block">
              {config.email || 'Not set in .env.local'}
            </span>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">API Password</span>
            <span className="font-bold text-navy-950">
              {config.hasPassword ? 'Configured (hidden)' : 'Missing'}
            </span>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Webhook URL</span>
            <span className="font-mono text-[11px] text-navy-950 truncate block">
              /api/logistics/tracking-updates
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-gray-700 mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-gray-400" />
              Pickup Location Name
            </label>
            {pickupLocations.length > 0 ? (
              <select
                value={settings.pickupLocation}
                onChange={(e) => {
                  const chosen = pickupLocations.find((l) => l.pickup_location === e.target.value);
                  setSettings({
                    ...settings,
                    pickupLocation: e.target.value,
                    originPin: chosen?.pin_code ? String(chosen.pin_code) : settings.originPin,
                  });
                }}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {pickupLocations.map((loc) => (
                  <option key={loc.id} value={loc.pickup_location}>
                    {loc.pickup_location} ({loc.pin_code})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={settings.pickupLocation}
                onChange={(e) => setSettings({ ...settings, pickupLocation: e.target.value })}
                placeholder="Primary"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            )}
          </div>

          <div>
            <label className="block font-bold text-gray-700 mb-1">Origin PIN Code</label>
            <input
              type="text"
              maxLength={6}
              value={settings.originPin}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  originPin: e.target.value.replace(/\D/g, '').slice(0, 6),
                })
              }
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-mono font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="block font-bold text-gray-700 mb-1">Courier Selection Strategy</label>
            <select
              value={settings.preferredCourierStrategy}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  preferredCourierStrategy: e.target.value as ShiprocketCourierStrategy,
                })
              }
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="recommended">Recommended (Best Score)</option>
              <option value="cheapest">Cheapest Rate</option>
              <option value="fastest">Fastest Delivery</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-gray-700 mb-1">Default Weight (kg / item)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={settings.defaultWeightKg}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  defaultWeightKg: Math.max(0.1, Number(e.target.value) || 0.6),
                })
              }
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-gray-500">
            Box defaults: <strong>{settings.defaultLengthCm} × {settings.defaultBreadthCm} × {settings.defaultHeightCm} cm</strong> • HSN: <strong>{settings.hsnCode}</strong> • Delhivery remains kept as suspended fallback.
          </p>
          <div className="flex items-center gap-2.5">
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                <Check className="w-4 h-4" />
                Saved!
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Shiprocket Settings'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
