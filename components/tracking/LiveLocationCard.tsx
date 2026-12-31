'use client';

import React from 'react';
import { MapPin, Truck, ExternalLink, Clock, Navigation, RefreshCw } from 'lucide-react';
import { Order, ShipmentTrackingHistoryItem } from '@/services/api';

export interface LiveScanCheckpoint {
  date: string;
  status: string;
  activity: string;
  location: string;
}

interface LiveLocationCardProps {
  order: Order;
  liveScans?: LiveScanCheckpoint[];
  currentLocation?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export default function LiveLocationCard({
  order,
  liveScans,
  currentLocation,
  refreshing = false,
  onRefresh,
}: LiveLocationCardProps) {
  const fromHistory: LiveScanCheckpoint[] = [...(order.shipment_history || [])]
    .sort((a: ShipmentTrackingHistoryItem, b: ShipmentTrackingHistoryItem) =>
      new Date(b.event_time || b.created_at || 0).getTime() -
      new Date(a.event_time || a.created_at || 0).getTime()
    )
    .map((h) => ({
      date: h.event_time || h.created_at || '',
      status: h.raw_status || h.status || '',
      activity: h.instructions || h.raw_status || h.status || '',
      location: h.status_location || '',
    }));

  const checkpoints: LiveScanCheckpoint[] =
    liveScans && liveScans.length > 0 ? liveScans : fromHistory;

  const latestCheckpoint = checkpoints[0];
  const activeLocation =
    (currentLocation || '').trim() ||
    latestCheckpoint?.location?.trim() ||
    (order.awb_number ? 'Awaiting first courier hub scan' : 'Bawana Industrial Area, North West Delhi - 110039');

  const awb = order.awb_number || order.tracking_id || '';
  const courierLabel = order.courier_name || order.delivery_provider || 'Shiprocket Courier Network';

  return (
    <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-emerald-50/40 p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-blue-100 pb-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Navigation className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 block">
              Live Shipment Location
            </span>
            <h4 className="text-sm font-black text-navy-950 leading-snug">
              {activeLocation}
            </h4>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {courierLabel}
              {awb ? ` • AWB: ${awb}` : ''}
              {order.estimated_delivery_date ? ` • Est. Delivery: ${order.estimated_delivery_date}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-blue-200 hover:border-blue-400 text-[11px] font-bold text-blue-900 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
              <span>{refreshing ? 'Syncing Hub...' : 'Refresh Location'}</span>
            </button>
          )}
          {order.tracking_url && (
            <a
              href={order.tracking_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-[11px] font-bold transition"
            >
              <span>Courier Tracker</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* Live Scan Checkpoint List */}
      {checkpoints.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-500">
            <span className="inline-flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-blue-600" />
              Route &amp; Hub Scans ({checkpoints.length})
            </span>
            <span>Real-time via Shiprocket</span>
          </div>

          <div className="relative pl-5 space-y-3 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-blue-200 max-h-64 overflow-y-auto pr-1">
            {checkpoints.map((cp, idx) => {
              const isLatest = idx === 0;
              return (
                <div key={`${cp.date}-${cp.status}-${idx}`} className="relative">
                  <span
                    className={`absolute -left-5 top-1.5 w-3.5 h-3.5 rounded-full border-2 ${
                      isLatest
                        ? 'bg-emerald-500 border-emerald-200 ring-2 ring-emerald-500/20'
                        : 'bg-white border-blue-400'
                    }`}
                  />
                  <div
                    className={`rounded-xl p-2.5 border text-xs ${
                      isLatest
                        ? 'bg-white border-emerald-200 shadow-sm'
                        : 'bg-white/70 border-gray-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-navy-950">
                        {cp.status || 'Status Update'}
                        {isLatest && (
                          <span className="ml-2 text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full">
                            Latest
                          </span>
                        )}
                      </span>
                      {cp.date && (
                        <span className="text-[10px] font-mono text-gray-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(cp.date).toLocaleString([], {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    {cp.location && (
                      <p className="text-[11px] font-semibold text-blue-700 mt-0.5 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{cp.location}</span>
                      </p>
                    )}
                    {cp.activity && cp.activity !== cp.status && (
                      <p className="text-[11px] text-gray-600 mt-0.5">{cp.activity}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-gray-600 flex items-center gap-2 bg-white/80 rounded-xl border border-gray-100 p-3">
          <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Live hub checkpoints will appear here automatically as soon as the courier picks up and scans your parcel.
          </span>
        </div>
      )}
    </div>
  );
}
