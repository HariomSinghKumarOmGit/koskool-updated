import React from 'react';
import type { Metadata } from 'next';
import QuotationInquiryForm from '@/components/home/QuotationInquiryForm';

export const metadata: Metadata = {
  title: 'Contact Us | KOSKOOL School Footwear',
  description:
    'Contact KOSKOOL Footwear at Sector 2, Bawana Industrial Area, Delhi - 110039. Call or WhatsApp +91 8130458265 for bulk quotations, price lists, and school orders.',
};

export default function ContactPage() {
  return (
    <div className="bg-white min-h-[70vh] py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <QuotationInquiryForm />
      </div>
    </div>
  );
}
