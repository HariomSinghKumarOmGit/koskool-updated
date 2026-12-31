'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ShieldCheck,
  Truck,
  RotateCcw,
  HelpCircle,
  FileText,
  ChevronRight,
  Ban,
  MapPin,
} from 'lucide-react';

const POLICY_TABS = [
  { key: 'shipping', label: 'Shipping & Delivery' },
  { key: 'refund', label: 'Returns & Size Exchange' },
  { key: 'cancellation', label: 'Cancellation' },
  { key: 'privacy', label: 'Privacy Policy' },
  { key: 'terms', label: 'Terms & Conditions' },
  { key: 'faqs', label: 'FAQs' },
];

export default function PolicyPage() {
  const params = useParams();
  const policy = (params?.policy as string) || 'shipping';

  const policyContent: Record<string, { title: string; subtitle: string; icon: any; content: React.ReactNode }> = {
    shipping: {
      title: 'Shipping & Delivery Policy',
      subtitle: 'Automated Shiprocket dispatch, real-time hub tracking & doorstep delivery across India.',
      icon: Truck,
      content: (
        <div className="space-y-4 text-xs text-gray-700 leading-relaxed">
          <p>
            At <strong>KOSKOOL</strong>, every order is dispatched directly from our manufacturing hub in{' '}
            <strong>Sector 2, Bawana Industrial Area, North West Delhi (110039)</strong> through our automated{' '}
            <strong>Shiprocket</strong> courier network (including Xpressbees, Delhivery, Blue Dart, DTDC, and other verified partners).
          </p>

          <h4 className="font-bold text-sm text-navy-950 pt-2">Automated Dispatch &amp; AWB Assignment</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Orders placed online (Razorpay Prepaid) or via Cash on Delivery (COD) are automatically sent to our courier system for pickup and Air Waybill (AWB) generation.</li>
            <li>You receive an instant Order Reference ID (e.g. <code>KS-XXXXXX</code>) and courier AWB number once assigned.</li>
            <li>Standard dispatch happens within <strong>24 business hours</strong> (Monday–Saturday, excluding public holidays).</li>
          </ul>

          <h4 className="font-bold text-sm text-navy-950 pt-2">Estimated Delivery Timelines</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Delhi NCR:</strong> 1 to 2 business days.</li>
            <li><strong>Metro Cities (Mumbai, Bengaluru, Kolkata, Chennai, Hyderabad, Pune):</strong> 2 to 4 business days.</li>
            <li><strong>Rest of India &amp; Remote Districts:</strong> 4 to 6 business days.</li>
          </ul>

          <h4 className="font-bold text-sm text-navy-950 pt-2">Shipping Charges &amp; Promo Codes</h4>
          <p>
            Orders valued at <strong>₹500 and above</strong> qualify for <strong>FREE Delivery</strong> anywhere in India. For orders below ₹500, a flat delivery charge of <strong>₹100</strong> applies (unless overridden for a specific product or waived by a valid promo code). All eligible promo discounts are applied automatically on your invoice and COD collection amount.
          </p>

          <h4 className="font-bold text-sm text-navy-950 pt-2">Live Parcel Location Tracking</h4>
          <p>
            Track your shipment&apos;s real-time hub location, scan timestamps, and estimated delivery date anytime using your Order ID or AWB number on our{' '}
            <Link href="/track-order" className="font-bold text-brand-600 underline underline-offset-2 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              Live Track Order page
            </Link>{' '}
            or inside <strong>My Account → Shipment Tracking</strong>.
          </p>

          <h4 className="font-bold text-sm text-navy-950 pt-2">Cash on Delivery (COD) &amp; Delivery Attempts</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Courier partners typically make up to <strong>3 delivery attempts</strong> for doorstep handover.</li>
            <li>Please ensure your registered mobile number is reachable for OTP/courier coordination.</li>
            <li>If an address is undeliverable or refused repeatedly, the parcel may be returned to our Bawana origin facility (RTO).</li>
          </ul>
        </div>
      ),
    },
    refund: {
      title: 'Return & Size Replacement Policy',
      subtitle: 'Hassle-free 7-day size exchanges for growing school feet.',
      icon: RotateCcw,
      content: (
        <div className="space-y-4 text-xs text-gray-700 leading-relaxed">
          <p>
            We know children’s feet grow rapidly. If the size ordered does not fit perfectly, you can request a size replacement or eligible return within <strong>7 days</strong> of delivery.
          </p>
          <h4 className="font-bold text-sm text-navy-950 pt-2">Conditions for Return &amp; Exchange</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Shoes must be unworn outdoors with original tags, box, and packaging intact.</li>
            <li>Size exchanges are processed free of charge for the first replacement.</li>
            <li>Reverse pickup is arranged through our Shiprocket courier partners where serviceable.</li>
            <li>Refunds for eligible prepaid returns are credited back to the original payment source (via Razorpay) within <strong>3–5 working days</strong> after quality check.</li>
          </ul>
          <p>
            To initiate a replacement or return, message our support team on WhatsApp at <strong>+91 8130458265</strong> or email <strong>Koskoolshoes@gmail.com</strong> with your Order ID.
          </p>
        </div>
      ),
    },
    cancellation: {
      title: 'Order Cancellation Policy',
      subtitle: 'Clear guidelines for cancelling COD or prepaid orders before dispatch.',
      icon: Ban,
      content: (
        <div className="space-y-4 text-xs text-gray-700 leading-relaxed">
          <p>
            You may request an order cancellation before the parcel is picked up by the courier partner from our Bawana facility.
          </p>
          <h4 className="font-bold text-sm text-navy-950 pt-2">Before Courier Pickup</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Share your Order ID (e.g. <code>KS-XXXXXX</code>) on WhatsApp at <strong>+91 8130458265</strong> or email <strong>Koskoolshoes@gmail.com</strong> as early as possible.</li>
            <li>If your order has not been handed over to the courier, we will cancel both your KOSKOOL order and the corresponding Shiprocket shipment immediately.</li>
            <li>For prepaid (Razorpay) orders, the full refund is initiated within <strong>24–48 hours</strong> and reflects in your source account in 3–5 business days.</li>
          </ul>
          <h4 className="font-bold text-sm text-navy-950 pt-2">After Dispatch / In Transit</h4>
          <p>
            Once a parcel is picked up and in transit, cancellation may not be possible mid-route. You may request an exchange or return within 7 days of delivery under our{' '}
            <Link href="/policies/refund" className="font-bold text-brand-600 underline underline-offset-2">
              Return &amp; Size Replacement Policy
            </Link>
            .
          </p>
        </div>
      ),
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How KOSKOOL protects student and parent data.',
      icon: ShieldCheck,
      content: (
        <div className="space-y-4 text-xs text-gray-700 leading-relaxed">
          <p>
            KOSKOOL respects customer privacy and maintains strict industry-standard 256-bit SSL encryption. We collect customer names, shipping addresses, phone numbers, and email addresses strictly for order fulfillment, courier delivery, and customer support.
          </p>
          <h4 className="font-bold text-sm text-navy-950 pt-2">Courier &amp; Delivery Data Sharing</h4>
          <p>
            To deliver your orders automatically and provide real-time parcel tracking, necessary fulfillment details (recipient name, phone number, delivery address, PIN code, and order value/COD amount) are shared securely with <strong>Shiprocket</strong> and its assigned courier partners solely for shipping and tracking purposes.
          </p>
          <p>
            We do <strong>NOT</strong> sell, lease, or share customer contact details with third-party advertisers. All online payments occur through PCI-DSS compliant payment gateways (<strong>Razorpay</strong>).
          </p>
        </div>
      ),
    },
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Customer guidelines for orders, warranty, and brand purchases.',
      icon: FileText,
      content: (
        <div className="space-y-4 text-xs text-gray-700 leading-relaxed">
          <p>
            By purchasing through <strong>KOSKOOL</strong>, you agree to these terms of service. All footwear and products are manufactured under strict uniform and durability standards.
          </p>
          <p>
            Order totals, applicable promo code discounts, and shipping fees shown at checkout match the final invoice and COD collection amount communicated to our courier partners.
          </p>
          <p>
            All intellectual property, photography, and brand materials belonging to KOSKOOL Shoes (Factory: Sector 2, Bawana Industrial Area, Delhi. Owner: Vipul Singla) are protected under Indian law.
          </p>
        </div>
      ),
    },
    faqs: {
      title: 'Frequently Asked Questions (FAQs)',
      subtitle: 'Common questions from parents about school shoes, tracking & delivery.',
      icon: HelpCircle,
      content: (
        <div className="space-y-4 text-xs text-gray-700 leading-relaxed">
          <div>
            <h4 className="font-bold text-sm text-navy-950">Q: How can I track my parcel&apos;s live location?</h4>
            <p className="mt-0.5">
              Visit our{' '}
              <Link href="/track-order" className="font-bold text-brand-600 underline underline-offset-2">
                Track Order page
              </Link>{' '}
              or open <strong>My Account → Shipment Tracking</strong> and enter your Order ID or AWB number to see real-time courier hub locations and estimated delivery dates.
            </p>
          </div>
          <div>
            <h4 className="font-bold text-sm text-navy-950">Q: Are KOSKOOL shoes approved for CBSE and ICSE schools?</h4>
            <p className="mt-0.5">Yes! Our solid black formal shoes (derby, velcro, and Mary Jane) and pure white PT sports shoes meet standard uniform codes for morning assembly and drill inspection.</p>
          </div>
          <div>
            <h4 className="font-bold text-sm text-navy-950">Q: How do I know which shoe size to buy for my child?</h4>
            <p className="mt-0.5">Please check our Size Chart on any product page. Measure your child’s foot length in centimeters and match it to our UK/India size guide.</p>
          </div>
          <div>
            <h4 className="font-bold text-sm text-navy-950">Q: Can I place bulk orders for school institutions?</h4>
            <p className="mt-0.5">Yes, we provide institutional pricing for school management and bulk uniform suppliers. Contact Vipul Singla directly at +91 8130458265.</p>
          </div>
        </div>
      ),
    },
  };

  const selectedPolicy = policyContent[policy] || policyContent.shipping;
  const Icon = selectedPolicy.icon;

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <nav className="flex items-center gap-2 text-xs text-gray-500">
          <Link href="/" className="hover:text-brand-600 transition">Home</Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          <span className="text-gray-400">Policies</span>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          <span className="font-semibold text-navy-950">{selectedPolicy.title}</span>
        </nav>

        {/* Policy Navigation Pills */}
        <div className="flex flex-wrap gap-2">
          {POLICY_TABS.map((tab) => {
            const active = policy === tab.key || (!policyContent[policy] && tab.key === 'shipping');
            return (
              <Link
                key={tab.key}
                href={`/policies/${tab.key}`}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-brand-400 hover:text-brand-600'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
          <Link
            href="/track-order"
            className="px-3.5 py-2 rounded-xl text-xs font-bold border bg-brand-50 text-brand-700 border-brand-200 hover:bg-brand-100 transition inline-flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Track Order Live</span>
          </Link>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-gray-200 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-navy-950">{selectedPolicy.title}</h1>
              <p className="text-xs text-gray-500 mt-0.5">{selectedPolicy.subtitle}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100">{selectedPolicy.content}</div>
        </div>
      </div>
    </div>
  );
}
