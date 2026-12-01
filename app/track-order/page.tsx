'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  PackageCheck,
  Truck,
  MapPin,
  Building,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Check,
  Navigation,
  Clock,
  ExternalLink,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { getOrderByIdOrNumber, Order, OrderStatus } from '@/services/api';
import { supabase } from '@/lib/supabase';
import type { DelhiveryTrackingResult } from '@/lib/delhiveryTypes';

const ORDER_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

function normalizeOrderStatus(status: OrderStatus): OrderStatus {
  switch (status) {
    case 'Order Placed':
      return 'Pending';
    case 'Order Confirmed':
      return 'Confirmed';
    case 'Packed':
      return 'Processing';
    case 'Picked Up':
    case 'In Transit':
      return 'Shipped';
    default:
      return status;
  }
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get('orderId') || '';

  const [orderNumber, setOrderNumber] = useState(initialOrderId);
  const [phone, setPhone] = useState('');
  const [orderData, setOrderData] = useState<Order | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [delhiveryTrack, setDelhiveryTrack] = useState<DelhiveryTrackingResult | null>(null);
  const [loadingDelhivery, setLoadingDelhivery] = useState(false);

  const fetchLiveDelhivery = async (waybill?: string, orderRef?: string) => {
    if (!waybill && !orderRef) return;
    setLoadingDelhivery(true);
    try {
      const qs = waybill
        ? `waybill=${encodeURIComponent(waybill)}`
        : `orderNumber=${encodeURIComponent(orderRef || '')}`;
      const res = await fetch(`/api/delhivery/track?${qs}`);
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setDelhiveryTrack(json.data);
      } else {
        setDelhiveryTrack(null);
      }
    } catch {
      setDelhiveryTrack(null);
    } finally {
      setLoadingDelhivery(false);
    }
  };

  // Automatically track if orderId was passed in URL query
  useEffect(() => {
    if (initialOrderId) {
      trackOrder(initialOrderId);
    }
  }, [initialOrderId]);

  const trackOrder = async (orderIdToTrack: string, silent = false) => {
    if (!orderIdToTrack.trim()) return;
    if (!silent) {
      setNotFound(false);
      setLoading(true);
      setDelhiveryTrack(null);
    } else {
      setRefreshing(true);
    }

    try {
      const order = await getOrderByIdOrNumber(orderIdToTrack.trim());
      if (order) {
        setOrderData(order);
        setNotFound(false);
        const isDelhivery =
          order.tracking_id &&
          (!order.courier_name || order.courier_name.toLowerCase().includes('delhivery'));
        if (isDelhivery) {
          fetchLiveDelhivery(order.tracking_id, order.order_number);
        } else if (order.order_number) {
          // Also check by orderNumber in case manifested without local cache
          fetchLiveDelhivery(undefined, order.order_number);
        }
      } else {
        // Fallback: if user typed a Delhivery AWB directly, try tracking on Delhivery
        const clean = orderIdToTrack.trim();
        let foundViaAwb = false;
        if (/^\d{10,20}$/.test(clean)) {
          try {
            const res = await fetch(`/api/delhivery/track?waybill=${encodeURIComponent(clean)}`);
            const json = await res.json();
            if (res.ok && json?.success && json.data) {
              setDelhiveryTrack(json.data);
              setOrderData(null);
              setNotFound(false);
              foundViaAwb = true;
            }
          } catch {
            // ignore
          }
        }
        if (!foundViaAwb && !silent) {
          setOrderData(null);
          setNotFound(true);
        }
      }
    } catch {
      if (!silent) {
        setOrderData(null);
        setNotFound(true);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Auto-refresh when admin updates orders (same tab, cross-tab, focus, or periodic poll)
  useEffect(() => {
    const activeId = orderData?.order_number || orderNumber.trim();
    if (!orderData || !activeId) return;

    const refresh = () => trackOrder(activeId, true);

    const handleDataUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail?.topic || detail.topic === 'orders') refresh();
    };

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key.includes('orders')) refresh();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    window.addEventListener('koskool_data_updated', handleDataUpdated);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', handleVisibility);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('koskool_orders_channel');
        bc.onmessage = () => refresh();
      } catch {
        // ignore
      }
    }

    const interval = setInterval(refresh, 15000);

    const realtimeChannel = orderData?.id
      ? supabase
          .channel(`track-order-realtime-${orderData.id}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'orders',
              filter: `id=eq.${orderData.id}`,
            },
            () => refresh()
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'order_tracking_updates',
              filter: `order_id=eq.${orderData.id}`,
            },
            () => refresh()
          )
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('koskool_data_updated', handleDataUpdated);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (bc) bc.close();
      if (realtimeChannel) supabase.removeChannel(realtimeChannel);
      clearInterval(interval);
    };
  }, [orderData?.id, orderData?.order_number, orderNumber]);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    trackOrder(orderNumber);
  };

  const getStatusBadgeClass = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Shipped':
      case 'Picked Up':
      case 'In Transit':
      case 'Out for Delivery':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Ready to Ship':
      case 'Processing':
      case 'Packed':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Failed Delivery':
      case 'RTO Initiated':
      case 'Returned':
      case 'Cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-100 text-brand-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Truck className="w-3.5 h-3.5" />
            <span>Factory Dispatch Tracking</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-navy-950">Track Your KOSKOOL Order</h1>
          <p className="text-xs sm:text-sm text-gray-600 max-w-lg mx-auto">
            Enter your order reference ID (e.g. KS-849201) to view real-time factory dispatch updates from our Bawana plant.
          </p>
        </div>

        {/* Tracking Input Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-6">
          <form onSubmit={handleTrackSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Order ID or Delhivery AWB *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. KS-849201 or Delhivery AWB"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500 uppercase font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Registered Mobile (Optional)
                </label>
                <input
                  type="tel"
                  placeholder="+91 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold py-3.5 px-6 rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Searching Supabase Orders...' : 'Track Package'}</span>
              <Search className="w-4 h-4" />
            </button>
          </form>

          {notFound && (
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-800 flex items-center gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>No order found with ID &quot;{orderNumber}&quot;. Please verify and try again.</span>
            </div>
          )}

          {/* Tracking Result View */}
          {orderData && (
            <div className="pt-6 border-t border-gray-100 space-y-6 animate-fadeIn">
              {/* Order Status Banner */}
              <div className="p-4 rounded-2xl bg-brand-50/50 border border-brand-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">
                    Order {orderData.order_number}
                  </span>
                  <h3 className="text-base font-black text-navy-950">
                    Recipient: {orderData.customer_name}
                  </h3>
                  <p className="text-xs text-gray-600">
                    Destination: {orderData.city}, {orderData.state} - {orderData.pincode}
                  </p>
                </div>

                <div className="text-left sm:text-right flex flex-col sm:items-end gap-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full border ${getStatusBadgeClass(
                        orderData.status
                      )}`}
                    >
                      {orderData.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => trackOrder(orderData.order_number, true)}
                      disabled={refreshing}
                      title="Refresh live tracking status"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-brand-300 text-[11px] font-bold text-gray-600 hover:text-brand-600 transition"
                    >
                      <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin text-brand-600' : ''}`} />
                      <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
                    </button>
                  </div>
                  <span className="text-[11px] text-gray-400 block pt-0.5">
                    Amount: <strong className="text-navy-950">₹{orderData.total_amount}</strong> ({orderData.items.length} items)
                  </span>
                </div>
              </div>

              {/* Courier & Dispatch Facility Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 space-y-1">
                  <span className="text-gray-400 text-[10px] uppercase font-bold block">
                    Manufacturing &amp; Dispatch Facility
                  </span>
                  <strong className="text-navy-950 block">Sector 2, Bawana Industrial Area, Delhi</strong>
                  <span className="text-[11px] text-gray-500">Quality Checked &amp; Uniform Dispatched</span>
                </div>

                <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 space-y-1">
                  <span className="text-gray-400 text-[10px] uppercase font-bold block">
                    Assigned Courier Service
                  </span>
                  <strong className="text-navy-950 block">
                    {orderData.courier_name || 'Bawana Factory Express Dispatch'}
                  </strong>
                  {orderData.tracking_id ? (
                    <div className="space-y-1">
                      <span className="text-[11px] font-mono text-brand-600 font-bold block">
                        Tracking / AWB: {orderData.tracking_id}
                      </span>
                      {(!orderData.courier_name ||
                        orderData.courier_name.toLowerCase().includes('delhivery')) && (
                        <a
                          href={`https://www.delhivery.com/track/package/${encodeURIComponent(orderData.tracking_id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-navy-950 hover:text-brand-600 underline"
                        >
                          <span>Track on Delhivery.com</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-gray-400">AWB assigned upon courier intake</span>
                  )}
                </div>
              </div>

              {/* Live Delhivery One Scan Feed */}
              {(loadingDelhivery || delhiveryTrack) && (
                <div className="p-4 bg-gradient-to-br from-red-50/70 to-orange-50/40 rounded-2xl border border-red-200/70 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-red-600 block">
                        Live Courier Feed • Delhivery One
                      </span>
                      {delhiveryTrack && (
                        <h4 className="text-sm font-black text-navy-950">
                          {delhiveryTrack.currentStatus}
                          {delhiveryTrack.statusLocation ? ` — ${delhiveryTrack.statusLocation}` : ''}
                        </h4>
                      )}
                    </div>
                    {delhiveryTrack?.waybill && (
                      <span className="text-[11px] font-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-red-200 text-navy-950">
                        AWB: {delhiveryTrack.waybill}
                      </span>
                    )}
                  </div>

                  {loadingDelhivery && !delhiveryTrack ? (
                    <p className="text-xs text-gray-600">Fetching live scans from Delhivery...</p>
                  ) : delhiveryTrack ? (
                    <>
                      <div className="flex flex-wrap gap-3 text-[11px] text-gray-700">
                        {delhiveryTrack.origin && (
                          <span>Origin: <strong>{delhiveryTrack.origin}</strong></span>
                        )}
                        {delhiveryTrack.destination && (
                          <span>Destination: <strong>{delhiveryTrack.destination}</strong></span>
                        )}
                        {delhiveryTrack.expectedDeliveryDate && (
                          <span className="text-emerald-700 font-bold">
                            Expected Delivery: {delhiveryTrack.expectedDeliveryDate}
                          </span>
                        )}
                      </div>

                      {delhiveryTrack.scans.length > 0 && (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                          {delhiveryTrack.scans.map((sc, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 bg-white rounded-xl border border-gray-100 text-xs flex items-start justify-between gap-3"
                            >
                              <div>
                                <strong className="text-navy-950">{sc.status}</strong>
                                {sc.location && (
                                  <span className="text-gray-500"> • {sc.location}</span>
                                )}
                                {sc.instructions && (
                                  <p className="text-[11px] text-gray-500 mt-0.5">{sc.instructions}</p>
                                )}
                              </div>
                              {sc.scanDateTime && (
                                <span className="text-[10px] font-mono text-gray-400 shrink-0">
                                  {new Date(sc.scanDateTime).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              )}

              {/* GPS Coordinates link if present */}
              {orderData.latitude && orderData.longitude && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                  <div className="flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Doorstep Delivery Coordinates Verified via Google Maps</span>
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${orderData.latitude},${orderData.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline text-emerald-900 inline-flex items-center gap-1"
                  >
                    <span>View Map</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {/* Live Vertical Timeline */}
              <div className="py-2 space-y-6">
                <h4 className="text-xs font-black uppercase text-navy-950 tracking-wider">
                  Delivery Timeline &amp; Factory Updates
                </h4>

                {orderData.status === 'Cancelled' ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3">
                    <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h5 className="text-xs font-black uppercase text-red-800">Order Cancelled</h5>
                      {orderData.updated_at && (
                        <span className="text-[10px] font-mono text-red-600 block">
                          {new Date(orderData.updated_at).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                      {orderData.tracking_notes && (
                        <p className="text-xs text-red-700">{orderData.tracking_notes}</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-8 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
                    {ORDER_STEPS.map((step, idx) => {
                      const normalizedStatus = normalizeOrderStatus(orderData.status);
                      const currentStepIndex = ORDER_STEPS.indexOf(normalizedStatus as any);
                      const isDone = currentStepIndex >= idx;
                      const isCurrent = normalizedStatus === step;

                      // Match with latest timestamped history record for this step
                      const updateRecord = [...(orderData.tracking_history || [])]
                        .reverse()
                        .find((h) => normalizeOrderStatus(h.status) === step);

                      return (
                        <div key={step} className="relative flex items-start gap-4">
                          <div
                            className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition ${
                              isDone
                                ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                                : 'bg-white border-gray-300 text-gray-300'
                            }`}
                          >
                            {isDone ? (
                              <Check className="w-3 h-3 stroke-[3]" />
                            ) : (
                              <span className="text-[9px] font-bold">{idx + 1}</span>
                            )}
                          </div>

                          <div className="space-y-0.5 flex-1">
                            <div className="flex items-center gap-2">
                              <h5
                                className={`text-xs font-bold ${
                                  isCurrent
                                    ? 'text-brand-600'
                                    : isDone
                                    ? 'text-navy-950'
                                    : 'text-gray-400'
                                }`}
                              >
                                {step}
                              </h5>
                              {isCurrent && (
                                <span className="text-[9px] font-black uppercase bg-brand-100 text-brand-800 px-2 py-0.5 rounded-full animate-pulse">
                                  Current Status
                                </span>
                              )}
                            </div>

                            {(() => {
                              const stepTime = updateRecord?.update_time || (isCurrent ? orderData.updated_at : undefined);
                              if (!stepTime) return null;
                              return (
                                <span className="text-[10px] text-gray-400 block font-mono">
                                  {new Date(stepTime).toLocaleDateString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              );
                            })()}

                            {updateRecord?.notes ? (
                              <p className="text-xs text-gray-600 pt-0.5 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                {updateRecord.notes}
                              </p>
                            ) : isCurrent && orderData.tracking_notes ? (
                              <p className="text-xs text-gray-600 pt-0.5 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                {orderData.tracking_notes}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Detailed Activity Log (shows every update from admin) */}
                {orderData.tracking_history && orderData.tracking_history.length > 0 && (
                  <div className="pt-4 border-t border-gray-100 space-y-2.5">
                    <h5 className="text-[11px] font-black uppercase text-gray-500 tracking-wider">
                      Detailed Dispatch &amp; Activity Log ({orderData.tracking_history.length})
                    </h5>
                    <div className="space-y-2">
                      {[...orderData.tracking_history].reverse().map((trk, i) => (
                        <div key={trk.id || i} className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-navy-950">{trk.status}</span>
                            <span className="text-[10px] font-mono text-gray-400">
                              {new Date(trk.update_time).toLocaleString([], {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </span>
                          </div>
                          {trk.courier_name && (
                            <p className="text-[11px] text-gray-600">
                              Courier: <strong>{trk.courier_name}</strong>
                              {trk.tracking_id ? ` • AWB: ${trk.tracking_id}` : ''}
                            </p>
                          )}
                          {trk.notes && <p className="text-[11px] text-gray-600">{trk.notes}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Standalone Delhivery AWB Tracking View */}
          {!orderData && delhiveryTrack && (
            <div className="pt-6 border-t border-gray-100 space-y-4 animate-fadeIn">
              <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase text-red-600 tracking-wider block">
                    Delhivery One Live Shipment
                  </span>
                  <h3 className="text-base font-black text-navy-950">
                    AWB: {delhiveryTrack.waybill}
                  </h3>
                  {delhiveryTrack.referenceNo && (
                    <p className="text-xs text-gray-600">
                      Order Reference: <strong className="font-mono">{delhiveryTrack.referenceNo}</strong>
                    </p>
                  )}
                </div>
                <span className="inline-block text-xs font-black uppercase px-3 py-1 rounded-full bg-white border border-red-200 text-navy-950 self-start sm:self-auto">
                  {delhiveryTrack.currentStatus}
                </span>
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-gray-700">
                {delhiveryTrack.origin && (
                  <span>Origin: <strong>{delhiveryTrack.origin}</strong></span>
                )}
                {delhiveryTrack.destination && (
                  <span>Destination: <strong>{delhiveryTrack.destination}</strong></span>
                )}
                {delhiveryTrack.expectedDeliveryDate && (
                  <span className="text-emerald-700 font-bold">
                    Expected Delivery: {delhiveryTrack.expectedDeliveryDate}
                  </span>
                )}
              </div>

              {delhiveryTrack.scans.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase text-navy-950 tracking-wider">
                    Delhivery Scan History ({delhiveryTrack.scans.length})
                  </h4>
                  {delhiveryTrack.scans.map((sc, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs flex items-start justify-between gap-3"
                    >
                      <div>
                        <strong className="text-navy-950">{sc.status}</strong>
                        {sc.location && <span className="text-gray-500"> • {sc.location}</span>}
                        {sc.instructions && (
                          <p className="text-[11px] text-gray-500 mt-0.5">{sc.instructions}</p>
                        )}
                      </div>
                      {sc.scanDateTime && (
                        <span className="text-[10px] font-mono text-gray-400 shrink-0">
                          {new Date(sc.scanDateTime).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
