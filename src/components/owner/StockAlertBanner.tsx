import React from 'react';
import { AlertTriangle, AlertOctagon, ArrowRight, X, Sparkles, RefreshCw } from 'lucide-react';
import { StockNotification } from '../../types';

interface StockAlertBannerProps {
  notifications: StockNotification[];
  criticalCount: number;
  warningCount: number;
  onOpenCenter: () => void;
  onDismissBanner: () => void;
}

export default function StockAlertBanner({
  notifications,
  criticalCount,
  warningCount,
  onOpenCenter,
  onDismissBanner
}: StockAlertBannerProps) {
  if (notifications.length === 0) return null;

  const hasCritical = criticalCount > 0;
  const topItems = notifications.slice(0, 3);
  const remainingCount = notifications.length - topItems.length;

  return (
    <div
      id="owner-stock-alert-banner"
      className={`relative mb-5 rounded-2xl p-4 border shadow-sm transition-all duration-300 ${
        hasCritical
          ? 'bg-gradient-to-r from-rose-50 via-rose-50/70 to-amber-50/60 border-rose-200 text-rose-950'
          : 'bg-gradient-to-r from-amber-50 via-amber-50/70 to-orange-50/50 border-amber-200 text-amber-950'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Icon & Message */}
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
              hasCritical ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-500 text-white'
            }`}
          >
            {hasCritical ? (
              <AlertOctagon className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-black uppercase px-2 py-0.5 rounded-md tracking-wider ${
                  hasCritical ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'
                }`}
              >
                {hasCritical ? 'Peringatan Stok Kritis (Firestore)' : 'Peringatan Stok Menipis'}
              </span>
              <span className="text-xs font-semibold text-gray-600">
                {notifications.length} Bahan di bawah batas minimum threshold
              </span>
            </div>

            <p className="text-sm font-bold leading-snug">
              {hasCritical ? (
                <span>
                  Terdapat <strong className="text-rose-700">{criticalCount} bahan habis</strong> &{' '}
                  <strong className="text-amber-700">{warningCount} bahan menipis</strong> di database Firestore.
                </span>
              ) : (
                <span>
                  Terdapat <strong className="text-amber-800">{warningCount} bahan baku</strong> yang stoknya telah turun di bawah ambang batas minimum.
                </span>
              )}
            </p>

            {/* Preview items pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {topItems.map((item) => (
                <span
                  key={item.id}
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg border ${
                    item.severity === 'critical'
                      ? 'bg-rose-100/90 text-rose-800 border-rose-200'
                      : 'bg-amber-100/90 text-amber-800 border-amber-200'
                  }`}
                >
                  <span className="font-bold">{item.itemName}</span>
                  <span className="text-[11px] opacity-80">
                    ({item.currentQuantity} / min {item.threshold} {item.unit})
                  </span>
                </span>
              ))}
              {remainingCount > 0 && (
                <span className="text-xs font-medium text-gray-500 italic">
                  +{remainingCount} bahan lainnya
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
          <button
            type="button"
            id="owner-stock-banner-view-details-btn"
            onClick={onOpenCenter}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-2xs transition-all active:scale-95 cursor-pointer ${
              hasCritical
                ? 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800'
                : 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800'
            }`}
          >
            <span>Buka Notifikasi ({notifications.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            id="owner-stock-banner-dismiss-btn"
            onClick={onDismissBanner}
            title="Tutup banner peringatan"
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-black/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
