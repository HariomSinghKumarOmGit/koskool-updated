import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Award,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Factory,
  FileText,
  MapPin,
  Navigation,
  Package,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Warehouse,
} from 'lucide-react';
import QuotationInquiryForm from '@/components/home/QuotationInquiryForm';
import { CUSTOMISED_SCHOOLS, SCHOOL_SHOE_CATEGORIES } from '@/data/navigation';

export const metadata = {
  title: 'About KOSKOOL | Company Profile, Factsheet & Manufacturing Unit',
  description:
    'Learn about KOSKOOL Footwear — dedicated manufacturer of comfortable, durable, uniform-compliant school shoes in Sector 2, Bawana Industrial Area, Delhi. View our company profile, infrastructure, USPs, and factsheet.',
};

const PROFILE_NAV_LINKS = [
  { label: 'About Us', href: '#about-intro' },
  { label: 'Our Infrastructure', href: '#infrastructure' },
  { label: 'Why Us?', href: '#why-us' },
  { label: 'Factsheet', href: '#factsheet' },
  { label: 'Ratings & Reviews', href: '#reviews' },
  { label: 'Factory & Map', href: '#factory' },
  { label: 'Bulk Inquiry', href: '#bulk-inquiry' },
];

const CATEGORY_CARDS = [
  {
    title: 'School Uniform Shoes',
    subtitle: 'CBSE & ICSE Compliant',
    href: '/collections/school-shoes',
    image: '/images/banners/hb1-desktop.jpg',
  },
  {
    title: 'Gola Velcro',
    subtitle: 'Quick-Fasten Dual Strap',
    href: '/collections/velcro',
    image: '/images/banners/hb2-desktop.jpg',
  },
  {
    title: 'Gola Laces',
    subtitle: 'Classic Lace-Up Grip',
    href: '/collections/laces',
    image: '/images/banners/hb3-desktop.jpg',
  },
  {
    title: 'Knitting Shoes',
    subtitle: 'Breathable All-Day Comfort',
    href: '/collections/knitting',
    image: '/images/banners/fb1-desktop.jpg',
  },
];

const WHY_US_POINTS = [
  'Modern manufacturing infrastructure at Bawana, Delhi',
  'Student-first orthopedic comfort & arch support',
  'Strict CBSE, ICSE & State Board uniform compliance',
  'Scuff-resistant uppers & high-abrasion TPR outsoles',
  'Ability to fulfill bulk institutional & school orders',
  'Customised school-specific footwear manufacturing',
  'Total quality management & batch-level inspection',
  'Factory-direct transparent pricing with no middlemen',
  'Multiple payment modes (UPI, Cards, Bank Transfer, COD)',
  'Timely pan-India delivery & 7-day easy size exchange',
  'Dedicated WhatsApp & direct phone support',
];

const FACTSHEET_SECTIONS = [
  {
    title: 'Basic Information',
    rows: [
      { label: 'Nature of Business', value: 'Manufacturer & Direct-to-Consumer Brand' },
      {
        label: 'Additional Business',
        list: ['Wholesale Business', 'Institutional & School Uniform Supply'],
      },
      { label: 'Proprietor / Founder', value: 'Vipul Singla' },
      {
        label: 'Registered & Factory Address',
        value: 'Sector 2, Bawana Industrial Area, Delhi - 110039, India',
      },
      { label: 'Legal Status of Firm', value: 'Proprietorship' },
      {
        label: 'Core Product Range',
        list: [
          'School Uniform Shoes',
          'Gola Velcro Shoes',
          'Gola Laces Shoes',
          'Knitting School Shoes',
          'Customised School Footwear',
        ],
      },
    ],
  },
  {
    title: 'Company USP',
    rows: [
      {
        label: 'Quality Measures / Testing Facilities',
        value: 'Yes (In-house sole-bonding, abrasion & flex testing)',
      },
      {
        label: 'Uniform Standards',
        value: 'Approved across CBSE, ICSE & State Board dress codes',
      },
    ],
  },
  {
    title: 'Statutory & Contact Profile',
    rows: [
      { label: 'Manufacturing Hub', value: 'Bawana Industrial Area, North West Delhi' },
      { label: 'Customer Care & Bulk Desk', value: '+91 8130458265' },
      { label: 'Official Email', value: 'Koskoolshoes@gmail.com' },
      { label: 'Country of Origin', value: 'Made in India' },
    ],
  },
  {
    title: 'Packaging, Payment and Shipment Details',
    rows: [
      {
        label: 'Customized Packaging',
        value: 'Yes (School-branded & bulk master carton packaging available)',
      },
      {
        label: 'Payment Mode',
        list: ['UPI', 'Credit / Debit Card', 'Net Banking', 'Bank Transfer', 'Cash on Delivery (COD)'],
      },
      { label: 'Shipment Mode', value: 'By Road / Express Courier & Institutional Fleet' },
    ],
  },
];

