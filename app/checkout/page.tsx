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
  addOrderTrackingUpdate,
  getCustomerAddresses,
  saveCustomerAddress,
  CustomerAddress,
  Order,
} from '@/services/api';
import type { DelhiveryServiceabilityResult } from '@/lib/delhiveryTypes';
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
  const [selectedBillingAddressId, setSelectedBillingAddressId] = useState<string>('');
  const [showNewShippingPicker, setShowNewShippingPicker] = useState(false);
  const [showNewBillingPicker, setShowNewBillingPicker] = useState(false);
  const userToggledShippingPickerRef = useRef(false);

  // Address Forms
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
    address_type: 'shipping',
  });

  const [newBillingAddress, setNewBillingAddress] = useState<Partial<CustomerAddress>>({
    name: '',
    phone: '',
    house_flat: '',
    street_area: '',
    landmark: '',
    city: 'Delhi',
    state: 'Delhi',
    pincode: '',
    country: 'India',
    address_type: 'billing',
  });

  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [saveShippingToProfile, setSaveShippingToProfile] = useState(true);
  const [saveBillingToProfile, setSaveBillingToProfile] = useState(true);
  const [savingAddressType, setSavingAddressType] = useState<'shipping' | 'billing' | null>(null);
  const [addressError, setAddressError] = useState<{ shipping?: string; billing?: string }>({});

  // Payment & Promo
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [promoInput, setPromoInput] = useState('');
  const [promoMsg, setPromoMsg] = useState<{ text: string; success: boolean } | null>(null);

  // Order Submission State
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placedOrderDetails, setPlacedOrderDetails] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittingPhase, setSubmittingPhase] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  // Delhivery Live Pincode Serviceability
  const [delhiveryServiceability, setDelhiveryServiceability] =
    useState<DelhiveryServiceabilityResult | null>(null);
  const [checkingServiceability, setCheckingServiceability] = useState(false);

  const activeShippingPincode = React.useMemo(() => {
    const raw =
      !showNewShippingPicker && selectedShippingAddressId
        ? savedAddresses.find((a) => a.id === selectedShippingAddressId)?.pincode
        : newShippingAddress.pincode;
    return String(raw || '').replace(/\D/g, '').slice(0, 6);
  }, [showNewShippingPicker, selectedShippingAddressId, savedAddresses, newShippingAddress.pincode]);

  useEffect(() => {
    if (!/^\d{6}$/.test(activeShippingPincode)) {
      setDelhiveryServiceability(null);
      return;
    }
    let cancelled = false;
    setCheckingServiceability(true);
    fetch(`/api/delhivery/serviceability?pincode=${encodeURIComponent(activeShippingPincode)}`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          setDelhiveryServiceability(json.data);
          if (json.data.serviceable && !json.data.cod && paymentMethod === 'cod') {
            setPaymentMethod('razorpay');
          }
        }
      })
      .catch(() => {
        if (!cancelled) setDelhiveryServiceability(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingServiceability(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeShippingPincode]); // eslint-disable-line react-hooks/exhaustive-deps

  const tryAutoManifestDelhivery = async (order: Order): Promise<Order> => {
    try {
      const cfgRes = await fetch('/api/delhivery/settings');
      const cfgJson = await cfgRes.json();
      if (!cfgJson?.success || !cfgJson?.data?.enabled || !cfgJson?.data?.autoManifestOnOrder) {
        return order;
      }

      const totalQty = order.items?.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0) || 1;
      const itemsSummary =
        order.items?.map((i) => `${i.name} (${i.selectedSize}) x${i.quantity}`).join(', ') ||
        'KOSKOOL School Footwear';

      const shipRes = await fetch('/api/delhivery/shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.order_number,
          customerName: order.customer_name,
          customerPhone: order.customer_phone,
          deliveryAddress: order.delivery_address,
          city: order.city,
          state: order.state,
          pincode: order.pincode,
          paymentMethod: order.payment_method === 'cod' ? 'COD' : 'Pre-paid',
          totalAmount: order.total_amount,
          itemsSummary,
          quantity: totalQty,
        }),
      });
      const shipJson = await shipRes.json();
      if (shipRes.ok && shipJson?.success && shipJson?.data?.waybill) {
        const awb = String(shipJson.data.waybill);
        const note = `Auto-manifested with Delhivery One. AWB: ${awb}`;
        await addOrderTrackingUpdate(order.id, {
          status: 'Processing',
          courier_name: 'Delhivery One',
          tracking_id: awb,
          notes: note,
        });
        return {
          ...order,
          status: 'Processing',
          courier_name: 'Delhivery One',
          tracking_id: awb,
          tracking_notes: note,
        };
      }
    } catch {
      // Non-blocking: admin can still manifest manually in /admin/orders
    }
    return order;
  };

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

  // Load Saved Addresses (locally for guest or Supabase for logged in)
  const userId = user?.id || 'guest';
  useEffect(() => {
    let cancelled = false;
    async function loadAddresses() {
      setLoadingAddresses(true);
      try {
        const addresses = await getCustomerAddresses(userId);
        if (cancelled) return;

        if (addresses && addresses.length > 0) {
          setSavedAddresses(addresses);
          const defaultAddr = addresses.find((a) => a.is_default) || addresses[0];
          setSelectedShippingAddressId((prev) => prev || defaultAddr.id);
          setSelectedBillingAddressId((prev) => prev || defaultAddr.id);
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
  }, [userId]);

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

  // Autofill name and phone from profile when logged in
  useEffect(() => {
    if (user) {
      setNewShippingAddress((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        phone: prev.phone || user.phone || '',
      }));
      setNewBillingAddress((prev) => ({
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

  const handleSaveNewAddress = async (kind: 'shipping' | 'billing') => {
    const draft = kind === 'shipping' ? newShippingAddress : newBillingAddress;
    const recipientName = (draft.name || user?.name || guestName || '').trim();
    const recipientPhone = (draft.phone || user?.phone || guestPhone || '').trim();
    const streetArea = (draft.street_area || '').trim();
    const city = (draft.city || '').trim();
    const state = (draft.state || '').trim();
    const pincode = (draft.pincode || '').trim();

    if (!recipientName || !recipientPhone || !streetArea || !city || !state || !pincode) {
      setAddressError((prev) => ({
        ...prev,
        [kind]: 'Please fill out Full Name, Phone Number, Street / Area, City, State, and PIN Code.',
      }));
      return;
    }

    setAddressError((prev) => ({ ...prev, [kind]: undefined }));
    setSavingAddressType(kind);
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
        address_type: kind,
        is_default: savedAddresses.length === 0,
      });

      const updated = await getCustomerAddresses(targetUserId);
      setSavedAddresses(updated.length > 0 ? updated : [result.address]);

      const blankDraft: Partial<CustomerAddress> = {
        name: user?.name || guestName || '',
        phone: user?.phone || guestPhone || '',
        house_flat: '',
        street_area: '',
        landmark: '',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '',
        country: 'India',
        address_type: kind,
      };

      if (kind === 'shipping') {
        setSelectedShippingAddressId(result.address.id);
        setShowNewShippingPicker(false);
        setNewShippingAddress(blankDraft);
      } else {
        setSelectedBillingAddressId(result.address.id);
        setShowNewBillingPicker(false);
        setNewBillingAddress(blankDraft);
      }
    } catch {
      setAddressError((prev) => ({
        ...prev,
        [kind]: 'Failed to save address. Please try again.',
      }));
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

    // Resolve selected saved addresses first so their contact info can be used as fallback
    const selectedShippingAddress =
      !showNewShippingPicker && selectedShippingAddressId
        ? savedAddresses.find((a) => a.id === selectedShippingAddressId)
        : undefined;
    const selectedBillingAddress =
      !billingSameAsShipping && !showNewBillingPicker && selectedBillingAddressId
        ? savedAddresses.find((a) => a.id === selectedBillingAddressId)
        : undefined;

    // Determine final customer details
    const finalCustomerName = (
      user?.name ||
      guestName ||
      selectedShippingAddress?.name ||
      newShippingAddress.name ||
      selectedBillingAddress?.name ||
      newBillingAddress.name ||
      ''
    ).trim();
    const finalCustomerPhone = (
      user?.phone ||
      guestPhone ||
      selectedShippingAddress?.phone ||
      newShippingAddress.phone ||
      selectedBillingAddress?.phone ||
      newBillingAddress.phone ||
      ''
    ).trim();
    const finalCustomerEmail = (user?.email || guestEmail || '').trim();

    if (!finalCustomerName) {
      setSubmitError('Please enter your full name in the customer information section.');
      return;
    }
    if (!finalCustomerPhone) {
      setSubmitError('Please enter a valid phone number for shipping & delivery notifications.');
      return;
    }
    if (!finalCustomerEmail) {
      setSubmitError('Please enter an email address for order confirmation and receipts.');
      return;
    }

    // Email verification check for logged-in accounts
    if (user && !isVerified) {
      setSubmitError(
        'Email verification is required for registered accounts. Please click the link sent to ' +
          user.email +
          ' to verify your account.'
      );
      return;
    }

    // Resolve Shipping Address Snapshot
    let shippingSnapshot: CustomerAddress | any;
    if (!showNewShippingPicker && selectedShippingAddressId) {
      shippingSnapshot = savedAddresses.find((a) => a.id === selectedShippingAddressId);
    }

    if (!shippingSnapshot) {
      // Validate new shipping fields
      if (!newShippingAddress.street_area || !newShippingAddress.pincode) {
        setSubmitError('Please complete all required delivery address fields (Street / Area and PIN Code).');
        return;
      }

      shippingSnapshot = {
        id: `addr-${Date.now()}`,
        user_id: user ? user.id : 'guest',
        address_type: 'shipping',
        name: newShippingAddress.name || finalCustomerName,
        phone: newShippingAddress.phone || finalCustomerPhone,
        house_flat: newShippingAddress.house_flat || '',
        street_area: newShippingAddress.street_area,
        landmark: newShippingAddress.landmark || '',
        city: newShippingAddress.city || 'Delhi',
        state: newShippingAddress.state || 'Delhi',
        pincode: newShippingAddress.pincode,
        country: newShippingAddress.country || 'India',
        latitude: newShippingAddress.latitude || null,
        longitude: newShippingAddress.longitude || null,
        is_default: savedAddresses.length === 0,
      };

      // Save to profile (locally if guest, Supabase if logged in)
      if (saveShippingToProfile) {
        saveCustomerAddress(user ? user.id : 'guest', shippingSnapshot).catch(() => {});
      }
    }

    // Resolve Billing Address Snapshot
    let billingSnapshot: CustomerAddress | any;
    if (billingSameAsShipping) {
      billingSnapshot = { ...shippingSnapshot, address_type: 'billing' };
    } else {
      if (!showNewBillingPicker && selectedBillingAddressId) {
        billingSnapshot = savedAddresses.find((a) => a.id === selectedBillingAddressId);
      }
      if (!billingSnapshot) {
        if (!newBillingAddress.street_area || !newBillingAddress.pincode) {
          setSubmitError('Please complete all required billing address fields.');
          return;
        }

        billingSnapshot = {
          id: `addr-${Date.now()}-bill`,
          user_id: user ? user.id : 'guest',
          address_type: 'billing',
          name: newBillingAddress.name || finalCustomerName,
          phone: newBillingAddress.phone || finalCustomerPhone,
          house_flat: newBillingAddress.house_flat || '',
          street_area: newBillingAddress.street_area,
          landmark: newBillingAddress.landmark || '',
          city: newBillingAddress.city || 'Delhi',
          state: newBillingAddress.state || 'Delhi',
          pincode: newBillingAddress.pincode,
          country: newBillingAddress.country || 'India',
          latitude: newBillingAddress.latitude || null,
          longitude: newBillingAddress.longitude || null,
          is_default: false,
        };

        if (saveBillingToProfile) {
          saveCustomerAddress(user ? user.id : 'guest', billingSnapshot).catch(() => {});
        }
      }
    }

    if (items.length === 0) {
      setSubmitError('Your cart is empty. Please add products before checking out.');
      return;
    }

    setSubmitting(true);
    setSubmittingPhase(
      paymentMethod === 'razorpay'
        ? 'Initiating secure Razorpay checkout...'
        : 'Creating Order in Supabase...'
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
        });
        const finalOrder = await tryAutoManifestDelhivery(res.order);
        setPlacedOrderDetails(finalOrder);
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
            customer_email: finalCustomerEmail,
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
          email: finalCustomerEmail,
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
              razorpay_order_id: rzpResponse.razorpay_order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
            });

            const finalOrder = await tryAutoManifestDelhivery(res.order);
            setPlacedOrderDetails(finalOrder);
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
              <span className="text-gray-500">Payment Method:</span>
              <span className="font-bold uppercase text-navy-950">
                {placedOrderDetails.payment_method === 'cod'
                  ? 'Cash on Delivery (COD)'
                  : placedOrderDetails.payment_method === 'razorpay'
                  ? 'Razorpay Online (Paid)'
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

            {placedOrderDetails.tracking_id && (
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500">Delhivery AWB / Tracking:</span>
                <span className="font-mono font-bold text-brand-600">
                  {placedOrderDetails.tracking_id}
                </span>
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
            A confirmation receipt has been sent to <strong>{placedOrderDetails.customer_email}</strong>. Dispatches occur from Sector 2, Bawana Industrial Area, Delhi within 24 hours.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Link
              href={`/track-order?orderId=${placedOrderDetails.order_number}`}
              className="inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold py-3.5 px-6 rounded-xl shadow transition"
            >
              <Truck className="w-4 h-4" />
              <span>Track Dispatch</span>
            </Link>

            <Link
              href="/account"
              className="inline-flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-navy-950 text-xs font-bold py-3.5 px-6 rounded-xl transition"
            >
              View in My Orders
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
            <h1 className="text-xl font-black text-navy-950">Sign In Required for Checkout</h1>
            <p className="text-xs text-gray-600 leading-relaxed">
              Please sign in or create an account to enter your shipping &amp; billing details and place your order.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="flex-1 bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold py-3.5 px-6 rounded-xl shadow transition"
            >
              Sign In / Register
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
                  <strong className="text-red-950 block text-sm">Email Verification Required</strong>
                  <p className="text-red-700">
                    A confirmation link was sent to <strong>{user.email}</strong>. As per order security policies, you must verify your email before placing an order.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendingEmail}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shrink-0 transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{resendingEmail ? 'Sending...' : 'Resend Email'}</span>
              </button>
            </div>
            {resendStatus && (
              <p className="text-[11px] font-bold text-red-900 bg-red-100 p-2 rounded-lg">
                {resendStatus}
              </p>
            )}
          </div>
        ) : null}

        {submitError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (7 cols): Step 1, 2, 3 */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Customer Info */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                  1. Customer Information
                </h2>
                {!user && (
                  <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Saved Locally on Device</span>
                  </span>
                )}
              </div>

              {user ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-gray-500 block text-[11px]">Account Name</span>
                    <span className="font-bold text-navy-950 text-sm">{user.name || 'Valued Customer'}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">Email for Order Updates</span>
                    <span className="font-bold text-navy-950 text-sm">{user.email}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] text-gray-500">
                    Your personal information is saved locally on your browser. Enter your details to receive delivery updates.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={guestName}
                        onChange={(e) => handleGuestFieldChange('name', e.target.value)}
                        placeholder="Parent / Student name"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 focus:border-brand-600 focus:ring-1 focus:ring-brand-600 outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        Phone Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={guestPhone}
                        onChange={(e) => handleGuestFieldChange('phone', e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 focus:border-brand-600 focus:ring-1 focus:ring-brand-600 outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={guestEmail}
                        onChange={(e) => handleGuestFieldChange('email', e.target.value)}
                        placeholder="parent@example.com"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 focus:border-brand-600 focus:ring-1 focus:ring-brand-600 outline-none"
                        required
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Shipping Address */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <div>
                  <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                    2. Shipping Address
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Where should we deliver your uniform and school supplies?
                  </p>
                </div>

                {savedAddresses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      userToggledShippingPickerRef.current = true;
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
                        onSelect={() => setSelectedShippingAddressId(addr.id)}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      userToggledShippingPickerRef.current = true;
                      setShowNewShippingPicker(true);
                    }}
                    className="w-full py-2.5 rounded-xl border border-dashed border-gray-300 text-xs font-bold text-gray-600 hover:text-navy-950 hover:border-gray-400 transition flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 text-brand-600" />
                    <span>Deliver to a New Address with Google Maps Location</span>
                  </button>
                </div>
              ) : (
                /* Google Maps Address Picker for Shipping */
                <div className="space-y-4">
                  <GoogleMapsAddressPicker
                    initialAddress={newShippingAddress}
                    onAddressChange={(updated) => setNewShippingAddress(updated)}
                    addressType="shipping"
                  />

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs pt-1">
                    <input
                      type="checkbox"
                      checked={saveShippingToProfile}
                      onChange={(e) => setSaveShippingToProfile(e.target.checked)}
                      className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                    />
                    <span className="font-medium text-gray-700">
                      Save this shipping address {user ? 'to my profile (Cloud)' : 'locally on this device'} for future orders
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
                      onClick={() => handleSaveNewAddress('shipping')}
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
                          setAddressError((prev) => ({ ...prev, shipping: undefined }));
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

              {/* Live Delhivery One Pincode Serviceability Check */}
              {/^\d{6}$/.test(activeShippingPincode) && (
                <div className="pt-1">
                  {checkingServiceability ? (
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-600 flex items-center gap-2">
                      <div className="w-3.5 h-3.5 border-2 border-navy-950 border-t-transparent rounded-full animate-spin" />
                      <span>Checking Delhivery Express delivery availability for PIN {activeShippingPincode}...</span>
                    </div>
                  ) : delhiveryServiceability ? (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                        delhiveryServiceability.serviceable
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Truck
                          className={`w-4 h-4 shrink-0 ${
                            delhiveryServiceability.serviceable ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        />
                        <span>
                          {delhiveryServiceability.serviceable ? (
                            <>
                              <strong>Delhivery Express Serviceable</strong> • PIN {delhiveryServiceability.pincode}
                              {delhiveryServiceability.district ? ` (${delhiveryServiceability.district})` : ''}
                              {delhiveryServiceability.isOda ? ' • Out of Delivery Area (ODA)' : ''}
                            </>
                          ) : (
                            <>
                              <strong>PIN {delhiveryServiceability.pincode}:</strong> Currently outside standard Delhivery network (will dispatch via alternate courier).
                            </>
                          )}
                        </span>
                      </div>
                      {delhiveryServiceability.serviceable && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white border border-emerald-200 shrink-0">
                          {delhiveryServiceability.cod ? 'Prepaid + COD' : 'Prepaid Only'}
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Step 3: Billing Address */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                  3. Billing Address
                </h2>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs p-3.5 bg-gray-50 border border-gray-200 rounded-xl">
                <input
                  type="checkbox"
                  checked={billingSameAsShipping}
                  onChange={(e) => setBillingSameAsShipping(e.target.checked)}
                  className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                />
                <span className="font-bold text-navy-950">
                  Billing address same as shipping address
                </span>
              </label>

              {!billingSameAsShipping && (
                <div className="pt-2 space-y-4 animate-fadeIn">
                  {savedAddresses.length > 0 && !showNewBillingPicker ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-3">
                        {savedAddresses.map((addr) => (
                          <AddressCard
                            key={addr.id}
                            address={addr}
                            selectionMode
                            isSelected={selectedBillingAddressId === addr.id}
                            onSelect={() => setSelectedBillingAddressId(addr.id)}
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowNewBillingPicker(true)}
                        className="w-full py-2.5 rounded-xl border border-dashed border-gray-300 text-xs font-bold text-gray-600 hover:text-navy-950 flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4 text-brand-600" />
                        <span>Enter Different Billing Address</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <GoogleMapsAddressPicker
                        initialAddress={newBillingAddress}
                        onAddressChange={(updated) => setNewBillingAddress(updated)}
                        addressType="billing"
                      />

                      <label className="flex items-center gap-2 cursor-pointer select-none text-xs pt-1">
                        <input
                          type="checkbox"
                          checked={saveBillingToProfile}
                          onChange={(e) => setSaveBillingToProfile(e.target.checked)}
                          className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                        />
                        <span className="font-medium text-gray-700">
                          Save this billing address {user ? 'to my profile (Cloud)' : 'locally on this device'}
                        </span>
                      </label>

                      {addressError.billing && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{addressError.billing}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSaveNewAddress('billing')}
                          disabled={savingAddressType === 'billing'}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{savingAddressType === 'billing' ? 'Saving Address...' : 'Save & Use This Address'}</span>
                        </button>

                        {savedAddresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAddressError((prev) => ({ ...prev, billing: undefined }));
                              setShowNewBillingPicker(false);
                            }}
                            className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}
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

            {/* Step 4: Payment Methods */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <h2 className="text-sm font-black text-navy-950 uppercase tracking-wider">
                  4. Select Payment Method
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" />
                  <span>100% Secure</span>
                </span>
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
                    desc:
                      delhiveryServiceability &&
                      delhiveryServiceability.serviceable &&
                      !delhiveryServiceability.cod
                        ? 'COD is not available for this PIN code via Delhivery — please pay online'
                        : 'Pay in cash upon doorstep school package delivery',
                    disabled: Boolean(
                      delhiveryServiceability &&
                        delhiveryServiceability.serviceable &&
                        !delhiveryServiceability.cod
                    ),
                  },
                ].map((pm: { id: string; label: string; desc: string; disabled?: boolean }) => (
                  <label
                    key={pm.id}
                    className={`flex items-start gap-2.5 p-3.5 rounded-xl border select-none transition ${
                      pm.disabled
                        ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                        : paymentMethod === pm.id
                        ? 'border-brand-600 bg-brand-50/40 shadow-sm cursor-pointer'
                        : 'border-gray-200 hover:border-gray-300 bg-white cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={pm.disabled}
                      checked={paymentMethod === pm.id}
                      onChange={() => !pm.disabled && setPaymentMethod(pm.id as 'razorpay' | 'cod')}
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
          </div>
        </form>
      </div>
    </div>
  );
}
