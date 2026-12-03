'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Footprints, Sparkles, ShieldCheck, CheckCircle2, School } from 'lucide-react';
import { getSchoolLevels, SchoolLevelItem, DEFAULT_SCHOOL_LEVELS } from '@/services/api';
import { CUSTOMISED_SCHOOL_OPTIONS } from '@/data/products';

const STYLE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  laces: Footprints,
  velcro: ShieldCheck,
  knitting: Sparkles,
};

export default function ShopBySchoolLevel() {
  const [levels, setLevels] = useState<SchoolLevelItem[]>(DEFAULT_SCHOOL_LEVELS);

  useEffect(() => {
    let isMounted = true;
    async function loadLevels() {
      try {
        const loaded = await getSchoolLevels();
        const active = loaded.filter((l) => l.is_active !== false);
        if (isMounted && active.length > 0) {
          active.sort((a, b) => a.display_order - b.display_order);
          setLevels(active);
        }
      } catch (e) {
        console.error('Failed to load school shoe categories:', e);
      }
    }

    loadLevels();

    const handleUpdate = () => {
      loadLevels();
    };

    window.addEventListener('koskool_homepage_config_updated', handleUpdate);
    window.addEventListener('koskool_data_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('koskool_homepage_config_updated', handleUpdate);
      window.removeEventListener('koskool_data_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return (
    <section className="scroll-mt-24 py-12 sm:py-16 bg-white border-b border-gray-200 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Part 1: School Shoes Categories (Laces, Velcro, Knitting) */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
            <div className="text-left space-y-2 max-w-2xl">
              <span className="text-xs font-black uppercase tracking-widest text-brand-600">
                School Shoes
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-navy-950 tracking-tight">
                Shop School Shoes by Style
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Choose from Laces, Velcro, and Knitting school shoes crafted for all-day comfort and strict school uniform compliance.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {levels.map((lvl, idx) => {
              const Icon = STYLE_ICONS[lvl.id] || Footprints;
              return (
                <div key={lvl.id || idx} className="w-full">
                  <div className="relative bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all duration-300 p-5 sm:p-7 flex flex-col justify-between h-full group overflow-hidden">
                    <div className={`absolute top-0 left-0 right-0 h-2 bg-gradient-to-r ${lvl.color || 'from-blue-600 to-navy-900'}`} />

                    <div className="space-y-3.5 sm:space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center text-navy-950 group-hover:scale-110 transition">
                          <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-brand-600" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {lvl.startingPrice && (
                            <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              From {lvl.startingPrice}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-lg sm:text-xl font-black text-navy-950 group-hover:text-brand-600 transition">
                          {lvl.title}
                        </h3>
                        <p className="text-xs font-semibold text-brand-600 mt-0.5">{lvl.subtitle}</p>
                      </div>

                      <p className="text-xs text-gray-600 leading-relaxed">{lvl.description}</p>

                      <ul className="space-y-2 pt-2 border-t border-gray-100">
                        {lvl.points.map((pt, pIdx) => (
                          <li key={pIdx} className="text-xs text-gray-700 flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-6">
                      <Link
                        href={lvl.href}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gray-50 hover:bg-brand-600 text-navy-950 hover:text-white font-extrabold text-xs transition border border-gray-200 hover:border-brand-600 group shadow-sm"
                      >
                        <span>Explore {lvl.title}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Part 2: Below them — Customised (Shoes for Particular Schools) */}
        <div className="pt-8 border-t border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
            <div className="text-left space-y-1.5 max-w-2xl">
              <span className="text-xs font-black uppercase tracking-widest text-brand-600">
                Customised
              </span>
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-navy-950 tracking-tight">
                Shoes for Particular Schools
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Dedicated customised uniform shoes tailored specifically for partner schools.
              </p>
            </div>
            <Link
              href="/collections/customised"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 shrink-0"
            >
              <span>View All Customised</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {CUSTOMISED_SCHOOL_OPTIONS.map((school) => (
              <Link
                key={school.id}
                href={`/collections/${school.id}`}
                className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-gray-50 hover:bg-white border border-gray-200 hover:border-brand-400 shadow-2xs hover:shadow-md transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-brand-600 shrink-0 group-hover:bg-brand-50 transition">
                    <School className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs sm:text-sm font-bold text-navy-950 group-hover:text-brand-600 transition truncate">
                      {school.label}
                    </span>
                    <span className="block text-[11px] text-gray-500">
                      Customised School Shoes
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-brand-600 group-hover:translate-x-1 transition shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
