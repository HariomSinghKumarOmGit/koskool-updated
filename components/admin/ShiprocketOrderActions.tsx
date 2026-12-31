'use client';

import React, { useState } from 'react';
import { Truck, RefreshCw, FileText, Tag, Check, AlertCircle, ExternalLink } from 'lucide-react';
import { Order } from '@/services/api';

interface Props {
  order: Order;
  onUpdated?: (partial: Partial<Order>) => void;
}

export default function ShiprocketOrderActions({ order, onUpdated }: Props) {
  const [busy, setBusy] = useState<'ship' | 'track' | 'label' | 'invoice' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null);

  const hasAwb = Boolean(order.awb_number || (order.delivery_provider?.toLowerCase().includes('shiprocket') && order.tracking_id));

  const runAutoShip = async () => {
    setBusy('ship');
    setMsg(null);
    try {
      const res = await fetch('/api/shiprocket/auto-ship', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          forceRetry: !hasAwb,
          orderId: order.id,
          orderNumber: order.order_number,
          orderDate: order.created_at,
          customerName: order.customer_name,
          customerEmail: order.customer_email,
          customerPhone: order.customer_phone,
          deliveryAddress: order.delivery_address,
          address2: order.shipping_address?.landmark || '',
          city: order.city,
          state: order.state,
          pincode: order.pincode,
          paymentMethod: order.payment_method,
          items: order.items,
          subtotal: order.subtotal,
          discountAmount: order.discount_amount,
          shippingCost: order.shipping_cost,
          totalAmount: order.total_amount,
          promoCode: order.promo_code,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json?.data) {
        const d = json.data;
        const warnText = Array.isArray(d.warnings) && d.warnings.length > 0 ? ` (${d.warnings[0]})` : '';
        setMsg({
          ok: true,
          text: d.awbCode
            ? `Shiprocket AWB: ${d.awbCode} • ${d.courierName || 'Courier'}${d.pickupScheduledDate ? ` • Pickup: ${d.pickupScheduledDate}` : ''}${warnText}`
            : `Order created (Shipment ID: ${d.shipmentId || '—'})${warnText}`,
          url: d.trackingUrl,
        });
        onUpdated?.({
          delivery_provider: 'Shiprocket',
          courier_name: d.courierName || order.courier_name,
          shipment_id: d.shipmentId ? String(d.shipmentId) : order.shipment_id,
          awb_number: d.awbCode || order.awb_number,
          tracking_id: d.awbCode || order.tracking_id,
          tracking_url: d.trackingUrl || order.tracking_url,
          estimated_delivery_date: d.estimatedDeliveryDate || order.estimated_delivery_date,
          shipment_status: d.shipmentStatus || order.shipment_status,
          status: d.mappedOrderStatus || order.status,
        });
      } else {
        setMsg({ ok: false, text: json?.error || 'Shiprocket fulfillment failed.' });
      }
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Request failed.' });
    } finally {
      setBusy(null);
    }
  };

  const runLiveTrack = async () => {
    setBusy('track');
    setMsg(null);
    try {
      const qs = new URLSearchParams({ sync: 'true' });
      if (order.awb_number) qs.set('awb', order.awb_number);
      else if (order.shipment_id) qs.set('shipmentId', order.shipment_id);
      else qs.set('orderNumber', order.order_number);

      const res = await fetch(`/api/shiprocket/track?${qs.toString()}`);
      const json = await res.json();
      if (res.ok && json?.success && json?.data) {
        const t = json.data;
        setMsg({
          ok: true,
          text: `Live status: ${t.currentStatus} (${t.courierName})${t.etd ? ` • ETD: ${t.etd}` : ''}`,
          url: t.trackingUrl,
        });
        onUpdated?.({
          status: t.mappedOrderStatus || order.status,
          shipment_status: t.currentStatus || order.shipment_status,
          courier_name: t.courierName || order.courier_name,
          tracking_url: t.trackingUrl || order.tracking_url,
          estimated_delivery_date: t.etd || order.estimated_delivery_date,
        });
      } else {
        setMsg({ ok: false, text: json?.error || json?.message || 'No live tracking available yet.' });
      }
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Tracking sync failed.' });
    } finally {
      setBusy(null);
    }
  };

  const generateLabel = async () => {
    if (!order.shipment_id) {
      setMsg({ ok: false, text: 'No Shiprocket shipment ID on this order yet.' });
      return;
    }
    setBusy('label');
    setMsg(null);
    try {
      const res = await fetch('/api/shiprocket/label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'label', shipmentId: order.shipment_id }),
      });
      const json = await res.json();
      const url = json?.data?.labelUrl;
      if (res.ok && url) {
        setMsg({ ok: true, text: 'Shipping label ready!', url });
      } else {
        setMsg({ ok: false, text: json?.error || 'Could not generate label yet.' });
      }
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Label error.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-200/80 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-purple-600" />
          <span className="text-[11px] font-black uppercase tracking-wider text-purple-950">
            Shiprocket Automation
          </span>
          {order.shipment_id && (
            <span className="text-[10px] font-mono bg-white border border-purple-200 text-purple-800 px-2 py-0.5 rounded-full font-bold">
              SID: {order.shipment_id}
            </span>
          )}
          {hasAwb && (
            <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
              AWB: {order.awb_number || order.tracking_id}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!hasAwb && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={runAutoShip}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold transition disabled:opacity-50"
            >
              <Truck className="w-3 h-3" />
              <span>{busy === 'ship' ? 'Shipping...' : 'Auto-Ship via Shiprocket'}</span>
            </button>
          )}
          {(hasAwb || order.shipment_id) && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={runLiveTrack}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-purple-200 hover:border-purple-400 text-purple-900 text-[11px] font-bold transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${busy === 'track' ? 'animate-spin' : ''}`} />
              <span>Sync Tracking</span>
            </button>
          )}
          {order.shipment_id && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={generateLabel}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-purple-200 hover:border-purple-400 text-purple-900 text-[11px] font-bold transition disabled:opacity-50"
            >
              <Tag className="w-3 h-3" />
              <span>Label</span>
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div
          className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
            msg.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-1.5">
            {msg.ok ? <Check className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
            <span>{msg.text}</span>
          </div>
          {msg.url && (
            <a
              href={msg.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold underline shrink-0"
            >
              <span>Open</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
