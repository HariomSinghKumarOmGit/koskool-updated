'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  Truck,
  Search,
  Filter,
  Eye,
  CheckCircle2,
  Clock,
  PackageCheck,
  AlertCircle,
  XCircle,
  X,
  Phone,
  Mail,
  MapPin,
  Calendar,
  ExternalLink,
  Plus,
  Send,
  Navigation,
  Check,
  RefreshCw,
  Printer,
  Package,
  Ban,
} from 'lucide-react';
import {
  getOrders,
  addOrderTrackingUpdate,
  Order,
  OrderStatus,
  OrderTrackingUpdate,
} from '@/services/api';
import type { DelhiveryTrackingResult } from '@/lib/delhiveryTypes';

const STATUS_OPTIONS: OrderStatus[] = [
  'Order Placed',
  'Pending',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Picked Up',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Failed Delivery',
  'RTO Initiated',
  'Returned',
  'Cancelled',
];

const QUICK_STAGE_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

const DEFAULT_STATUS_NOTES: Record<string, string> = {
  'Order Placed': 'Order placed and received at Bawana facility.',
  Pending: 'Order received and queued for uniform quality inspection at Bawana facility.',
  Confirmed: 'Order confirmed at Bawana factory. Scheduled for uniform picking and quality check.',
  Processing: 'Quality inspection & packing in progress at Bawana industrial unit.',
  'Ready to Ship': 'Consignment packed, labelled, and manifested for courier pickup.',
  Shipped: 'Consignment dispatched from Bawana facility and handed over to courier partner.',
  'Picked Up': 'Shipment picked up by courier partner.',
  'In Transit': 'Shipment is in transit to destination hub.',
  'Out for Delivery': 'Shipment is out for delivery to customer doorstep.',
  Delivered: 'Order delivered to customer doorstep.',
  'Failed Delivery': 'Delivery attempt unsuccessful. Reattempt scheduled.',
  'RTO Initiated': 'Return to Origin (RTO) initiated by courier partner.',
  Returned: 'Shipment returned to origin facility.',
  Cancelled: 'Order cancelled by administrator.',
};

const NOTE_TEMPLATES: Record<string, string[]> = {
  Confirmed: [
    'Order confirmed at Bawana factory.',
    'Payment & school uniform sizing verified. Queued for packing.',
  ],
  Processing: [
    'Quality inspection & packing in progress at Bawana unit.',
    'Uniforms stitched, ironed, and packed for dispatch.',
  ],
  Shipped: [
    'Handed over to courier priority bag from Bawana facility.',
    'Dispatched via express courier. In transit to destination.',
  ],
  Delivered: [
    'Delivered to customer doorstep.',
    'Package received and signed by recipient.',
  ],
  Cancelled: [
    'Cancelled as requested by customer.',
    'Cancelled due to stock/address verification issue.',
  ],
};

function getNextStatus(status: OrderStatus): OrderStatus | null {
  switch (status) {
    case 'Pending':
    case 'Order Placed':
      return 'Confirmed';
    case 'Confirmed':
    case 'Order Confirmed':
      return 'Processing';
    case 'Processing':
    case 'Packed':
      return 'Ready to Ship';
    case 'Ready to Ship':
      return 'Shipped';
    case 'Shipped':
    case 'Picked Up':
    case 'In Transit':
      return 'Out for Delivery';
    case 'Out for Delivery':
      return 'Delivered';
    default:
      return null;
  }
}

