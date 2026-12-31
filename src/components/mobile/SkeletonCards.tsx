import React from 'react';

export function MenuGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3 pt-1" aria-busy="true" aria-label="Memuat daftar menu">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`menu-skel-${idx}`}
          className="cafe-card rounded-[24px] p-3 flex items-center gap-3.5"
        >
          <div className="w-20 h-20 rounded-2xl skeleton-shimmer shrink-0" />
          <div className="flex-1 space-y-2 min-w-0">
            <div className="h-4 w-3/5 rounded-md skeleton-shimmer" />
            <div className="h-3 w-4/5 rounded-md skeleton-shimmer" />
            <div className="h-3.5 w-20 rounded-md skeleton-shimmer mt-1" />
          </div>
          <div className="w-10 h-10 rounded-full skeleton-shimmer shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function BestSellerRailSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex gap-3.5 overflow-hidden py-1" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`rail-skel-${idx}`}
          className="w-[76%] max-w-[290px] h-[220px] shrink-0 rounded-[28px] skeleton-shimmer"
        />
      ))}
    </div>
  );
}

export function OrderListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3.5" aria-busy="true" aria-label="Memuat pesanan">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`order-skel-${idx}`}
          className="cafe-card p-5 rounded-[28px] space-y-3"
        >
          <div className="flex items-start justify-between gap-3 pb-2">
            <div className="space-y-2 flex-1">
              <div className="h-6 w-36 rounded-md skeleton-shimmer" />
              <div className="h-3.5 w-48 rounded-md skeleton-shimmer" />
            </div>
            <div className="w-16 h-16 rounded-2xl skeleton-shimmer shrink-0" />
          </div>
          <div className="h-2 w-full rounded-full skeleton-shimmer" />
          <div className="flex justify-between pt-1">
            <div className="h-3 w-14 rounded skeleton-shimmer" />
            <div className="h-3 w-14 rounded skeleton-shimmer" />
            <div className="h-3 w-14 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
