'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import {
  ShieldCheck,
  CheckCircle2,
  Truck,
  CreditCard,
  ArrowRight,
  Lock,
  Tag,
  Check,
  User,
  AlertCircle,
  MapPin,
  Plus,
  RotateCcw,
  Navigation,
} from 'lucide-react';
import {
  createOrder,
  getOrderByIdOrNumber,
  getCustomerAddresses,
  saveCustomerAddress,
  CustomerAddress,
  Order,
} from '@/services/api';
import { supabase } from '@/lib/supabase';
import GoogleMapsAddressPicker from '@/components/address/GoogleMapsAddressPicker';
import { getProductPriceForSize } from '@/data/products';
import AddressCard from '@/components/address/AddressCard';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, handler: (response: any) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const { user, isVerified, isLoading, openAuthModal, resendVerificationEmail, guestProfile, updateGuestProfile } = useAuth();
  const {
    items,
    subtotal,
    discountAmount,
    shippingCost,
    shippingDetails,
    finalTotal,
    clearCart,
    appliedPromo,
    applyPromoCode,
    removePromoCode,
  } = useCart();

  // Guest Personal Information (Saved Locally)
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  // Saved Addresses
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [selectedShippingAddressId, setSelectedShippingAddressId] = useState<string>('');
  const [showNewShippingPicker, setShowNewShippingPicker] = useState(false);
  const userToggledShippingPickerRef = useRef(false);

  // Address Form
  const [newShippingAddress, setNewShippingAddress] = useState<Partial<CustomerAddress>>({
    name: '',
    phone: '',
    house_flat: '',
    street_area: '',
    landmark: '',
    city: 'Delhi',
    state: 'Delhi',
    pincode: '',
    country: 'India',
    latitude: null,
    longitude: null,
    address_type: 'shipping',
  });

  const [saveShippingToProfile, setSaveShippingToProfile] = useState(true);
  const [savingAddressType, setSavingAddressType] = useState<'shipping' | null>(null);
  const [addressError, setAddressError] = useState<{ shipping?: string }>({});

  // Payment & Promo
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [promoInput, setPromoInput] = useState('');
  const [promoMsg, setPromoMsg] = useState<{ text: string; success: boolean } | null>(null);

  // Order Submission State
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placedOrderDetails, setPlacedOrderDetails] = useState<Order | null>(null);
  const [refreshingOrder, setRefreshingOrder] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittingPhase, setSubmittingPhase] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  // Live Shiprocket Pincode Serviceability Preview
  const [serviceability, setServiceability] = useState<{
    loading: boolean;
    pincode: string;
    serviceable?: boolean;
    codAvailable?: boolean;
    fastestEtd?: string;
    courierName?: string;
    remarks?: string;
  } | null>(null);

  const activePin = (() => {
    if (!showNewShippingPicker && selectedShippingAddressId) {
      const sel = savedAddresses.find((a) => a.id === selectedShippingAddressId);
      return String(sel?.pincode || '').replace(/\D/g, '').slice(0, 6);
    }
    return String(newShippingAddress.pincode || '').replace(/\D/g, '').slice(0, 6);
  })();

  useEffect(() => {
    if (!/^\d{6}$/.test(activePin)) {
      setServiceability(null);
      return;
    }
    let cancelled = false;
    setServiceability({ loading: true, pincode: activePin });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/shiprocket/serviceability?pincode=${activePin}&cod=${paymentMethod === 'cod' ? '1' : '0'}`
        );
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok && json?.success && json?.data) {
          const d = json.data;
          setServiceability({
            loading: false,
            pincode: activePin,
            serviceable: Boolean(d.serviceable),
            codAvailable: Boolean(d.codAvailable),
            fastestEtd: d.fastestEtd || '',
            courierName: d.recommendedCourierName || '',
            remarks: d.remarks || '',
          });
        } else {
          setServiceability(null);
        }
      } catch {
        if (!cancelled) setServiceability(null);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activePin, paymentMethod]);

  // Prompt sign-in if an unauthenticated user lands on /checkout directly
  useEffect(() => {
    if (!isLoading && !user && !orderPlaced) {
      openAuthModal();
    }
  }, [isLoading, user, orderPlaced]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset window scroll position to top when checkout page opens and preload Razorpay script
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    loadRazorpayScript();
  }, []);

  // Also reset to top when order confirmation is displayed
  useEffect(() => {
    if (orderPlaced) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [orderPlaced]);

  // Keep the order confirmation view live-updatable for both Razorpay and COD orders
  const refreshPlacedOrder = async () => {
    const orderRef = placedOrderDetails?.order_number || placedOrderDetails?.id;
    if (!orderRef) return;
    setRefreshingOrder(true);
    try {
      const latest = await getOrderByIdOrNumber(orderRef);
      if (latest) {
        setPlacedOrderDetails(latest);
      }
    } catch {
      // ignore
    } finally {
      setRefreshingOrder(false);
    }
  };

  useEffect(() => {
    if (!orderPlaced || !placedOrderDetails?.order_number) return;

    const handleRefresh = () => {
      refreshPlacedOrder();
    };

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

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      placedOrderDetails.id || ''
    );
    const realtimeChannel = isUuid
      ? supabase
          .channel(`checkout-order-live-${placedOrderDetails.id}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'orders',
              filter: `id=eq.${placedOrderDetails.id}`,
            },
            handleRefresh
          )
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('koskool_data_updated', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
      if (bc) bc.close();
      if (realtimeChannel) supabase.removeChannel(realtimeChannel);
    };
  }, [orderPlaced, placedOrderDetails?.id, placedOrderDetails?.order_number]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load Saved Addresses (locally for guest or Supabase for logged in)
  const userId = user?.id || 'guest';
  const lastSelectedAddressKey = `koskool_last_selected_address_${userId}`;

  const persistSelectedAddressId = (addressId: string) => {
    setSelectedShippingAddressId(addressId);
    try {
      localStorage.setItem(lastSelectedAddressKey, addressId);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadAddresses() {
      setLoadingAddresses(true);
      try {
        const addresses = await getCustomerAddresses(userId);
        if (cancelled) return;

        if (addresses && addresses.length > 0) {
          setSavedAddresses(addresses);
          let lastSelectedId = '';
          try {
            lastSelectedId = localStorage.getItem(lastSelectedAddressKey) || '';
          } catch {
            // ignore
          }
          const matchedLast = lastSelectedId ? addresses.find((a) => a.id === lastSelectedId) : undefined;
          const defaultAddr = matchedLast || addresses.find((a) => a.is_default) || addresses[0];
          setSelectedShippingAddressId((prev) =>
            prev && addresses.some((a) => a.id === prev) ? prev : defaultAddr.id
          );
          if (!userToggledShippingPickerRef.current) {
            setShowNewShippingPicker(false);
          }
        } else {
          setSavedAddresses([]);
          setShowNewShippingPicker(true);
        }
      } catch (err) {
        console.error('Failed to load customer addresses:', err);
      } finally {
        if (!cancelled) setLoadingAddresses(false);
      }
    }

    loadAddresses();
    return () => {
      cancelled = true;
    };
  }, [userId, lastSelectedAddressKey]);

  // Initialize and sync guest personal information
  useEffect(() => {
    if (!user) {
      try {
        const saved = localStorage.getItem('koskool_guest_profile');
        if (saved) {
          const parsed = JSON.parse(saved);
          setGuestName(parsed.name || '');
          setGuestPhone(parsed.phone || '');
          setGuestEmail(parsed.email || '');
          setNewShippingAddress((prev) => ({
            ...prev,
            name: prev.name || parsed.name || '',
            phone: prev.phone || parsed.phone || '',
          }));
        } else if (guestProfile) {
          setGuestName(guestProfile.name || '');
          setGuestPhone(guestProfile.phone || '');
          setGuestEmail(guestProfile.email || '');
          setNewShippingAddress((prev) => ({
            ...prev,
            name: prev.name || guestProfile.name || '',
            phone: prev.phone || guestProfile.phone || '',
          }));
        }
      } catch {
        // ignore
      }
    }
  }, [user, guestProfile]);

  const handleGuestFieldChange = (field: 'name' | 'phone' | 'email', value: string) => {
    if (field === 'name') setGuestName(value);
    if (field === 'phone') setGuestPhone(value);
    if (field === 'email') setGuestEmail(value);

    const updated = {
      name: field === 'name' ? value : guestName,
      phone: field === 'phone' ? value : guestPhone,
      email: field === 'email' ? value : guestEmail,
    };

    try {
      localStorage.setItem('koskool_guest_profile', JSON.stringify(updated));
      updateGuestProfile(updated);
    } catch {
      // ignore
    }

    // Also sync to new address form if blank
    if (field === 'name') {
      setNewShippingAddress((prev) => ({ ...prev, name: prev.name ? prev.name : value }));
    }
    if (field === 'phone') {
      setNewShippingAddress((prev) => ({ ...prev, phone: prev.phone ? prev.phone : value }));
    }
  };

  // Autofill name and phone from account profile when logged in
  useEffect(() => {
    if (user) {
      setNewShippingAddress((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  const handleApplyPromo = () => {
    const res = applyPromoCode(promoInput);
    setPromoMsg({ text: res.message, success: res.success });
    if (res.success) setPromoInput('');
  };

  const handleSaveNewAddress = async () => {
    const draft = newShippingAddress;
    const recipientName = (draft.name || user?.name || guestName || '').trim();
    const recipientPhone = (draft.phone || user?.phone || guestPhone || '').trim();
    const streetArea = (draft.street_area || '').trim();
    const city = (draft.city || '').trim();
    const state = (draft.state || '').trim();
    const pincode = (draft.pincode || '').trim();

    if (draft.latitude === null || draft.latitude === undefined || draft.longitude === null || draft.longitude === undefined) {
      setAddressError({
        shipping: 'Please tap "Use Current Location" to pin your delivery location on the map.',
      });
      return;
    }

    if (!recipientName || !recipientPhone || !streetArea || !city || !state || !pincode) {
      setAddressError({
        shipping: 'Please fill out Full Name, Phone Number, Street / Area, City, State, and PIN Code.',
      });
      return;
    }

    setAddressError({});
    setSavingAddressType('shipping');
    try {
      const targetUserId = user ? user.id : 'guest';
      const result = await saveCustomerAddress(targetUserId, {
        ...draft,
        name: recipientName,
        phone: recipientPhone,
        street_area: streetArea,
        city,
        state,
        pincode,
        address_type: 'shipping',
        is_default: savedAddresses.length === 0,
      });

      const updated = await getCustomerAddresses(targetUserId);
      setSavedAddresses(updated.length > 0 ? updated : [result.address]);

      persistSelectedAddressId(result.address.id);
      setShowNewShippingPicker(false);
      setNewShippingAddress({
        name: user?.name || guestName || '',
        phone: user?.phone || guestPhone || '',
        house_flat: '',
        street_area: '',
        landmark: '',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '',
        country: 'India',
        latitude: null,
        longitude: null,
        address_type: 'shipping',
      });
    } catch {
      setAddressError({
        shipping: 'Failed to save address. Please try again.',
      });
    } finally {
      setSavingAddressType(null);
    }
  };

  const handleResendVerification = async () => {
    if (!user?.email) return;
    setResendingEmail(true);
    setResendStatus(null);
    try {
      const res = await resendVerificationEmail(user.email);
      if (res.success) {
        setResendStatus('Verification email sent! Please check your inbox and verify before ordering.');
      } else {
        setResendStatus(res.error || 'Failed to resend verification email.');
      }
    } catch {
      setResendStatus('Failed to send verification email.');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!user) {
      setSubmitError('Please sign in or create an account to complete checkout.');
      openAuthModal();
      return;
    }

    // Resolve selected saved address first
    const selectedShippingAddress =
      !showNewShippingPicker && selectedShippingAddressId
        ? savedAddresses.find((a) => a.id === selectedShippingAddressId)
        : undefined;

    // Account name is the default customer name; recipient name can differ inside the shipping address
    const finalCustomerName = (
      user?.name ||
      guestName ||
      selectedShippingAddress?.name ||
      newShippingAddress.name ||
      ''
    ).trim();
    const finalCustomerPhone = (
      user?.phone ||
      guestPhone ||
      selectedShippingAddress?.phone ||
      newShippingAddress.phone ||
      ''
    ).trim();
    // Do not send emails or synthetic phone emails from checkout
    const finalCustomerEmail = '';

    if (!finalCustomerName) {
      setSubmitError('Please enter your full name in the shipping address form.');
      return;
    }
    if (!finalCustomerPhone) {
      setSubmitError('Please enter a valid phone number for delivery updates.');
      return;
    }

    // Verification check for logged-in accounts
    if (user && !isVerified) {
      setSubmitError('Please verify your mobile number with OTP before placing an order.');
      return;
    }

    // Resolve Shipping Address Snapshot
    let shippingSnapshot: CustomerAddress | any;
    if (!showNewShippingPicker && selectedShippingAddressId) {
      shippingSnapshot = savedAddresses.find((a) => a.id === selectedShippingAddressId);
    }

    if (!shippingSnapshot) {
      // Location pin is mandatory for new delivery addresses
      if (
        newShippingAddress.latitude === null ||
        newShippingAddress.latitude === undefined ||
        newShippingAddress.longitude === null ||
        newShippingAddress.longitude === undefined
      ) {
        setSubmitError('Please tap "Use Current Location" to pin your delivery location on the map.');
        return;
      }

      // Validate new shipping fields
      if (!newShippingAddress.street_area || !newShippingAddress.pincode) {
        setSubmitError('Please complete all required delivery address fields (Street / Area and PIN Code).');
        return;
      }

      shippingSnapshot = {
        id: `addr-${Date.now()}`,
        user_id: user ? user.id : 'guest',
        address_type: 'shipping',
        name: (newShippingAddress.name || finalCustomerName).trim(),
        phone: (newShippingAddress.phone || finalCustomerPhone).trim(),
        house_flat: newShippingAddress.house_flat || '',
        street_area: newShippingAddress.street_area,
        landmark: newShippingAddress.landmark || '',
        city: newShippingAddress.city || 'Delhi',
        state: newShippingAddress.state || 'Delhi',
        pincode: newShippingAddress.pincode,
        country: newShippingAddress.country || 'India',
        latitude: newShippingAddress.latitude,
        longitude: newShippingAddress.longitude,
        is_default: savedAddresses.length === 0,
      };

      // Save to profile for future orders
      if (saveShippingToProfile) {
        saveCustomerAddress(user ? user.id : 'guest', shippingSnapshot).catch(() => {});
        persistSelectedAddressId(shippingSnapshot.id);
      }
    }

    // Billing address is always the same as shipping address
    const billingSnapshot: CustomerAddress | any = { ...shippingSnapshot, address_type: 'billing' };

    if (items.length === 0) {
      setSubmitError('Your cart is empty. Please add products before checking out.');
      return;
    }

    setSubmitting(true);
    setSubmittingPhase(
      paymentMethod === 'razorpay'
        ? 'Initiating secure Razorpay checkout...'
        : 'Placing Your Order...'
    );

    const baseOrderPayload = {
      user_id: user ? user.id : null,
      customer_name: finalCustomerName,
      customer_email: finalCustomerEmail,
      customer_phone: finalCustomerPhone,
      delivery_address: `${shippingSnapshot.house_flat ? shippingSnapshot.house_flat + ', ' : ''}${shippingSnapshot.street_area}`,
      shipping_address: shippingSnapshot,
      billing_address: billingSnapshot,
      city: shippingSnapshot.city || 'Delhi',
      state: shippingSnapshot.state || 'Delhi',
      pincode: shippingSnapshot.pincode || '110001',
      latitude: shippingSnapshot.latitude || null,
      longitude: shippingSnapshot.longitude || null,
      items: items.map((i) => ({
        id: i.product.id,
        name: i.product.name,
        price: getProductPriceForSize(i.product, i.selectedSize),
        selectedSize: i.selectedSize,
        selectedColour: i.selectedColour,
        quantity: i.quantity,
        image: i.product.images[0],
      })),
      subtotal,
      discount_amount: discountAmount,
      promo_code: appliedPromo?.code,
      shipping_cost: shippingCost,
      total_amount: finalTotal,
    };

    try {
      if (paymentMethod === 'cod') {
        const res = await createOrder({
          ...baseOrderPayload,
          payment_method: 'cod',
          payment_status: 'Pending',
          status: 'Pending',
        });
        setPlacedOrderDetails(res.order);
        setOrderPlaced(true);
        clearCart();
        setSubmitting(false);
        setSubmittingPhase('');
        return;
      }

      // Online payment via Razorpay (Cards, UPI, NetBanking, Wallets)
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          'Could not load Razorpay payment gateway. Please check your internet connection and try again.'
        );
      }

      const createOrderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: finalTotal,
          currency: 'INR',
          receipt: `ks_${Date.now()}`,
          notes: {
            customer_name: finalCustomerName,
            customer_phone: finalCustomerPhone,
            city: shippingSnapshot.city || 'Delhi',
            pincode: shippingSnapshot.pincode || '',
          },
        }),
      });

      const createOrderJson = await createOrderRes.json().catch(() => ({}));
      if (!createOrderRes.ok || !createOrderJson?.success || !createOrderJson?.order?.id) {
        throw new Error(
          createOrderJson?.error || 'Failed to initiate Razorpay payment order.'
        );
      }

      const { keyId, order: rzpOrder } = createOrderJson;
      let paymentHandled = false;

      const rzp = new window.Razorpay({
        key: keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || 'INR',
        name: 'KOSKOOL',
        description: `Order Payment (${items.length} ${items.length === 1 ? 'item' : 'items'})`,
        image: `${window.location.origin}/logo-circle.png`,
        order_id: rzpOrder.id,
        prefill: {
          name: finalCustomerName,
          contact: finalCustomerPhone,
        },
        notes: {
          customer_name: finalCustomerName,
          shipping_city: shippingSnapshot.city || 'Delhi',
          shipping_pincode: shippingSnapshot.pincode || '',
        },
        theme: {
          color: '#e02020',
        },
        modal: {
          ondismiss: () => {
            if (!paymentHandled) {
              setSubmitting(false);
              setSubmittingPhase('');
              setSubmitError(
                'Payment was cancelled before completion. You can try again or switch to Cash on Delivery.'
              );
            }
          },
        },
        handler: async (rzpResponse: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          paymentHandled = true;
          setSubmitting(true);
          setSubmittingPhase('Verifying payment & confirming order...');
          setSubmitError('');

          try {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });

            const verifyJson = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyJson?.verified) {
              throw new Error(
                verifyJson?.error ||
                  `Payment verification failed (Payment ID: ${rzpResponse.razorpay_payment_id}). Please contact support if debited.`
              );
            }

            const res = await createOrder({
              ...baseOrderPayload,
              payment_method: 'razorpay',
              payment_status: 'Paid',
              status: 'Confirmed',
              razorpay_order_id: rzpResponse.razorpay_order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
            });

            setPlacedOrderDetails(res.order);
            setOrderPlaced(true);
            clearCart();
          } catch (verifyErr: any) {
            console.error('Razorpay post-payment error:', verifyErr);
            setSubmitError(
              verifyErr?.message ||
                `Payment succeeded (${rzpResponse.razorpay_payment_id}) but order confirmation encountered an issue. Please contact support.`
            );
          } finally {
            setSubmitting(false);
            setSubmittingPhase('');
          }
        },
      });

      rzp.on('payment.failed', (resp: any) => {
        paymentHandled = true;
        setSubmitting(false);
        setSubmittingPhase('');
        setSubmitError(
          resp?.error?.description ||
            'Payment failed in Razorpay. Please try another payment option or Cash on Delivery.'
        );
      });

      setSubmittingPhase('Complete payment in Razorpay window...');
      rzp.open();
    } catch (err: any) {
      console.error('Order/payment initiation error:', err);
      setSubmitError(err?.message || 'Failed to place order. Please try again.');
      setSubmitting(false);
      setSubmittingPhase('');
    }
  };

  // Order placed confirmation view
  if (orderPlaced && placedOrderDetails) {
    return (
      <div className="bg-gray-50 min-h-screen py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-xl w-full bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xl text-center space-y-6 animate-scaleIn">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase text-brand-600 tracking-wider">
              ORDER CONFIRMED &amp; DISPATCH QUEUED
            </span>
            <h1 className="text-2xl font-black text-navy-950">Thank you for your order!</h1>
            <p className="text-xs text-gray-500">
              Unique Order Reference ID:{' '}
              <strong className="text-navy-950 font-mono text-sm">{placedOrderDetails.order_number}</strong>
            </p>
          </div>

          <div className="text-left bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <span className="text-gray-500">Order Placed By:</span>
              <strong className="text-navy-950">{placedOrderDetails.customer_name}</strong>
            </div>

            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <span className="text-gray-500">Order Total:</span>
              <strong className="text-navy-950 text-sm">₹{placedOrderDetails.total_amount}</strong>
            </div>

            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <span className="text-gray-500">Order Status:</span>
              <div className="flex items-center gap-2">
                <span className="font-black uppercase text-emerald-700">
                  {placedOrderDetails.status || 'Confirmed'}
                </span>
                <button
                  type="button"
                  onClick={refreshPlacedOrder}
                  disabled={refreshingOrder}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-gray-200 hover:border-brand-400 text-[10px] font-bold text-gray-600 hover:text-brand-600 transition"
                >
                  <RotateCcw className={`w-3 h-3 ${refreshingOrder ? 'animate-spin text-brand-600' : ''}`} />
                  <span>{refreshingOrder ? 'Syncing' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <span className="text-gray-500">Payment Method:</span>
              <span className="font-bold uppercase text-navy-950">
                {placedOrderDetails.payment_method === 'cod'
                  ? 'Cash on Delivery (COD)'
                  : placedOrderDetails.payment_method === 'razorpay'
                  ? `Razorpay Online (${placedOrderDetails.payment_status || 'Paid'})`
                  : placedOrderDetails.payment_method}
              </span>
            </div>

            {placedOrderDetails.razorpay_payment_id && (
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500">Razorpay Payment ID:</span>
                <span className="font-mono font-bold text-emerald-700">
                  {placedOrderDetails.razorpay_payment_id}
                </span>
              </div>
            )}

            {placedOrderDetails.razorpay_order_id && (
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500">Razorpay Order ID:</span>
                <span className="font-mono font-bold text-gray-700">
                  {placedOrderDetails.razorpay_order_id}
                </span>
              </div>
            )}

            {(placedOrderDetails.courier_name || placedOrderDetails.delivery_provider) && (
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500">Delivery Partner:</span>
                <span className="font-bold text-navy-950">
                  {placedOrderDetails.delivery_provider || placedOrderDetails.courier_name}
                </span>
              </div>
            )}

            {(placedOrderDetails.awb_number || placedOrderDetails.tracking_id) && (
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500">Tracking / AWB Number:</span>
                <span className="font-mono font-bold text-brand-600">
                  {placedOrderDetails.awb_number || placedOrderDetails.tracking_id}
                </span>
              </div>
            )}

            {placedOrderDetails.estimated_delivery_date && (
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500">Estimated Delivery:</span>
                <span className="font-bold text-emerald-700">
                  {placedOrderDetails.estimated_delivery_date}
                </span>
              </div>
            )}

            {placedOrderDetails.tracking_notes && (
              <div className="border-b border-gray-200 pb-2">
                <span className="text-gray-500 block mb-0.5">Latest Delivery Update:</span>
                <p className="text-navy-950 font-medium leading-relaxed">
                  {placedOrderDetails.tracking_notes}
                </p>
              </div>
            )}

            <div className="pt-1">
              <span className="text-gray-500 block mb-1">Doorstep Delivery Address:</span>
              <p className="font-medium text-navy-950 leading-relaxed">
                {placedOrderDetails.delivery_address}, {placedOrderDetails.city}, {placedOrderDetails.state} -{' '}
                <span className="font-mono">{placedOrderDetails.pincode}</span>
              </p>
              {placedOrderDetails.latitude && placedOrderDetails.longitude && (
                <div className="mt-1 flex items-center gap-1 text-[11px] text-brand-600 font-bold">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>GPS Lat/Lng captured for courier routing</span>
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed">
            Your order &amp; live tracking have been saved under <strong>My Orders</strong>. It is automatically queued for Shiprocket courier dispatch from Sector 2, Bawana Industrial Area, Delhi.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Link
              href={`/track-order?orderId=${placedOrderDetails.order_number}`}
              className="inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold py-3.5 px-6 rounded-xl shadow transition"
            >
              <Truck className="w-4 h-4" />
              <span>Track Live Location</span>
            </Link>

            <Link
              href="/account"
              className="inline-flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-navy-950 text-xs font-bold py-3.5 px-6 rounded-xl transition"
            >
              View in My Orders
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-gray-500 pt-1">
            <Link href="/policies/shipping" className="hover:text-brand-600 underline underline-offset-2">
              Shipping Policy
            </Link>
            <span>•</span>
            <Link href="/policies/refund" className="hover:text-brand-600 underline underline-offset-2">
              Size Exchange &amp; Returns
            </Link>
            <span>•</span>
            <Link href="/policies/cancellation" className="hover:text-brand-600 underline underline-offset-2">
              Cancellation Policy
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-[#fbfbfb] min-h-screen py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-navy-950 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-gray-500">Checking account session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-[#fbfbfb] min-h-screen py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-lg text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-navy-950/5 text-navy-950 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-navy-950">Sign In with OTP to Checkout</h1>
            <p className="text-xs text-gray-600 leading-relaxed">
              Verify your mobile number with a quick SMS OTP to enter your shipping &amp; billing details and place your order.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="flex-1 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold py-3.5 px-6 rounded-xl shadow transition"
            >
              Verify with Mobile OTP
            </button>
            <Link
              href="/cart"
              className="flex-1 bg-gray-100 hover:bg-gray-200 text-navy-950 text-xs font-bold py-3.5 px-6 rounded-xl transition inline-flex items-center justify-center"
            >
              Back to Cart
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#fbfbfb] min-h-screen py-8 overflow-x-hidden w-full max-w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Auth prompt if not logged in */}
        {!user ? (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-blue-900">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
              <span>
                <strong>Guest Mode:</strong> You can place orders directly without signing in! All personal details and orders are saved locally on this device.{' '}
                <span className="text-gray-600">Want cloud sync across multiple devices?</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="px-4 py-2 rounded-xl bg-navy-950 text-white font-bold text-xs shrink-0 hover:bg-navy-900 transition self-start sm:self-auto shadow"
            >
              Sign In / Register
            </button>
          </div>
        ) : !isVerified ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl space-y-2 text-xs text-red-800">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-red-950 block text-sm">Mobile OTP Verification Required</strong>
                  <p className="text-red-700">
                    Please verify your mobile number with OTP before placing an order.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openAuthModal()}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shrink-0 transition"
              >
                Verify Now
              </button>
            </div>
          </div>
        ) : null}

        {submitError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (7 cols): Shipping Address */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Shipping Address */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <div>
                  <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                    1. Shipping Address
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Select a saved address or add a new delivery address.
                  </p>
                </div>

                {savedAddresses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      userToggledShippingPickerRef.current = true;
                      if (!showNewShippingPicker) {
                        setNewShippingAddress((prev) => ({
                          ...prev,
                          name: prev.name || user?.name || '',
                          phone: prev.phone || user?.phone || '',
                        }));
                      }
                      setShowNewShippingPicker(!showNewShippingPicker);
                    }}
                    className="text-xs font-bold text-red-600 hover:text-red-700 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showNewShippingPicker ? 'Choose Saved Address' : 'Add New Address'}</span>
                  </button>
                )}
              </div>

              {/* Saved Shipping Addresses Selector */}
              {savedAddresses.length > 0 && !showNewShippingPicker ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3">
                    {savedAddresses.map((addr) => (
                      <AddressCard
                        key={addr.id}
                        address={addr}
                        selectionMode
                        isSelected={selectedShippingAddressId === addr.id}
                        onSelect={() => persistSelectedAddressId(addr.id)}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      userToggledShippingPickerRef.current = true;
                      setNewShippingAddress({
                        name: user?.name || '',
                        phone: user?.phone || '',
                        house_flat: '',
                        street_area: '',
                        landmark: '',
                        city: 'Delhi',
                        state: 'Delhi',
                        pincode: '',
                        country: 'India',
                        latitude: null,
                        longitude: null,
                        address_type: 'shipping',
                      });
                      setShowNewShippingPicker(true);
                    }}
                    className="w-full py-2.5 rounded-xl border border-dashed border-gray-300 text-xs font-bold text-gray-600 hover:text-navy-950 hover:border-gray-400 transition flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 text-brand-600" />
                    <span>Add New Delivery Address</span>
                  </button>
                </div>
              ) : (
                /* Address Picker for Shipping */
                <div className="space-y-4">
                  <GoogleMapsAddressPicker
                    initialAddress={newShippingAddress}
                    onAddressChange={(updated) => setNewShippingAddress(updated)}
                    addressType="shipping"
                    requireLocation
                  />

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs pt-1">
                    <input
                      type="checkbox"
                      checked={saveShippingToProfile}
                      onChange={(e) => setSaveShippingToProfile(e.target.checked)}
                      className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                    />
                    <span className="font-medium text-gray-700">
                      Save this address for future orders
                    </span>
                  </label>

                  {addressError.shipping && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{addressError.shipping}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleSaveNewAddress}
                      disabled={savingAddressType === 'shipping'}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{savingAddressType === 'shipping' ? 'Saving Address...' : 'Save & Use This Address'}</span>
                    </button>

                    {savedAddresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddressError({});
                          setShowNewShippingPicker(false);
                        }}
                        className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}

              {serviceability && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    serviceability.loading
                      ? 'bg-gray-50 border-gray-200 text-gray-600'
                      : serviceability.serviceable
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {serviceability.loading
                      ? `Checking delivery availability for ${serviceability.pincode}...`
                      : serviceability.serviceable
                      ? `Delivery available to ${serviceability.pincode}${
                          serviceability.fastestEtd ? ` • Est. by ${serviceability.fastestEtd}` : ''
                        }${serviceability.codAvailable ? ' • COD & Prepaid' : ' • Prepaid only'}`
                      : serviceability.remarks ||
                        `PIN ${serviceability.pincode} may have limited courier availability.`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column (5 cols): Order Items, Payment Methods, Confirm Button */}
          <div className="lg:col-span-5 space-y-6">
            {/* Order Items & Summary */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
              <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider border-b border-gray-100 pb-3">
                ORDER ITEMS ({items.length} ITEMS)
              </h2>

              <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={`${item.product.id}-${item.selectedSize}`} className="py-3 flex items-center gap-3">
                    <div className="w-14 h-14 bg-gray-50 rounded-xl relative overflow-hidden border border-gray-100 shrink-0">
                      <Image src={item.product.images[0]} alt={item.product.name} fill className="object-contain p-1" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-navy-950 truncate">{item.product.name}</h4>
                      <p className="text-[11px] text-gray-500">
                        Size: {item.selectedSize} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs font-black text-navy-950">
                      ₹{getProductPriceForSize(item.product, item.selectedSize) * item.quantity}
                    </span>
                  </div>
                ))}
              </div>

              {/* Promo code field */}
              <div className="pt-2 border-t border-gray-100">
                {appliedPromo ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-bold">
                      <div className="flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span>
                          {appliedPromo.code}:{' '}
                          {discountAmount > 0
                            ? `-₹${discountAmount} OFF${shippingDetails.freeShippingByPromo ? ' + FREE SHIPPING' : ''}`
                            : shippingDetails.freeShippingByPromo
                            ? 'FREE SHIPPING APPLIED'
                            : '₹0'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={removePromoCode}
                        className="text-gray-400 hover:text-red-500 font-bold px-1"
                      >
                        ×
                      </button>
                    </div>
                    {shippingDetails.promoMissingTargetProduct && (
                      <p className="text-[10px] text-amber-700 font-bold bg-amber-50 px-2 py-1 rounded border border-amber-200">
                        ⚠️ Free shipping on {appliedPromo.code} only applies when the eligible product is in your cart.
                      </p>
                    )}
                    {appliedPromo.minOrderValue > 0 && subtotal < appliedPromo.minOrderValue && (
                      <p className="text-[10px] text-amber-700 font-bold bg-amber-50 px-2 py-1 rounded border border-amber-200">
                        ⚠️ Min. order of ₹{appliedPromo.minOrderValue} required for this coupon.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="PROMO CODE"
                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-bold uppercase tracking-wider focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                      >
                        Apply
                      </button>
                    </div>
                    {promoMsg && (
                      <p className={`text-[10px] font-semibold ${promoMsg.success ? 'text-emerald-600' : 'text-red-500'}`}>
                        {promoMsg.text}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2 pt-3 border-t border-gray-100 text-xs">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-bold text-gray-900">₹{subtotal}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Promo Discount ({appliedPromo?.code})</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>Standard Shipping</span>
                  <span className={`font-bold ${shippingCost === 0 ? 'text-emerald-600' : 'text-navy-950'}`}>
                    {shippingCost === 0 ? 'FREE' : `₹${shippingCost}`}
                  </span>
                </div>
                <div className="flex justify-between text-base font-black text-navy-950 pt-2 border-t border-gray-100">
                  <span>Total Amount</span>
                  <span>₹{finalTotal}</span>
                </div>
              </div>
            </div>

            {/* Step 2: Payment Methods */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                  2. Select Payment Method
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'razorpay',
                    label: 'Pay Online (Razorpay)',
                    desc: 'Cards, UPI (GPay / PhonePe), NetBanking & Wallets via Razorpay',
                  },
                  {
                    id: 'cod',
                    label: 'Cash on Delivery (COD)',
                    desc: 'Pay in cash upon doorstep school package delivery',
                  },
                ].map((pm: { id: string; label: string; desc: string }) => (
                  <label
                    key={pm.id}
                    className={`flex items-start gap-2.5 p-3.5 rounded-xl border select-none transition cursor-pointer ${
                      paymentMethod === pm.id
                        ? 'border-brand-600 bg-brand-50/40 shadow-sm'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === pm.id}
                      onChange={() => setPaymentMethod(pm.id as 'razorpay' | 'cod')}
                      className="text-brand-600 focus:ring-brand-500 w-4 h-4 mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-navy-950 block">{pm.label}</span>
                      <span className="text-[11px] text-gray-500 leading-tight block">{pm.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Submit Order Button */}
            <button
              type="submit"
              disabled={Boolean(submitting || (user && !isVerified))}
              className="w-full bg-brand-600 hover:bg-brand-500 active:scale-[0.99] text-white font-extrabold text-sm py-4 px-6 rounded-2xl shadow-xl hover:shadow-brand-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>
                {submitting
                  ? submittingPhase || 'Processing...'
                  : paymentMethod === 'razorpay'
                  ? `Pay ₹${finalTotal} via Razorpay`
                  : `Confirm COD Order (₹${finalTotal})`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-center text-[11px] text-gray-500 leading-relaxed">
              By placing this order, you agree to our{' '}
              <Link href="/policies/shipping" className="font-bold text-navy-950 underline underline-offset-2 hover:text-brand-600">
                Shipping Policy
              </Link>
              ,{' '}
              <Link href="/policies/refund" className="font-bold text-navy-950 underline underline-offset-2 hover:text-brand-600">
                7-Day Exchange Policy
              </Link>
              ,{' '}
              <Link href="/policies/cancellation" className="font-bold text-navy-950 underline underline-offset-2 hover:text-brand-600">
                Cancellation Policy
              </Link>{' '}
              &amp;{' '}
              <Link href="/policies/terms" className="font-bold text-navy-950 underline underline-offset-2 hover:text-brand-600">
                Terms
              </Link>
              .
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