const COURIER_SUGGESTIONS = [
  'Delhivery One',
  'Delhivery Express',
  'Blue Dart Priority',
  'DTDC Express',
  'India Speed Post',
  'Ecom Express',
  'Bawana Factory Fleet',
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Selected Order Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalTab, setModalTab] = useState<'tracking' | 'details'>('tracking');
  const [quickUpdatingId, setQuickUpdatingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; isWarning?: boolean } | null>(null);

  // New Tracking Update Form State
  const [updateStatus, setUpdateStatus] = useState<OrderStatus>('Processing');
  const [courierName, setCourierName] = useState('');
  const [trackingId, setTrackingId] = useState('');
  const [trackingNotes, setTrackingNotes] = useState('');
  const [updateDateTime, setUpdateDateTime] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [updateSuccessMsg, setUpdateSuccessMsg] = useState('');
  const [updateWarningMsg, setUpdateWarningMsg] = useState('');

  // Delhivery One Controls State
  const [delhiveryWeightGrams, setDelhiveryWeightGrams] = useState<number>(600);
  const [delhiveryMode, setDelhiveryMode] = useState<'E' | 'S'>('E');
  const [delhiveryBusy, setDelhiveryBusy] = useState<string | null>(null);
  const [delhiveryFeedback, setDelhiveryFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [delhiveryLiveTrack, setDelhiveryLiveTrack] = useState<DelhiveryTrackingResult | null>(null);
  const [showDelhiveryEdit, setShowDelhiveryEdit] = useState(false);
  const [editGm, setEditGm] = useState<number>(600);
  const [editHeight, setEditHeight] = useState<number>(12);
  const [editPt, setEditPt] = useState<'COD' | 'Pre-paid'>('Pre-paid');
  const [editCod, setEditCod] = useState<number>(0);

  const fetchOrdersList = async () => {
    setLoading(true);
    try {
      const data = await getOrders({ status: statusFilter, search });
      setOrders(data);
    } catch (err) {
      console.error('Error fetching admin orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrdersList();
  }, [statusFilter]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchOrdersList();
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const getLocalDateTimeValue = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  // Set current datetime when opening order modal
  const openOrderModal = (ord: Order, defaultTab: 'tracking' | 'details' = 'tracking') => {
    const next = getNextStatus(ord.status) || ord.status;
    const totalQty = ord.items?.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0) || 1;
    setSelectedOrder(ord);
    setModalTab(defaultTab);
    setUpdateStatus(next);
    setCourierName(ord.courier_name || '');
    setTrackingId(ord.tracking_id || '');
    setTrackingNotes(DEFAULT_STATUS_NOTES[next] || '');
    setUpdateSuccessMsg('');
    setUpdateWarningMsg('');
    setUpdateDateTime(getLocalDateTimeValue());
    setDelhiveryWeightGrams(Math.max(500, totalQty * 600));
    setDelhiveryFeedback(null);
    setDelhiveryLiveTrack(null);
    setShowDelhiveryEdit(false);
    setEditGm(Math.max(500, totalQty * 600));
    setEditHeight(12);
    setEditPt(ord.payment_method === 'cod' ? 'COD' : 'Pre-paid');
    setEditCod(ord.payment_method === 'cod' ? ord.total_amount : 0);
  };

  // Quick 1-click status update (from table row or modal quick bar)
  const handleQuickStatusUpdate = async (ord: Order, targetStatus: OrderStatus) => {
    setQuickUpdatingId(ord.id);
    setToastMsg(null);
    setUpdateSuccessMsg('');
    setUpdateWarningMsg('');

    try {
      const nowIso = new Date().toISOString();
      const note = DEFAULT_STATUS_NOTES[targetStatus] || `Order status marked as ${targetStatus}`;
      const res = await addOrderTrackingUpdate(ord.id, {
        status: targetStatus,
        courier_name: ord.courier_name || undefined,
        tracking_id: ord.tracking_id || undefined,
        notes: note,
        update_time: nowIso,
      });

      if (res.success && res.trackingRecord) {
        const updatedHistory = [...(ord.tracking_history || []), res.trackingRecord];
        const updatedOrder: Order = {
          ...ord,
          status: targetStatus,
          tracking_notes: note,
          updated_at: nowIso,
          tracking_history: updatedHistory,
        };

        setOrders((prev) => prev.map((o) => (o.id === ord.id ? updatedOrder : o)));
        if (selectedOrder?.id === ord.id) {
          setSelectedOrder(updatedOrder);
          const nextAfter = getNextStatus(targetStatus) || targetStatus;
          setUpdateStatus(nextAfter);
          setTrackingNotes(DEFAULT_STATUS_NOTES[nextAfter] || '');
          setUpdateSuccessMsg(`Order ${ord.order_number} updated to ${targetStatus}!`);
          if (res.syncedToDb === false && res.error) {
            setUpdateWarningMsg(`Saved locally, but Supabase returned: ${res.error}`);
          }
        }

        setToastMsg({
          text: `${ord.order_number} → ${targetStatus}${res.syncedToDb === false ? ' (local only)' : ''}`,
          isWarning: res.syncedToDb === false,
        });
        setTimeout(() => setToastMsg(null), 4000);
      }
    } catch (err) {
      console.error('Quick status update failed:', err);
    } finally {
      setQuickUpdatingId(null);
    }
  };

  // Submit a new manual shipment tracking record
  const handleAddTrackingUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setSavingUpdate(true);
    setUpdateSuccessMsg('');
    setUpdateWarningMsg('');

    try {
      const updateTimeIso = updateDateTime ? new Date(updateDateTime).toISOString() : new Date().toISOString();

      const res = await addOrderTrackingUpdate(selectedOrder.id, {
        status: updateStatus,
        courier_name: courierName.trim() || undefined,
        tracking_id: trackingId.trim() || undefined,
        notes: trackingNotes.trim() || DEFAULT_STATUS_NOTES[updateStatus] || `Order status marked as ${updateStatus}`,
        update_time: updateTimeIso,
      });

      if (res.success && res.trackingRecord) {
        const updatedHistory = [...(selectedOrder.tracking_history || []), res.trackingRecord];
        const updatedOrder: Order = {
          ...selectedOrder,
          status: updateStatus,
          courier_name: courierName.trim() || selectedOrder.courier_name,
          tracking_id: trackingId.trim() || selectedOrder.tracking_id,
          tracking_notes: trackingNotes.trim() || selectedOrder.tracking_notes,
          updated_at: updateTimeIso,
          tracking_history: updatedHistory,
        };

        setSelectedOrder(updatedOrder);
        setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? updatedOrder : o)));
        setUpdateSuccessMsg(`Tracking update saved! Order is now ${updateStatus}.`);
        if (res.syncedToDb === false && res.error) {
          setUpdateWarningMsg(`Saved locally, but Supabase sync reported: ${res.error}`);
        }
        const nextAfter = getNextStatus(updateStatus) || updateStatus;
        setUpdateStatus(nextAfter);
        setTrackingNotes(DEFAULT_STATUS_NOTES[nextAfter] || '');

        // Refresh list
        fetchOrdersList();
      }
    } catch (err) {
      console.error('Failed to add tracking update:', err);
    } finally {
      setSavingUpdate(false);
    }
  };

  // Delhivery One: Create Shipment & Generate AWB
  const handleShipWithDelhivery = async (ord: Order) => {
    const existingAwb = ord.awb_number || ord.tracking_id;
    if (existingAwb && ord.status !== 'Cancelled' && ord.shipment_status !== 'Cancelled') {
      setDelhiveryFeedback({
        text: `Shipment already created for ${ord.order_number} (AWB: ${existingAwb}).`,
        isError: true,
      });
      return;
    }
    setDelhiveryBusy('manifest');
    setDelhiveryFeedback(null);
    try {
      const totalQty = ord.items?.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0) || 1;
      const itemsSummary =
        ord.items?.map((i) => `${i.name} (${i.selectedSize}) x${i.quantity}`).join(', ') ||
        'KOSKOOL School Footwear';

      const resp = await fetch('/api/delhivery/shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: ord.id,
          orderNumber: ord.order_number,
          customerName: ord.customer_name,
          customerPhone: ord.customer_phone,
          deliveryAddress: ord.delivery_address,
          city: ord.city,
          state: ord.state,
          pincode: ord.pincode,
          paymentMethod: ord.payment_method === 'cod' ? 'COD' : 'Pre-paid',
          totalAmount: ord.total_amount,
          itemsSummary,
          quantity: totalQty,
          weightGrams: delhiveryWeightGrams,
          shippingMode: delhiveryMode,
        }),
      });

      const json = await resp.json();
      if (!resp.ok || !json?.success || !json?.data?.waybill) {
        throw new Error(json?.error || 'Delhivery did not return an AWB number.');
      }

      const awb = String(json.data.waybill);
      const trackingUrl =
        json.data.trackingUrl || `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;
      const shipmentId = String(json.data.uploadWbn || awb);
      const nowIso = new Date().toISOString();
      const note = `Manifested with Delhivery One (${delhiveryMode === 'S' ? 'Surface' : 'Express'}). AWB: ${awb}`;

      const res = await addOrderTrackingUpdate(ord.id, {
        status: 'Ready to Ship',
        courier_name: 'Delhivery One',
        tracking_id: awb,
        delivery_provider: 'Delhivery One',
        shipment_id: shipmentId,
        awb_number: awb,
        shipment_status: 'Manifested',
        raw_status: 'Manifested',
        tracking_url: trackingUrl,
        notes: note,
        update_time: nowIso,
      });

      if (res.success && res.trackingRecord) {
        const updatedOrder: Order = {
          ...ord,
          status: 'Ready to Ship',
          courier_name: 'Delhivery One',
          tracking_id: awb,
          delivery_provider: 'Delhivery One',
          shipment_id: shipmentId,
          awb_number: awb,
          shipment_status: 'Manifested',
          tracking_url: trackingUrl,
          tracking_notes: note,
          updated_at: nowIso,
          tracking_history: [...(ord.tracking_history || []), res.trackingRecord],
        };
        setSelectedOrder(updatedOrder);
        setOrders((prev) => prev.map((o) => (o.id === ord.id ? updatedOrder : o)));
        setCourierName('Delhivery One');
        setTrackingId(awb);
      }

      setDelhiveryFeedback({
        text: `Shipment manifested on Delhivery One! Waybill / AWB: ${awb}`,
      });
      setToastMsg({ text: `${ord.order_number} manifested • AWB ${awb}` });
      setTimeout(() => setToastMsg(null), 5000);
    } catch (err: any) {
      setDelhiveryFeedback({
        text: err?.message || 'Delhivery shipment creation failed.',
        isError: true,
      });
    } finally {
      setDelhiveryBusy(null);
    }
  };

  // Delhivery One: Sync Live Tracking Status & Scans
  const handleSyncDelhiveryTracking = async (ord: Order) => {
    const waybill = (ord.awb_number || ord.tracking_id)?.trim();
    if (!waybill && !ord.order_number) return;
    setDelhiveryBusy('track');
    setDelhiveryFeedback(null);
    try {
      const qs = waybill
        ? `waybill=${encodeURIComponent(waybill)}`
        : `orderNumber=${encodeURIComponent(ord.order_number)}`;
      const resp = await fetch(`/api/delhivery/track?${qs}`);
      const json = await resp.json();
      if (!resp.ok || !json?.success || !json?.data) {
        throw new Error(json?.error || 'Could not retrieve Delhivery tracking.');
      }
      const trk: DelhiveryTrackingResult = json.data;
      setDelhiveryLiveTrack(trk);

      const resolvedAwb = trk.waybill || waybill || '';
      const eventIso = trk.statusDateTime
        ? new Date(trk.statusDateTime).toISOString()
        : new Date().toISOString();
      const note = `Delhivery Scan: ${trk.currentStatus}${trk.statusLocation ? ` @ ${trk.statusLocation}` : ''}${trk.instructions ? ` — ${trk.instructions}` : ''}`;
      const isShippedStage = ['Picked Up', 'In Transit', 'Shipped', 'Out for Delivery'].includes(
        trk.mappedOrderStatus
      );
      const isDeliveredStage = trk.mappedOrderStatus === 'Delivered';

      const res = await addOrderTrackingUpdate(ord.id, {
        status: trk.mappedOrderStatus,
        courier_name: ord.courier_name || 'Delhivery One',
        tracking_id: resolvedAwb,
        delivery_provider: ord.delivery_provider || 'Delhivery One',
        awb_number: resolvedAwb,
        shipment_status: trk.currentStatus,
        raw_status: trk.currentStatus,
        status_location: trk.statusLocation,
        tracking_url: resolvedAwb
          ? `https://www.delhivery.com/track/package/${encodeURIComponent(resolvedAwb)}`
          : ord.tracking_url,
        estimated_delivery_date: trk.expectedDeliveryDate || ord.estimated_delivery_date,
        shipped_at: isShippedStage && !ord.shipped_at ? eventIso : ord.shipped_at,
        delivered_at: isDeliveredStage && !ord.delivered_at ? eventIso : ord.delivered_at,
        notes: note,
        update_time: eventIso,
      });

      if (res.success && res.trackingRecord) {
        const updatedOrder: Order = {
          ...ord,
          status: trk.mappedOrderStatus,
          courier_name: ord.courier_name || 'Delhivery One',
          delivery_provider: ord.delivery_provider || 'Delhivery One',
          tracking_id: resolvedAwb || ord.tracking_id,
          awb_number: resolvedAwb || ord.awb_number,
          shipment_status: trk.currentStatus,
          estimated_delivery_date: trk.expectedDeliveryDate || ord.estimated_delivery_date,
          shipped_at: isShippedStage && !ord.shipped_at ? eventIso : ord.shipped_at,
          delivered_at: isDeliveredStage && !ord.delivered_at ? eventIso : ord.delivered_at,
          tracking_notes: note,
          updated_at: new Date().toISOString(),
          tracking_history: [...(ord.tracking_history || []), res.trackingRecord],
        };
        setSelectedOrder(updatedOrder);
        setOrders((prev) => prev.map((o) => (o.id === ord.id ? updatedOrder : o)));
      }

      setDelhiveryFeedback({
        text: `Synced live status: ${trk.currentStatus} (${trk.statusLocation || 'Delhivery Network'})`,
      });
    } catch (err: any) {
      setDelhiveryFeedback({
        text: err?.message || 'Unable to sync Delhivery tracking.',
        isError: true,
      });
    } finally {
      setDelhiveryBusy(null);
    }
  };

  // Delhivery One: Fetch & Print Packing Slip / Shipping Label
  const handlePrintDelhiveryLabel = async (ord: Order) => {
    if (!ord.tracking_id) return;
    setDelhiveryBusy('label');
    setDelhiveryFeedback(null);
    try {
      const resp = await fetch(`/api/delhivery/label?waybill=${encodeURIComponent(ord.tracking_id)}`);
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to fetch packing slip.');
      }

      const pkg = json.data;
      if (pkg?.pdf_download_link) {
        window.open(pkg.pdf_download_link, '_blank', 'noopener,noreferrer');
        setDelhiveryFeedback({ text: 'Opened Delhivery PDF shipping label in a new tab.' });
        return;
      }

      const printWin = window.open('', '_blank', 'width=680,height=820');
      if (printWin) {
        const barcodeImg = pkg?.barcode
          ? `<img src="${pkg.barcode}" alt="Barcode" style="max-width:260px;height:60px;object-fit:contain;" />`
          : `<div style="font-family:monospace;font-size:18px;font-weight:900;letter-spacing:2px;border:2px solid #000;padding:8px 12px;display:inline-block;">${ord.tracking_id}</div>`;
        printWin.document.write(`
          <html>
            <head>
              <title>Delhivery Shipping Label - ${ord.order_number}</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
                .box { border: 2px solid #111; padding: 18px; max-width: 440px; margin: 0 auto; }
                .row { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ddd; padding-bottom: 10px; margin-bottom: 10px; }
                .muted { font-size: 11px; color: #555; text-transform: uppercase; font-weight: 700; }
                .big { font-size: 15px; font-weight: 900; }
                @media print { button { display: none; } }
              </style>
            </head>
            <body>
              <div class="box">
                <div class="row">
                  <div>
                    <div class="muted">DELHIVERY ONE</div>
                    <div class="big">${pkg?.sort_code || 'EXPRESS'}</div>
                  </div>
                  <div style="text-align:right">
                    <div class="muted">PAYMENT</div>
                    <div class="big">${ord.payment_method === 'cod' ? `COD: ₹${ord.total_amount}` : 'PRE-PAID'}</div>
                  </div>
                </div>
                <div style="text-align:center; padding: 10px 0; border-bottom:1px solid #ddd; margin-bottom:10px;">
                  ${barcodeImg}
                  <div style="font-family:monospace;font-size:12px;margin-top:4px;">AWB: ${ord.tracking_id}</div>
                </div>
                <div style="margin-bottom:12px;">
                  <div class="muted">DELIVER TO</div>
                  <div class="big">${pkg?.name || ord.customer_name}</div>
                  <div style="font-size:13px;line-height:1.4;">
                    ${pkg?.address || ord.delivery_address}<br/>
                    ${pkg?.destination || `${ord.city}, ${ord.state}`} - <strong>${pkg?.pin || ord.pincode}</strong><br/>
                    Phone: ${ord.customer_phone}
                  </div>
                </div>
                <div style="border-top:1px solid #ddd;padding-top:10px;font-size:12px;">
                  <div class="muted">SHIPPED BY</div>
                  <strong>KOSKOOL Footwear</strong> • Order: ${ord.order_number}<br/>
                  Sector 2, Bawana Industrial Area, Delhi - 110039
                </div>
              </div>
              <div style="text-align:center;margin-top:16px;">
                <button onclick="window.print()" style="padding:10px 20px;font-weight:bold;cursor:pointer;">Print Shipping Label</button>
              </div>
            </body>
          </html>
        `);
        printWin.document.close();
      }
    } catch (err: any) {
      setDelhiveryFeedback({
        text: err?.message || 'Unable to generate Delhivery label.',
        isError: true,
      });
    } finally {
      setDelhiveryBusy(null);
    }
  };

  // Delhivery One: Schedule First-Mile Pickup
  const handleScheduleDelhiveryPickup = async () => {
    setDelhiveryBusy('pickup');
    setDelhiveryFeedback(null);
    try {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const resp = await fetch('/api/delhivery/pickup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pickupDate: tomorrow,
          pickupTime: '14:00:00',
          expectedPackageCount: 1,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || 'Pickup request failed.');
      }
      setDelhiveryFeedback({
        text: `Pickup scheduled for ${tomorrow} (2:00 PM)${json?.data?.pickupId ? ` • Pickup ID: ${json.data.pickupId}` : ''}`,
      });
    } catch (err: any) {
      setDelhiveryFeedback({
        text: err?.message || 'Unable to schedule Delhivery pickup.',
        isError: true,
      });
    } finally {
      setDelhiveryBusy(null);
    }
  };

  // Delhivery One: Edit Manifested Shipment Details
  const handleEditDelhiveryShipment = async (ord: Order) => {
    if (!ord.tracking_id) return;
    setDelhiveryBusy('edit');
    setDelhiveryFeedback(null);
    try {
      const resp = await fetch('/api/delhivery/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          waybill: ord.tracking_id,
          pt: editPt,
          cod: editPt === 'COD' ? editCod : 0,
          gm: editGm,
          shipment_height: editHeight,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || 'Shipment update failed.');
      }
      setShowDelhiveryEdit(false);
      setDelhiveryFeedback({
        text: `Updated AWB ${ord.tracking_id} on Delhivery (${editGm}g, ${editPt}).`,
      });
    } catch (err: any) {
      setDelhiveryFeedback({
        text: err?.message || 'Unable to edit Delhivery shipment.',
        isError: true,
      });
    } finally {
      setDelhiveryBusy(null);
    }
  };

  // Delhivery One: Cancel Shipment
  const handleCancelDelhiveryShipment = async (ord: Order) => {
    if (!ord.tracking_id) return;
    if (!confirm(`Cancel Delhivery shipment AWB ${ord.tracking_id}?`)) return;
    setDelhiveryBusy('cancel');
    setDelhiveryFeedback(null);
    try {
      const resp = await fetch('/api/delhivery/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ waybill: ord.tracking_id }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || 'Cancellation failed.');
      }
      const res = await addOrderTrackingUpdate(ord.id, {
        status: 'Cancelled',
        courier_name: ord.courier_name || 'Delhivery One',
        tracking_id: ord.tracking_id,
        delivery_provider: ord.delivery_provider || 'Delhivery One',
        awb_number: ord.awb_number || ord.tracking_id,
        shipment_status: 'Cancelled',
        raw_status: 'Cancelled',
        notes: `Delhivery shipment AWB ${ord.tracking_id} cancelled by administrator.`,
      });
      if (res.success && res.trackingRecord) {
        const updated: Order = {
          ...ord,
          status: 'Cancelled',
          shipment_status: 'Cancelled',
          tracking_notes: `Delhivery shipment AWB ${ord.tracking_id} cancelled by administrator.`,
          tracking_history: [...(ord.tracking_history || []), res.trackingRecord],
        };
        setSelectedOrder(updated);
        setOrders((prev) => prev.map((o) => (o.id === ord.id ? updated : o)));
      }
      setDelhiveryFeedback({
        text: `Delhivery shipment AWB ${ord.tracking_id} cancelled.`,
      });
    } catch (err: any) {
      setDelhiveryFeedback({
        text: err?.message || 'Unable to cancel Delhivery shipment.',
        isError: true,
      });
    } finally {
      setDelhiveryBusy(null);
    }
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300';
      case 'Shipped':
      case 'Picked Up':
      case 'In Transit':
      case 'Out for Delivery':
        return 'bg-blue-50 text-blue-800 border-blue-300';
      case 'Ready to Ship':
      case 'Processing':
      case 'Packed':
        return 'bg-purple-50 text-purple-800 border-purple-300';
      case 'Failed Delivery':
      case 'RTO Initiated':
      case 'Returned':
      case 'Cancelled':
        return 'bg-red-50 text-red-800 border-red-300';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-navy-950">Customer Orders &amp; Manual Shipment Tracking</h1>
          <p className="text-xs text-gray-500">
            View customer details, immutable delivery addresses, and manually record timestamped dispatch updates.
          </p>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-500 bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-sm">
            Total Orders: {orders.length}
          </span>
          <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
            Pending / Placed: {orders.filter((o) => o.status === 'Order Placed' || o.status === 'Pending').length}
          </span>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 animate-fadeIn ${
            toastMsg.isWarning
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-emerald-600 border-emerald-500 text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID, Customer, or Phone..."
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-bold text-gray-500">Filter Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-navy-950 focus:outline-none"
          >
            <option value="all">All Orders</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Orders Listing Table */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/80 text-gray-700 uppercase font-black text-[10px] tracking-wider border-b border-gray-200">
              <tr>
                <th className="py-3.5 px-4">Order ID &amp; Date</th>
                <th className="py-3.5 px-4">Customer Details</th>
                <th className="py-3.5 px-4">Phone Number</th>
                <th className="py-3.5 px-4">Delivery City &amp; PIN</th>
                <th className="py-3.5 px-4">Amount &amp; Method</th>
                <th className="py-3.5 px-4">Current Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-8 h-8 border-3 border-navy-950 border-t-brand-600 rounded-full animate-spin" />
                      <span>Loading customer orders...</span>
                    </div>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No orders found. Customer orders placed in checkout will appear here in real time.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-black text-navy-950 block text-xs">
                        {ord.order_number}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {new Date(ord.created_at).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-bold text-navy-950 block">{ord.customer_name}</span>
                      <span className="text-[11px] text-gray-400 block">{ord.customer_email}</span>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-700">
                      {ord.customer_phone}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-medium text-navy-950 block">{ord.city}, {ord.state}</span>
                      <span className="text-[11px] font-mono text-gray-400">{ord.pincode}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-black text-navy-950 block text-sm">₹{ord.total_amount}</span>
                      <span className="text-[10px] uppercase font-bold text-gray-500">
                        {ord.payment_method === 'cod'
                          ? 'Cash on Delivery'
                          : ord.payment_method === 'razorpay'
                          ? `Razorpay (${ord.payment_status || 'Paid'})`
                          : ord.payment_method}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${getStatusBadge(
                          ord.status
                        )}`}
                      >
                        {ord.status}
                      </span>
                      {(ord.delivery_provider || ord.courier_name || ord.awb_number || ord.tracking_id) && (
                        <span className="block text-[10px] text-gray-500 font-mono mt-1">
                          {ord.delivery_provider || ord.courier_name || 'Courier'}
                          {(ord.awb_number || ord.tracking_id) ? ` • ${ord.awb_number || ord.tracking_id}` : ''}
                        </span>
                      )}
                      {ord.shipment_status && (
                        <span className="block text-[10px] font-bold text-brand-700 mt-0.5">
                          Courier: {ord.shipment_status}
                          {ord.estimated_delivery_date ? ` • EDD: ${ord.estimated_delivery_date}` : ''}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                        {(() => {
                          const nextSt = getNextStatus(ord.status);
                          if (!nextSt) return null;
                          const isBusy = quickUpdatingId === ord.id;
                          return (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickStatusUpdate(ord, nextSt)}
                              title={`Quick advance to ${nextSt}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition shadow-sm disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              <span>{isBusy ? 'Saving...' : nextSt}</span>
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => openOrderModal(ord, 'tracking')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-[11px] font-bold transition shadow-sm"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Update</span>
                        </button>
                        <a
                          href={`/track-order?orderId=${encodeURIComponent(ord.order_number)}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Preview Customer Tracking Page"
                          className="inline-flex items-center justify-center p-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Order Details & Manual Tracking Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 border border-gray-200 shadow-2xl space-y-6 my-8 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 gap-3">
              <div>
                <span className="text-[10px] font-black text-brand-600 uppercase tracking-widest">
                  ORDER SPECIFICATION &amp; SHIPMENT CONTROLS
                </span>
                <h2 className="text-xl font-black text-navy-950 flex items-center gap-2 flex-wrap">
                  <span>Order: {selectedOrder.order_number}</span>
                  <span
                    className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                      selectedOrder.status
                    )}`}
                  >
                    {selectedOrder.status}
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/track-order?orderId=${encodeURIComponent(selectedOrder.order_number)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-navy-950 text-[11px] font-bold transition"
                >
                  <span>Customer View</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
              <button
                type="button"
                onClick={() => setModalTab('tracking')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  modalTab === 'tracking'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Tracking &amp; Dispatch ({selectedOrder.tracking_history?.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('details')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  modalTab === 'details'
                    ? 'bg-navy-950 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <PackageCheck className="w-3.5 h-3.5" />
                <span>Customer, Address &amp; Items ({selectedOrder.items.length})</span>
              </button>
            </div>

            {modalTab === 'details' && (
              <div className="space-y-5">
            {/* Customer & Address Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-1.5">
                <span className="font-bold text-gray-500 uppercase text-[10px] block border-b border-gray-200 pb-1">
                  Customer Contact Information
                </span>
                <p className="font-bold text-navy-950 text-sm">{selectedOrder.customer_name}</p>
                <p className="text-gray-600 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-gray-400" />
                  <span>{selectedOrder.customer_email}</span>
                </p>
                <p className="text-gray-600 flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                  <span>{selectedOrder.customer_phone}</span>
                </p>
                {selectedOrder.user_id && (
                  <p className="text-[11px] text-gray-400 pt-1">
                    Customer UUID: <code className="text-navy-950 font-bold">{selectedOrder.user_id}</code>
                  </p>
                )}
              </div>

              {/* Immutable Shipping Address */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-1.5">
                <span className="font-bold text-gray-500 uppercase text-[10px] block border-b border-gray-200 pb-1">
                  Complete Shipping Address (Immutable Snapshot)
                </span>
                <p className="font-bold text-navy-950">
                  {selectedOrder.shipping_address?.name || selectedOrder.customer_name}
                </p>
                <p className="text-gray-700 leading-relaxed">
                  {selectedOrder.delivery_address}, {selectedOrder.city}, {selectedOrder.state} -{' '}
                  <span className="font-mono">{selectedOrder.pincode}</span>
                </p>

                {/* Google Maps Location Link if coordinates exist */}
                {selectedOrder.latitude && selectedOrder.longitude ? (
                  <div className="pt-1.5">
                    <a
                      href={`https://www.google.com/maps?q=${selectedOrder.latitude},${selectedOrder.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:text-brand-500 bg-brand-50 px-2.5 py-1 rounded-lg border border-brand-200"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Open Google Maps Pin ({Number(selectedOrder.latitude).toFixed(4)}, {Number(selectedOrder.longitude).toFixed(4)})</span>
                      <ExternalLink className="w-3 h-3 ml-0.5" />
                    </a>
                  </div>
                ) : (
                  <span className="text-[10px] text-gray-400 italic block pt-1">
                    No GPS coordinates captured for this address.
                  </span>
                )}
              </div>
            </div>

            {/* Billing Address Snapshot */}
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-xs space-y-1">
              <span className="font-bold text-gray-500 uppercase text-[10px] block border-b border-gray-200 pb-1">
                Complete Billing Address Snapshot
              </span>
              <p className="text-gray-700 leading-relaxed">
                {selectedOrder.billing_address?.street_area || selectedOrder.delivery_address},{' '}
                {selectedOrder.billing_address?.city || selectedOrder.city},{' '}
                {selectedOrder.billing_address?.state || selectedOrder.state} -{' '}
                {selectedOrder.billing_address?.pincode || selectedOrder.pincode}
              </p>
            </div>

            {/* Ordered Products */}
            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase text-navy-950 tracking-wider">
                Ordered Uniform Goods ({selectedOrder.items.length})
              </h3>

              <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden max-h-52 overflow-y-auto">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between gap-3 bg-white text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gray-50 relative overflow-hidden border border-gray-200 shrink-0">
                        <Image
                          src={item.image || '/images/products/school-shoes-black-dlx.jpg'}
                          alt={item.name}
                          fill
                          className="object-contain p-1"
                        />
                      </div>
                      <div>
                        <span className="font-bold text-navy-950 block">{item.name}</span>
                        <span className="text-[11px] text-gray-500">
                          Size: {item.selectedSize} {item.selectedColour ? `• Colour: ${item.selectedColour}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-gray-600 font-medium">₹{item.price} × {item.quantity}</span>
                      <strong className="block font-black text-navy-950">₹{item.price * item.quantity}</strong>
                    </div>
                  </div>
                ))}
              </div>

              {/* Price Calculation Breakdown */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-xs space-y-1.5">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-bold text-navy-950">₹{selectedOrder.subtotal}</span>
                </div>
                {selectedOrder.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Discount Applied ({selectedOrder.promo_code || 'Promo'})</span>
                    <span>-₹{selectedOrder.discount_amount}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>Shipping Cost</span>
                  <span className="font-bold text-navy-950">
                    {selectedOrder.shipping_cost === 0 ? 'FREE' : `₹${selectedOrder.shipping_cost}`}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black text-navy-950 pt-2 border-t border-gray-200">
                  <span>Final Total Amount</span>
                  <span>₹{selectedOrder.total_amount}</span>
                </div>
                <div className="flex justify-between text-[11px] text-gray-500 pt-1">
                  <span>Payment Method &amp; Status</span>
                  <span className="uppercase font-bold text-navy-950">
                    {selectedOrder.payment_method === 'cod'
                      ? 'Cash on Delivery (COD)'
                      : selectedOrder.payment_method === 'razorpay'
                      ? 'Razorpay Online'
                      : selectedOrder.payment_method}{' '}
                    ({selectedOrder.payment_status || 'Pending'})
                  </span>
                </div>
                {selectedOrder.razorpay_payment_id && (
                  <div className="flex justify-between text-[11px] text-gray-500">
                    <span>Razorpay Payment ID</span>
                    <span className="font-mono font-bold text-emerald-700">{selectedOrder.razorpay_payment_id}</span>
                  </div>
                )}
              </div>
            </div>
              </div>
            )}

            {modalTab === 'tracking' && (
              <div className="space-y-5">
            {/* 1-Click Quick Stage Bar */}
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                  1-Click Quick Status Update
                </span>
                <span className="text-[10px] text-gray-400">
                  Click any stage to immediately update &amp; notify customer view
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_STAGE_STEPS.map((st) => {
                  const isCurrent = selectedOrder.status === st;
                  const isBusy = quickUpdatingId === selectedOrder.id;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={isBusy || isCurrent}
                      onClick={() => handleQuickStatusUpdate(selectedOrder, st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                        isCurrent
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                          : 'bg-white text-navy-950 border-gray-200 hover:border-brand-400 hover:bg-brand-50 disabled:opacity-50'
                      }`}
                    >
                      {isCurrent && <Check className="w-3.5 h-3.5" />}
                      <span>{st}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={quickUpdatingId === selectedOrder.id || selectedOrder.status === 'Cancelled'}
                  onClick={() => handleQuickStatusUpdate(selectedOrder, 'Cancelled')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    selectedOrder.status === 'Cancelled'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white text-red-600 border-red-200 hover:bg-red-50 disabled:opacity-50'
                  }`}
                >
                  Cancel Order
                </button>
              </div>
            </div>

            {/* Delhivery One Automated Courier Dispatch */}
            <div className="p-5 bg-gradient-to-br from-red-50/70 to-orange-50/40 rounded-3xl border border-red-200/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase text-navy-950 tracking-wider">
                      Delhivery One Dispatch (one.delhivery.com)
                    </h3>
                    <p className="text-[11px] text-gray-600">
                      {(selectedOrder.awb_number || selectedOrder.tracking_id)
                        ? `AWB: ${selectedOrder.awb_number || selectedOrder.tracking_id} • ${selectedOrder.delivery_provider || selectedOrder.courier_name || 'Delhivery One'}${selectedOrder.shipment_status ? ` • Status: ${selectedOrder.shipment_status}` : ''}${selectedOrder.estimated_delivery_date ? ` • EDD: ${selectedOrder.estimated_delivery_date}` : ''}`
                        : 'Create live Delhivery shipment, generate AWB, print label & sync live tracking.'}
                    </p>
                  </div>
                </div>
                {(selectedOrder.awb_number || selectedOrder.tracking_id) && (
                  <a
                    href={selectedOrder.tracking_url || `https://www.delhivery.com/track/package/${encodeURIComponent(selectedOrder.awb_number || selectedOrder.tracking_id || '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[11px] font-bold text-navy-950 hover:border-red-300 transition self-start sm:self-auto"
                  >
                    <span>Delhivery Portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {delhiveryFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                    delhiveryFeedback.isError
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  {delhiveryFeedback.isError ? (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span>{delhiveryFeedback.text}</span>
                </div>
              )}

              {!selectedOrder.tracking_id ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 text-xs">
                  <div className="w-full sm:w-36">
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">
                      Weight (grams)
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      value={delhiveryWeightGrams}
                      onChange={(e) =>
                        setDelhiveryWeightGrams(Math.max(100, Number(e.target.value) || 600))
                      }
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-navy-950"
                    />
                  </div>
                  <div className="w-full sm:w-36">
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">
                      Service Mode
                    </label>
                    <select
                      value={delhiveryMode}
                      onChange={(e) => setDelhiveryMode(e.target.value === 'S' ? 'S' : 'E')}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-navy-950"
                    >
                      <option value="E">Express (Air)</option>
                      <option value="S">Surface</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={delhiveryBusy !== null || selectedOrder.status === 'Cancelled'}
                    onClick={() => handleShipWithDelhivery(selectedOrder)}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black shadow-md transition disabled:opacity-50"
                  >
                    <Truck className="w-4 h-4" />
                    <span>
                      {delhiveryBusy === 'manifest'
                        ? 'Creating Delhivery AWB...'
                        : 'Ship via Delhivery (Generate AWB)'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={delhiveryBusy !== null}
                    onClick={() => handleSyncDelhiveryTracking(selectedOrder)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${delhiveryBusy === 'track' ? 'animate-spin' : ''}`} />
                    <span>{delhiveryBusy === 'track' ? 'Syncing...' : 'Sync Live Tracking'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={delhiveryBusy !== null}
                    onClick={() => handlePrintDelhiveryLabel(selectedOrder)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-navy-950 text-xs font-bold transition disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{delhiveryBusy === 'label' ? 'Loading...' : 'Print Shipping Label'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={delhiveryBusy !== null}
                    onClick={handleScheduleDelhiveryPickup}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-navy-950 text-xs font-bold transition disabled:opacity-50"
                  >
                    <Truck className="w-3.5 h-3.5 text-brand-600" />
                    <span>{delhiveryBusy === 'pickup' ? 'Scheduling...' : 'Request Pickup'}</span>
                  </button>
                  {selectedOrder.status !== 'Cancelled' && selectedOrder.status !== 'Delivered' && (
                    <>
                      <button
                        type="button"
                        disabled={delhiveryBusy !== null}
                        onClick={() => setShowDelhiveryEdit((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-navy-950 text-xs font-bold transition disabled:opacity-50"
                      >
                        <span>{showDelhiveryEdit ? 'Close Edit' : 'Edit AWB'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={delhiveryBusy !== null}
                        onClick={() => handleCancelDelhiveryShipment(selectedOrder)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-600 text-xs font-bold transition disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{delhiveryBusy === 'cancel' ? 'Cancelling...' : 'Cancel AWB'}</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {selectedOrder.tracking_id && showDelhiveryEdit && (
                <div className="p-3.5 bg-white rounded-2xl border border-gray-200 space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-1">Weight (g)</label>
                      <input
                        type="number"
                        min={50}
                        value={editGm}
                        onChange={(e) => setEditGm(Math.max(50, Number(e.target.value) || 500))}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 font-mono font-bold text-navy-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-1">Height (cm)</label>
                      <input
                        type="number"
                        min={1}
                        step="0.1"
                        value={editHeight}
                        onChange={(e) => setEditHeight(Math.max(1, Number(e.target.value) || 12))}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 font-mono font-bold text-navy-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-1">Payment Type</label>
                      <select
                        value={editPt}
                        onChange={(e) => setEditPt(e.target.value === 'COD' ? 'COD' : 'Pre-paid')}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 font-bold text-navy-950"
                      >
                        <option value="Pre-paid">Pre-paid</option>
                        <option value="COD">COD</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-1">COD Amount (₹)</label>
                      <input
                        type="number"
                        min={0}
                        disabled={editPt !== 'COD'}
                        value={editCod}
                        onChange={(e) => setEditCod(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 font-mono font-bold text-navy-950 disabled:opacity-50"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={delhiveryBusy !== null}
                      onClick={() => handleEditDelhiveryShipment(selectedOrder)}
                      className="px-4 py-1.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      {delhiveryBusy === 'edit' ? 'Updating...' : 'Apply Delhivery AWB Changes'}
                    </button>
                  </div>
                </div>
              )}

              {delhiveryLiveTrack && (
                <div className="p-3 bg-white rounded-2xl border border-gray-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-navy-950">
                      Live Delhivery Status: {delhiveryLiveTrack.currentStatus}
                    </span>
                    {delhiveryLiveTrack.expectedDeliveryDate && (
                      <span className="text-[11px] font-bold text-emerald-700">
                        EDD: {delhiveryLiveTrack.expectedDeliveryDate}
                      </span>
                    )}
                  </div>
                  {delhiveryLiveTrack.scans.length > 0 && (
                    <div className="space-y-1 max-h-28 overflow-y-auto text-[11px] text-gray-600">
                      {delhiveryLiveTrack.scans.slice(0, 5).map((sc, idx) => (
                        <div key={idx} className="flex justify-between gap-2 border-t border-gray-100 pt-1">
                          <span>
                            <strong>{sc.status}</strong> — {sc.location}
                          </span>
                          <span className="font-mono text-gray-400 shrink-0">
                            {sc.scanDateTime ? new Date(sc.scanDateTime).toLocaleDateString() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Edit / Update Tracking Form (Specific to this order) */}
            <div className="p-5 bg-brand-50/50 rounded-3xl border border-brand-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase text-navy-950 tracking-wider">
                    Detailed Shipment Update (Courier, AWB &amp; Custom Notes)
                  </h3>
                  <p className="text-[11px] text-gray-600">
                    Adds a timestamped tracking update visible on the customer&apos;s Track Order &amp; Account pages.
                  </p>
                </div>
                <Truck className="w-5 h-5 text-brand-600" />
              </div>

              {updateSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{updateSuccessMsg}</span>
                </div>
              )}

              {updateWarningMsg && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{updateWarningMsg}</span>
                </div>
              )}

              <form onSubmit={handleAddTrackingUpdate} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      New Order Delivery Status *
                    </label>
                    <select
                      value={updateStatus}
                      onChange={(e) => {
                        const st = e.target.value as OrderStatus;
                        setUpdateStatus(st);
                        if (!trackingNotes.trim() || Object.values(DEFAULT_STATUS_NOTES).includes(trackingNotes.trim())) {
                          setTrackingNotes(DEFAULT_STATUS_NOTES[st] || '');
                        }
                      }}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-gray-700">
                        Update Date &amp; Time *
                      </label>
                      <button
                        type="button"
                        onClick={() => setUpdateDateTime(getLocalDateTimeValue())}
                        className="text-[10px] font-bold text-brand-600 hover:underline"
                      >
                        Set to Now
                      </button>
                    </div>
                    <input
                      type="datetime-local"
                      required
                      value={updateDateTime}
                      onChange={(e) => setUpdateDateTime(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Courier / Delivery Partner
                    </label>
                    <input
                      type="text"
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      placeholder="e.g. Delhivery Express"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                    />
                    <div className="flex gap-1 flex-wrap pt-1.5">
                      {COURIER_SUGGESTIONS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCourierName(c)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border transition ${
                            courierName === c
                              ? 'bg-navy-950 text-white border-navy-950'
                              : 'text-gray-600 bg-white border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Tracking ID / AWB Number (If available)
                    </label>
                    <input
                      type="text"
                      value={trackingId}
                      onChange={(e) => setTrackingId(e.target.value)}
                      placeholder="e.g. DEL-84920194"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-navy-950 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Shipment Notes / Update Details
                  </label>
                  <textarea
                    rows={2}
                    value={trackingNotes}
                    onChange={(e) => setTrackingNotes(e.target.value)}
                    placeholder="e.g. Quality inspection completed at Bawana industrial unit. Consignment handed over to courier priority bag."
                    className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                  />
                  {NOTE_TEMPLATES[updateStatus] && (
                    <div className="flex gap-1.5 flex-wrap pt-1.5">
                      {NOTE_TEMPLATES[updateStatus].map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => setTrackingNotes(tpl)}
                          className="text-[10px] font-medium text-gray-600 bg-white px-2 py-0.5 rounded-lg border border-gray-200 hover:border-brand-400 hover:text-brand-700 transition"
                        >
                          + {tpl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingUpdate}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs transition shadow-md disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{savingUpdate ? 'Saving Update...' : 'Save Tracking Update'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Shipment Tracking History (Timestamped) */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <h3 className="text-xs font-black uppercase text-navy-950 tracking-wider flex items-center justify-between">
                <span>Shipment Tracking History ({selectedOrder.tracking_history?.length || 0} updates)</span>
                {selectedOrder.tracking_id && (
                  <span className="text-[11px] text-brand-600 font-mono font-bold lowercase">
                    awb: {selectedOrder.tracking_id}
                  </span>
                )}
              </h3>

              {(!selectedOrder.tracking_history || selectedOrder.tracking_history.length === 0) ? (
                <p className="text-xs text-gray-500 italic p-3 bg-gray-50 rounded-xl">
                  No tracking history records logged yet. Use the quick buttons or form above to add an update.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {[...selectedOrder.tracking_history].reverse().map((trk, i) => (
                    <div key={trk.id || i} className="p-3 bg-gray-50 rounded-2xl border border-gray-100 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy-950 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-brand-600" />
                          <span>{trk.status}</span>
                        </span>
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
                          {trk.tracking_id ? ` (AWB: ${trk.tracking_id})` : ''}
                        </p>
                      )}
                      {trk.notes && <p className="text-[11px] text-gray-700 bg-white p-2 rounded-lg border border-gray-100">{trk.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
