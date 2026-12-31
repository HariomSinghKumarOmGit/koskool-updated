'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  Truck,
  Search,
  CheckCircle2,
  PackageCheck,
  AlertCircle,
  X,
  Phone,
  Mail,
  Calendar,
  ExternalLink,
  Send,
  Navigation,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  getOrders,
  addOrderTrackingUpdate,
  Order,
  OrderStatus,
} from '@/services/api';
import AdminRefreshButton from '@/components/admin/AdminRefreshButton';
import ShiprocketOrderActions from '@/components/admin/ShiprocketOrderActions';
import { supabase } from '@/lib/supabase';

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
  'Ready to Ship': [
    'Consignment packed, labelled, and ready for courier handover.',
    'Package ready at Bawana dispatch bay.',
  ],
  Shipped: [
    'Handed over to courier priority bag from Bawana facility.',
    'Dispatched via express courier. In transit to destination.',
  ],
  'Out for Delivery': [
    'Shipment is out for delivery to customer doorstep today.',
    'Delivery partner is on the way to your address.',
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
  'Bawana Factory Fleet',
  'Local Hand Delivery',
  'Delhivery',
  'Blue Dart Priority',
  'DTDC Express',
  'India Speed Post',
  'Ecom Express',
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

  // New Manual Tracking Update Form State
  const [updateStatus, setUpdateStatus] = useState<OrderStatus>('Processing');
  const [courierName, setCourierName] = useState('');
  const [trackingId, setTrackingId] = useState('');
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [trackingNotes, setTrackingNotes] = useState('');
  const [updateDateTime, setUpdateDateTime] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [updateSuccessMsg, setUpdateSuccessMsg] = useState('');
  const [updateWarningMsg, setUpdateWarningMsg] = useState('');

  const fetchOrdersList = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await getOrders({ status: statusFilter, search });
      setOrders(data);
      setSelectedOrder((prev) => {
        if (!prev) return prev;
        const refreshed = data.find((o) => o.id === prev.id || o.order_number === prev.order_number);
        return refreshed || prev;
      });
    } catch (err) {
      console.error('Error fetching admin orders:', err);
    } finally {
      if (!silent) setLoading(false);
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

  // Listen for new orders & live updates (Realtime, BroadcastChannel, Focus)
  useEffect(() => {
    const handleRefresh = () => fetchOrdersList(true);
    window.addEventListener('koskool_data_updated', handleRefresh);
    window.addEventListener('focus', handleRefresh);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('koskool_orders_channel');
        bc.onmessage = handleRefresh;
      } catch {
        // ignore
      }
    }

    const realtimeChannel = supabase
      .channel('admin-orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => handleRefresh()
      )
      .subscribe();

    return () => {
      window.removeEventListener('koskool_data_updated', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
      if (bc) bc.close();
      supabase.removeChannel(realtimeChannel);
    };
  }, [statusFilter, search]);

  const getLocalDateTimeValue = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  // Set current datetime when opening order modal
  const openOrderModal = (ord: Order, defaultTab: 'tracking' | 'details' = 'tracking') => {
    const next = getNextStatus(ord.status) || ord.status;
    setSelectedOrder(ord);
    setModalTab(defaultTab);
    setUpdateStatus(next);
    setCourierName(ord.courier_name || ord.delivery_provider || '');
    setTrackingId(ord.tracking_id || ord.awb_number || '');
    setEstimatedDeliveryDate(ord.estimated_delivery_date || '');
    setTrackingUrl(ord.tracking_url || '');
    setTrackingNotes(DEFAULT_STATUS_NOTES[next] || '');
    setUpdateSuccessMsg('');
    setUpdateWarningMsg('');
    setUpdateDateTime(getLocalDateTimeValue());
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
      const existingCourier = ord.courier_name || ord.delivery_provider || undefined;
      const existingTrackingId = ord.tracking_id || ord.awb_number || undefined;
      const isShippedStage = ['Shipped', 'Picked Up', 'In Transit', 'Out for Delivery'].includes(targetStatus);
      const isDeliveredStage = targetStatus === 'Delivered';

      const res = await addOrderTrackingUpdate(ord.id, {
        status: targetStatus,
        courier_name: existingCourier,
        delivery_provider: existingCourier,
        tracking_id: existingTrackingId,
        awb_number: existingTrackingId,
        shipment_status: targetStatus,
        estimated_delivery_date: ord.estimated_delivery_date || undefined,
        tracking_url: ord.tracking_url || undefined,
        shipped_at: isShippedStage && !ord.shipped_at ? nowIso : ord.shipped_at,
        delivered_at: isDeliveredStage && !ord.delivered_at ? nowIso : ord.delivered_at,
        notes: note,
        update_time: nowIso,
      });

      if (res.success && res.trackingRecord) {
        const updatedHistory = [...(ord.tracking_history || []), res.trackingRecord];
        const updatedOrder: Order = {
          ...ord,
          status: targetStatus,
          shipment_status: targetStatus,
          tracking_notes: note,
          shipped_at: isShippedStage && !ord.shipped_at ? nowIso : ord.shipped_at,
          delivered_at: isDeliveredStage && !ord.delivered_at ? nowIso : ord.delivered_at,
          updated_at: nowIso,
          tracking_history: updatedHistory,
        };

        setOrders((prev) => prev.map((o) => (o.id === ord.id ? updatedOrder : o)));
        if (selectedOrder?.id === ord.id) {
          setSelectedOrder(updatedOrder);
          const nextAfter = getNextStatus(targetStatus) || targetStatus;
          setUpdateStatus(nextAfter);
          setTrackingNotes(DEFAULT_STATUS_NOTES[nextAfter] || '');
          setUpdateSuccessMsg(`Order ${ord.order_number} updated to ${targetStatus}! Customer account & tracker synced.`);
          if (res.syncedToDb === false && res.error) {
            setUpdateWarningMsg(`Saved locally, but sync returned: ${res.error}`);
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
      const cleanCourier = courierName.trim() || undefined;
      const cleanTrackingId = trackingId.trim() || undefined;
      const cleanEdd = estimatedDeliveryDate.trim() || undefined;
      const cleanTrackingUrl = trackingUrl.trim() || undefined;
      const cleanNotes =
        trackingNotes.trim() ||
        DEFAULT_STATUS_NOTES[updateStatus] ||
        `Order status marked as ${updateStatus}`;
      const isShippedStage = ['Shipped', 'Picked Up', 'In Transit', 'Out for Delivery'].includes(updateStatus);
      const isDeliveredStage = updateStatus === 'Delivered';

      const res = await addOrderTrackingUpdate(selectedOrder.id, {
        status: updateStatus,
        courier_name: cleanCourier,
        delivery_provider: cleanCourier,
        tracking_id: cleanTrackingId,
        awb_number: cleanTrackingId,
        shipment_status: updateStatus,
        estimated_delivery_date: cleanEdd,
        tracking_url: cleanTrackingUrl,
        shipped_at: isShippedStage && !selectedOrder.shipped_at ? updateTimeIso : selectedOrder.shipped_at,
        delivered_at: isDeliveredStage && !selectedOrder.delivered_at ? updateTimeIso : selectedOrder.delivered_at,
        notes: cleanNotes,
        update_time: updateTimeIso,
      });

      if (res.success && res.trackingRecord) {
        const updatedHistory = [...(selectedOrder.tracking_history || []), res.trackingRecord];
        const updatedOrder: Order = {
          ...selectedOrder,
          status: updateStatus,
          shipment_status: updateStatus,
          courier_name: cleanCourier || selectedOrder.courier_name,
          delivery_provider: cleanCourier || selectedOrder.delivery_provider,
          tracking_id: cleanTrackingId || selectedOrder.tracking_id,
          awb_number: cleanTrackingId || selectedOrder.awb_number,
          estimated_delivery_date: cleanEdd ?? selectedOrder.estimated_delivery_date,
          tracking_url: cleanTrackingUrl ?? selectedOrder.tracking_url,
          shipped_at: isShippedStage && !selectedOrder.shipped_at ? updateTimeIso : selectedOrder.shipped_at,
          delivered_at: isDeliveredStage && !selectedOrder.delivered_at ? updateTimeIso : selectedOrder.delivered_at,
          tracking_notes: cleanNotes,
          updated_at: updateTimeIso,
          tracking_history: updatedHistory,
        };

        setSelectedOrder(updatedOrder);
        setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? updatedOrder : o)));
        setUpdateSuccessMsg(`Delivery update saved! Order is now ${updateStatus} and synced to the customer's account.`);
        if (res.syncedToDb === false && res.error) {
          setUpdateWarningMsg(`Saved locally, but sync reported: ${res.error}`);
        }
        const nextAfter = getNextStatus(updateStatus) || updateStatus;
        setUpdateStatus(nextAfter);
        setTrackingNotes(DEFAULT_STATUS_NOTES[nextAfter] || '');

        // Refresh list
        fetchOrdersList(true);
      }
    } catch (err) {
      console.error('Failed to add tracking update:', err);
    } finally {
      setSavingUpdate(false);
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

        {/* Stats & Refresh */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-gray-500 bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-sm">
            Total Orders: {orders.length}
          </span>
          <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
            New / To Process:{' '}
            {
              orders.filter((o) =>
                ['Order Placed', 'Pending', 'Confirmed', 'Order Confirmed'].includes(o.status)
              ).length
            }
          </span>
          <AdminRefreshButton />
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
                      <span
                        className={`text-[10px] uppercase font-bold block ${
                          ord.payment_method === 'razorpay' ? 'text-emerald-700' : 'text-gray-500'
                        }`}
                      >
                        {ord.payment_method === 'cod'
                          ? 'Cash on Delivery'
                          : ord.payment_method === 'razorpay'
                          ? `Razorpay (${ord.payment_status || 'Paid'})`
                          : ord.payment_method}
                      </span>
                      {ord.razorpay_payment_id && (
                        <span className="text-[10px] font-mono text-gray-400 block">
                          {ord.razorpay_payment_id}
                        </span>
                      )}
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
                          {ord.delivery_provider || ord.courier_name || 'Manual Dispatch'}
                          {(ord.awb_number || ord.tracking_id) ? ` • ${ord.awb_number || ord.tracking_id}` : ''}
                        </span>
                      )}
                      {ord.estimated_delivery_date && (
                        <span className="block text-[10px] font-bold text-emerald-700 mt-0.5">
                          EDD: {ord.estimated_delivery_date}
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
                    ({selectedOrder.payment_status || (selectedOrder.payment_method === 'razorpay' ? 'Paid' : 'Pending')})
                  </span>
                </div>
                {selectedOrder.razorpay_payment_id && (
                  <div className="flex justify-between text-[11px] text-gray-500">
                    <span>Razorpay Payment ID</span>
                    <span className="font-mono font-bold text-emerald-700">{selectedOrder.razorpay_payment_id}</span>
                  </div>
                )}
                {selectedOrder.razorpay_order_id && (
                  <div className="flex justify-between text-[11px] text-gray-500">
                    <span>Razorpay Order ID</span>
                    <span className="font-mono font-bold text-gray-700">{selectedOrder.razorpay_order_id}</span>
                  </div>
                )}
              </div>
            </div>
              </div>
            )}

            {modalTab === 'tracking' && (
              <div className="space-y-5">
            <ShiprocketOrderActions
              order={selectedOrder}
              onUpdated={(partial) => {
                const updated = { ...selectedOrder, ...partial };
                setSelectedOrder(updated);
                setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? updated : o)));
              }}
            />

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

            {/* Manual Delivery Mode Banner */}
            <div className="p-3.5 bg-blue-50/80 border border-blue-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-950">
              <div>
                <span className="font-black uppercase text-[10px] tracking-wider text-blue-700 block">
                  Manual Delivery Management Active
                </span>
                <span className="text-[11px] text-blue-900">
                  Courier API is suspended for the next update. All delivery stages, courier names, and tracking IDs updated here sync directly to the customer&apos;s Account &amp; Track Order view.
                </span>
              </div>
              {selectedOrder.estimated_delivery_date && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-bold text-emerald-700 shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>EDD: {selectedOrder.estimated_delivery_date}</span>
                </span>
              )}
            </div>

            {/* Edit / Update Tracking Form (Specific to this order) */}
            <div className="p-5 bg-brand-50/50 rounded-3xl border border-brand-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase text-navy-950 tracking-wider">
                    Manual Delivery &amp; Shipment Update
                  </h3>
                  <p className="text-[11px] text-gray-600">
                    Record delivery stage, courier partner, tracking ID, estimated delivery, and notes for the customer&apos;s account.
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
                      placeholder="e.g. Bawana Factory Fleet / Blue Dart"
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

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Tracking ID / AWB Number (If available)
                      </label>
                      <input
                        type="text"
                        value={trackingId}
                        onChange={(e) => setTrackingId(e.target.value)}
                        placeholder="e.g. KS-TRK-849201"
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-navy-950 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Estimated Delivery Date (Optional)
                      </label>
                      <input
                        type="text"
                        value={estimatedDeliveryDate}
                        onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                        placeholder="e.g. 5 Dec 2026 or 2-3 Days"
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    External Tracking Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="https://... (optional courier tracking URL)"
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                  />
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