const RATING_BREAKDOWN = [
  { stars: 5, percent: 86 },
  { stars: 4, percent: 10 },
  { stars: 3, percent: 3 },
  { stars: 2, percent: 1 },
  { stars: 1, percent: 0 },
];

const SATISFACTION_METRICS = [
  { label: 'Comfort & Fit', score: 96 },
  { label: 'Durability', score: 94 },
  { label: 'Delivery & Response', score: 95 },
];

const FEATURED_REVIEWS = [
  {
    name: 'Sunita Mehra',
    location: 'Rohini, New Delhi',
    meta: "Mother of Aarav (Class 5) · St. Xavier's Sr. Sec. School",
    product: 'School Uniform Shoes',
    quote:
      'The scuff-resistant black shoes have lasted an entire school term without peeling at the toe. The velcro grip is strong and saves morning assembly hassle.',
  },
  {
    name: 'Rajesh Kulkarni',
    location: 'Pune, Maharashtra',
    meta: 'Father of Ananya (Class 2) · Delhi Public School (DPS)',
    product: 'Gola Velcro & PT Trainers',
    quote:
      'Ordered the PT white trainers and school shoes directly from the factory. The sole has incredible grip on the basketball court and drill grounds.',
  },
];

export default function AboutPage() {
  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Top Company Profile Banner */}
      <header className="relative bg-navy-950 text-white border-b border-navy-800 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                KOSKOOL Footwear
              </h1>

              <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
                Dedicated Indian manufacturer of comfortable, durable, uniform-compliant school shoes —{' '}
                <span className="text-brand-300 font-semibold italic">&quot;Aaao School Chale Hum&quot;</span>.
              </p>

              {/* Inline Trust & Profile Badges */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1.5 rounded-lg text-gray-200 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-brand-400" />
                  Bawana, New Delhi
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1.5 rounded-lg text-gray-200 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Factory Direct Manufacturer
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1.5 rounded-lg text-gray-200 font-medium">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  CBSE &amp; ICSE Compliant
                </span>
                <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/30 px-3 py-1.5 rounded-lg text-emerald-200 font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  4.9 / 5 Parent &amp; School Rating
                </span>
              </div>
            </div>

            {/* Right CTA Cluster */}
            <div className="flex flex-wrap sm:flex-nowrap lg:flex-col gap-3 shrink-0">
              <a
                href="tel:+918130458265"
                className="inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-xs sm:text-sm font-bold px-5 py-3 rounded-xl shadow-lg transition"
              >
                <Phone className="w-4 h-4" />
                <span>Call Now: +91 8130458265</span>
              </a>
              <a
                href="#bulk-inquiry"
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold px-5 py-3 rounded-xl border border-white/20 transition"
              >
                <FileText className="w-4 h-4" />
                <span>Request Bulk / School Quote</span>
              </a>
            </div>
          </div>
        </div>

        {/* Subtle Ambient Glow */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-brand-600/20 rounded-full blur-3xl pointer-events-none" />
      </header>

      {/* Main Two-Column Directory Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sticky Sidebar */}
          <aside className="lg:col-span-3 space-y-6 lg:sticky lg:top-24">
            {/* Profile Navigation Card */}
            <nav
              aria-label="Profile navigation"
              className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-navy-950 text-white flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider">Profile Navigation</span>
                <Building2 className="w-4 h-4 text-brand-400" />
              </div>
              <ul className="divide-y divide-gray-100">
                {PROFILE_NAV_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="flex items-center justify-between px-5 py-3 text-xs font-semibold text-gray-700 hover:bg-brand-50 hover:text-brand-600 transition"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Product Categories Sidebar Card */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between bg-gray-50">
                <h2 className="text-xs font-black uppercase tracking-wider text-navy-950">
                  Our Products
                </h2>
                <Link
                  href="/collections/all"
                  className="text-[11px] font-bold text-brand-600 hover:underline"
                >
                  View All
                </Link>
              </div>
              <ul className="divide-y divide-gray-100">
                {SCHOOL_SHOE_CATEGORIES.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      href={cat.href}
                      className="flex items-center justify-between px-5 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 hover:text-brand-600 transition"
                    >
                      <span>{cat.title}</span>
                      {cat.badge && (
                        <span className="text-[10px] font-bold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {cat.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="px-5 py-2.5 bg-gray-50 border-y border-gray-200">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Customised School Range
                </span>
              </div>
              <ul className="divide-y divide-gray-100">
                {CUSTOMISED_SCHOOLS.map((school) => (
                  <li key={school.id}>
                    <Link
                      href={school.href}
                      className="flex items-center justify-between px-5 py-2 text-xs text-gray-600 hover:bg-gray-50 hover:text-brand-600 transition"
                    >
                      <span className="truncate">{school.title}</span>
                      <ChevronRight className="w-3 h-3 text-gray-400 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* Right Main Content Column */}
          <main className="lg:col-span-9 space-y-8">
            {/* 1. Our Products Category Strip */}
            <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-brand-600">
                    Product Range
                  </span>
                  <h2 className="text-lg sm:text-xl font-black text-navy-950">Our Products</h2>
                </div>
                <Link
                  href="/collections/all"
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
                >
                  <span>View All</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {CATEGORY_CARDS.map((card) => (
                  <Link
                    key={card.title}
                    href={card.href}
                    className="group rounded-xl border border-gray-200 overflow-hidden bg-gray-50 hover:border-brand-300 hover:shadow-md transition"
                  >
                    <div className="relative h-28 sm:h-32 bg-navy-900 overflow-hidden">
                      <Image
                        src={card.image}
                        alt={card.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3">
                      <h3 className="text-xs sm:text-sm font-bold text-navy-950 group-hover:text-brand-600 transition truncate">
                        {card.title}
                      </h3>
                      <p className="text-[11px] text-gray-500 mt-0.5 truncate">{card.subtitle}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {/* 2. About Us Narrative Intro */}
            <section
              id="about-intro"
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-5"
            >
              <div className="border-b border-gray-100 pb-4">
                <span className="text-xs font-black uppercase tracking-wider text-brand-600">
                  Welcome to KOSKOOL
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-navy-950 mt-1">
                  About KOSKOOL Footwear
                </h2>
              </div>

              <div className="space-y-4 text-sm text-gray-700 leading-relaxed">
                <p>
                  We, <strong className="text-navy-950">KOSKOOL Footwear</strong>, are a dedicated Indian{' '}
                  <strong className="text-navy-950">manufacturer</strong> appreciated and trusted for crafting a wide range of{' '}
                  <strong className="text-navy-950">
                    School Uniform Shoes, Gola Velcro Shoes, Gola Laces Shoes, Knitting Shoes, and Customised School Footwear
                  </strong>
                  . Every pair is engineered from the ground up for growing anatomical arches—combining high-grade scuff-resistant uppers, high-rebound EVA footbeds, and modern molding &amp; vulcanization machinery.
                </p>
                <p>
                  Our modern infrastructure in <strong className="text-navy-950">Sector 2, Bawana Industrial Area, Delhi</strong> is set up and maintained to ensure streamlined, standardized production in accordance with strict CBSE, ICSE, and State Board uniform norms. Backed by a well-connected pan-India logistics network, we fulfill both single-pair parent orders and high-volume institutional school requirements on schedule.
                </p>
                <p>
                  Under the administration and supervision of our{' '}
                  <strong className="text-navy-950">Proprietor, Mr. Vipul Singla</strong>, we continue to deliver on our motto,{' '}
                  <em className="text-navy-950 font-semibold">&quot;Aaao School Chale Hum&quot;</em>, making every school morning comfortable, confident, and worry-free.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <span className="text-2xl font-black text-brand-600">100%</span>
                  <p className="text-xs font-bold text-navy-950 mt-1">School Uniform Compliant</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">CBSE, ICSE &amp; State Board ready</p>
                </div>
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <span className="text-2xl font-black text-navy-950">1,000+</span>
                  <p className="text-xs font-bold text-navy-950 mt-1">Hours Playground Tested</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">High-abrasion TPR outsoles</p>
                </div>
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <span className="text-2xl font-black text-navy-950">Factory Direct</span>
                  <p className="text-xs font-bold text-navy-950 mt-1">Bawana, New Delhi</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">Parent-friendly &amp; bulk pricing</p>
                </div>
              </div>
            </section>

            {/* 3. Infrastructure, Manufacturing Unit & Warehouse Articles */}
            <section
              id="infrastructure"
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-8"
            >
              <div className="border-b border-gray-100 pb-4">
                <span className="text-xs font-black uppercase tracking-wider text-brand-600">
                  Company Album &amp; Facilities
                </span>
                <h2 className="text-2xl font-black text-navy-950 mt-1">
                  Infrastructure, Manufacturing &amp; Warehousing
                </h2>
              </div>

              {/* Article 1: Our Infrastructure */}
              <article className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 relative h-52 sm:h-60 rounded-xl overflow-hidden border border-gray-200 bg-navy-900">
                  <Image
                    src="/images/banners/hb1-desktop.jpg"
                    alt="KOSKOOL Infrastructure in Bawana Delhi"
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="md:col-span-7 space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600">
                    <Building2 className="w-4 h-4" />
                    <span>Facility Overview</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-navy-950">Our Infrastructure</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    We house a well-equipped manufacturing infrastructure at Sector 2, Bawana Industrial Area, Delhi. Our facility is segmented into specialized departments—upper cutting, stitching, sole molding, quality testing, warehousing, and dispatch—to ensure consistent craftsmanship and timely delivery across India.
                  </p>
                </div>
              </article>

              {/* Article 2: Manufacturing Unit & Quality Testing */}
              <article className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-6 border-t border-gray-100">
                <div className="md:col-span-7 md:order-1 order-2 space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600">
                    <Sparkles className="w-4 h-4" />
                    <span>Precision &amp; Testing</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-navy-950">
                    Manufacturing Unit &amp; Quality Control
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Using modern molding and vulcanization machinery, non-toxic adhesives, padded anti-bite heel collars, and reinforced toe bumpers, every batch undergoes strict inspection for bonding strength, sole flexibility, and uniform color accuracy before dispatch.
                  </p>
                </div>
                <div className="md:col-span-5 md:order-2 order-1 relative h-52 sm:h-60 rounded-xl overflow-hidden border border-gray-200 bg-navy-900">
                  <Image
                    src="/images/banners/hb2-desktop.jpg"
                    alt="KOSKOOL Manufacturing Unit"
                    fill
                    className="object-cover"
                  />
                </div>
              </article>

              {/* Article 3: Our Warehouse & Dispatch */}
              <article className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-6 border-t border-gray-100">
                <div className="md:col-span-5 relative h-52 sm:h-60 rounded-xl overflow-hidden border border-gray-200 bg-navy-900">
                  <Image
                    src="/images/banners/fb2-desktop.jpg"
                    alt="KOSKOOL Warehouse and Dispatch"
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="md:col-span-7 space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                    <Warehouse className="w-4 h-4" />
                    <span>Inventory &amp; Logistics</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-navy-950">
                    Our Warehouse &amp; Pan-India Dispatch
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Our dedicated warehouse maintains ready stock across all school shoe sizes (7C through 10) so parents receive fast doorstep delivery and schools receive uninterrupted bulk supplies throughout the academic session.
                  </p>
                </div>
              </article>
            </section>

            {/* 4. Why Us? */}
            <section
              id="why-us"
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-5"
            >
              <div className="border-b border-gray-100 pb-4">
                <span className="text-xs font-black uppercase tracking-wider text-brand-600">
                  Our Strengths
                </span>
                <h2 className="text-2xl font-black text-navy-950 mt-1">Why Us?</h2>
              </div>

              <p className="text-sm text-gray-700 leading-relaxed">
                By understanding the everyday demands of 8+ hour school schedules—from morning assemblies to playground sports—we focus on building long-lasting trust with parents, students, and partner schools.
              </p>

              <p className="text-sm font-bold text-navy-950">
                Key reasons for our strong reputation in school footwear:
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WHY_US_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3"
                  >
                    <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 5. Factsheet (Structured Key-Value Table) */}
            <section
              id="factsheet"
              className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-6 sm:px-8 py-5 bg-navy-950 text-white flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-brand-300">
                    Verified Company Details
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black">Factsheet</h2>
                </div>
                <Package className="w-6 h-6 text-brand-400" />
              </div>

              <div className="divide-y divide-gray-200">
                {FACTSHEET_SECTIONS.map((section) => (
                  <div key={section.title} className="p-6 sm:px-8">
                    <h3 className="text-sm sm:text-base font-black text-navy-950 uppercase tracking-wide mb-4 pb-2 border-b border-gray-100">
                      {section.title}
                    </h3>
                    <dl className="divide-y divide-gray-100">
                      {section.rows.map((row) => (
                        <div
                          key={row.label}
                          className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4 items-start text-xs sm:text-sm"
                        >
                          <dt className="sm:col-span-5 font-semibold text-gray-500">{row.label}</dt>
                          <dd className="sm:col-span-7 font-semibold text-navy-950">
                            {'list' in row && row.list ? (
                              <ul className="space-y-1 list-disc list-inside text-gray-800 font-medium">
                                {row.list.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            ) : (
                              <span>{row.value}</span>
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </section>

            {/* 6. Ratings & Reviews */}
            <section
              id="reviews"
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-6"
            >
              <div className="border-b border-gray-100 pb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-brand-600">
                    Parent &amp; School Feedback
                  </span>
                  <h2 className="text-2xl font-black text-navy-950 mt-1">Ratings &amp; Reviews</h2>
                </div>
                <span className="text-xs font-semibold text-gray-500">
                  Verified KOSKOOL Buyer Feedback
                </span>
              </div>

              {/* 3-Card Summary Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Overall Score */}
                <div className="p-5 rounded-xl bg-gray-50 border border-gray-200 flex flex-col justify-center items-center text-center">
                  <div className="text-4xl font-black text-navy-950">
                    4.9<span className="text-lg text-gray-400 font-bold">/5</span>
                  </div>
                  <div className="flex items-center gap-1 my-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs text-gray-600 font-medium">
                    Trusted by parents &amp; partner schools across India
                  </p>
                </div>

                {/* Star Distribution */}
                <div className="p-5 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                  {RATING_BREAKDOWN.map((row) => (
                    <div key={row.stars} className="flex items-center gap-2 text-xs">
                      <span className="w-8 font-bold text-navy-950">{row.stars}★</span>
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-600 rounded-full"
                          style={{ width: `${row.percent}%` }}
                        />
                      </div>
                      <span className="w-9 text-right text-gray-500 font-medium">
                        {row.percent}%
                      </span>
                    </div>
                  ))}
                </div>

                {/* User Satisfaction */}
                <div className="p-5 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-navy-950">
                    Buyer Satisfaction
                  </h3>
                  {SATISFACTION_METRICS.map((metric) => (
                    <div key={metric.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-gray-700">{metric.label}</span>
                        <span className="font-black text-emerald-600">{metric.score}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${metric.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Review Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {FEATURED_REVIEWS.map((rev) => (
                  <div
                    key={rev.name}
                    className="p-5 rounded-xl border border-gray-200 bg-white space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-navy-950">{rev.name}</p>
                        <p className="text-[11px] text-gray-500">{rev.location}</p>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">&quot;{rev.quote}&quot;</p>
                    <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-gray-500">{rev.meta}</span>
                      <span className="font-bold text-brand-600 bg-brand-50 px-2.5 py-0.5 rounded-full">
                        {rev.product}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 7. Factory & Map Section */}
            <section id="factory">
              <div className="bg-navy-950 text-white rounded-3xl p-6 sm:p-10 overflow-hidden relative shadow-2xl">
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-5">
                    <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                      Visit Our Delhi Manufacturing Facility
                    </h2>

                    <p className="text-sm text-gray-300 leading-relaxed">
                      Located in <strong className="text-white">Sector 2, Bawana Industrial Area, Delhi - 110039</strong>, our plant handles end-to-end production and direct dispatch for retail parents, dealers, and partner schools.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                        <strong className="block text-white font-bold">Factory Location</strong>
                        <a
                          href="https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-300 hover:text-brand-300 mt-1 block underline underline-offset-2 transition"
                        >
                          Sector 2, Bawana, Delhi ↗
                        </a>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                        <strong className="block text-white font-bold">Proprietor</strong>
                        <span className="text-gray-300 mt-1 block">Vipul Singla</span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                        <strong className="block text-white font-bold">Bulk &amp; Sales</strong>
                        <a href="tel:+918130458265" className="text-brand-300 hover:text-white mt-1 block font-bold">
                          +91 8130458265
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1">
                      <a
                        href="https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold px-5 py-3 rounded-xl shadow-lg transition flex items-center gap-2"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>Open in Google Maps</span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                      </a>
                      <a
                        href="https://wa.me/918130458265?text=Hello%20KOSKOOL%2C%20I%20want%20to%20inquire%20about%20factory%20supply%20and%20location"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-emerald-600/30 hover:bg-emerald-600/40 text-emerald-300 text-xs font-bold px-5 py-3 rounded-xl border border-emerald-500/40 transition flex items-center gap-2"
                      >
                        <Truck className="w-4 h-4" />
                        <span>WhatsApp Direct Support</span>
                      </a>
                    </div>
                  </div>

                  {/* Google Map Embedded Iframe Card */}
                  <div className="lg:col-span-5">
                    <div className="rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-navy-900">
                      <div className="bg-navy-950 px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs text-gray-300">
                        <div className="flex items-center gap-2 font-medium truncate">
                          <MapPin className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                          <span className="truncate">Sector 2, Bawana, Delhi</span>
                        </div>
                        <a
                          href="https://www.google.com/maps/search/?api=1&query=Sector+2,+Bawana+Industrial+Area,+Delhi+110039"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-400 hover:text-brand-300 font-bold inline-flex items-center gap-1 shrink-0 ml-2"
                        >
                          <span>View Map</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="relative w-full h-64 sm:h-72 bg-navy-950">
                        <iframe
                          title="KOSKOOL Manufacturing Plant - Bawana Delhi"
                          src="https://maps.google.com/maps?q=Sector%202%2C%20Bawana%20Industrial%20Area%2C%20Delhi&t=&z=14&ie=UTF8&iwloc=&output=embed"
                          className="w-full h-full border-0"
                          loading="lazy"
                          allowFullScreen
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-brand-500/20 rounded-full blur-3xl pointer-events-none" />
              </div>
            </section>

            {/* 8. Institutional Quotation & Inquiry Form */}
            <section id="bulk-inquiry">
              <QuotationInquiryForm />
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}
