import React from 'react';

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-3.5 flex flex-col space-y-3 shadow-xs">
      <div className="w-full aspect-square bg-gradient-to-br from-gray-100 via-rose-50/30 to-gray-50 rounded-xl animate-pulse relative border border-gray-100 overflow-hidden" />
      <div className="h-3 w-16 bg-gray-200 rounded-full animate-pulse" />
      <div className="h-4 w-3/4 bg-gray-200 rounded-md animate-pulse" />
      <div className="flex items-center gap-2">
        <div className="h-5 w-16 bg-red-100 rounded-md animate-pulse" />
        <div className="h-3 w-12 bg-gray-200 rounded-md animate-pulse" />
      </div>
      <div className="h-9 w-full bg-gray-100 rounded-xl animate-pulse mt-auto" />
    </div>
  );
}

export function ProductGridSkeleton({
  count = 8,
  className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div aria-label="Loading products..." className={className}>
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function ProductDetailSkeleton({ isHomePage = false }: { isHomePage?: boolean }) {
  return (
    <div
      aria-label="Loading product details..."
      className={`bg-white overflow-x-hidden w-full max-w-full animate-fadeIn ${
        isHomePage ? '' : 'min-h-screen'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
        {!isHomePage && (
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-10 bg-gray-200 rounded animate-pulse" />
            <div className="h-3.5 w-3 bg-gray-100 rounded animate-pulse" />
            <div className="h-3.5 w-14 bg-gray-200 rounded animate-pulse" />
            <div className="h-3.5 w-3 bg-gray-100 rounded animate-pulse" />
            <div className="h-3.5 w-40 bg-gray-200 rounded animate-pulse" />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7">
            <div className="lg:hidden space-y-3">
              <div className="aspect-square bg-gradient-to-br from-gray-100 via-rose-50/30 to-gray-50 rounded-2xl border border-gray-100 animate-pulse" />
              <div className="flex gap-2 overflow-hidden">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="w-16 h-16 rounded-xl bg-gray-100 border border-gray-100 animate-pulse shrink-0"
                  />
                ))}
              </div>
            </div>

            <div className="hidden lg:grid grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="aspect-square bg-gradient-to-br from-gray-100 via-rose-50/30 to-gray-50 rounded-2xl border border-gray-100 animate-pulse"
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <div className="h-4 w-24 bg-red-100 rounded-full animate-pulse" />
              <div className="h-8 w-4/5 bg-gray-200 rounded-lg animate-pulse" />
              <div className="h-4 w-36 bg-gray-100 rounded animate-pulse" />
            </div>

            <div className="flex items-center gap-3">
              <div className="h-8 w-24 bg-gray-200 rounded-lg animate-pulse" />
              <div className="h-5 w-16 bg-gray-100 rounded animate-pulse" />
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="h-4 w-20 bg-gray-200 rounded animate-pulse" />
              <div className="flex gap-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="w-10 h-10 rounded-full bg-gray-100 animate-pulse" />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="h-4 w-24 bg-gray-200 rounded animate-pulse" />
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-10 rounded-xl bg-gray-100 animate-pulse" />
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="h-12 w-full bg-red-100 rounded-xl animate-pulse" />
              <div className="h-12 w-full bg-gray-200 rounded-xl animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
