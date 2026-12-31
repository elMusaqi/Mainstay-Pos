import React from 'react';
import {
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  Share2,
  Zap,
  LayoutGrid,
  List,
  Sparkles,
  RefreshCw,
  Clock
} from 'lucide-react';
import { EnrichedInventoryItem } from './KasirInventoryTable';

interface KasirRestockPrioritizationBannerProps {
  items: EnrichedInventoryItem[];
  criticalCount: number;
  warningCount: number;
  safeCount: number;
  viewMode: 'table' | 'grid';
  onViewModeChange: (mode: 'table' | 'grid') => void;
  filterPriority: 'all' | 'critical' | 'warning' | 'needs_restock' | 'safe';
  onFilterPriorityChange: (priority: 'all' | 'critical' | 'warning' | 'needs_restock' | 'safe') => void;
  onBulkRestockCritical: () => Promise<void>;
  onShareToWhatsApp: () => void;
  isBulkRestocking: boolean;
}

export default function KasirRestockPrioritizationBanner({
  items,
  criticalCount,
  warningCount,
  safeCount,
  viewMode,
  onViewModeChange,
  filterPriority,
  onFilterPriorityChange,
  onBulkRestockCritical,
  onShareToWhatsApp,
  isBulkRestocking
}: KasirRestockPrioritizationBannerProps) {
  const needsRestockCount = criticalCount + warningCount;
  const hasCritical = criticalCount > 0;

  return (
    <div
      id="kasir-restock-prioritization-banner"
      className={`rounded-2xl border p-4 shadow-sm transition-all duration-300 ${
        hasCritical
          ? 'bg-gradient-to-r from-rose-50 via-rose-50/70 to-amber-50/50 border-rose-300 text-rose-950'
          : needsRestockCount > 0
          ? 'bg-gradient-to-r from-amber-50 via-amber-50/80 to-yellow-50/50 border-amber-300 text-amber-950'
          : 'bg-gradient-to-r from-emerald-50 via-white to-gray-50 border-emerald-200 text-emerald-950'
      }`}
    >
      {/* Top Row: Visual Alert Status & Direct Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-black/5">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
              hasCritical
                ? 'bg-rose-600 text-white animate-bounce'
                : needsRestockCount > 0
                ? 'bg-amber-500 text-white'
                : 'bg-emerald-500 text-white'
            }`}
          >
            {hasCritical ? (
              <AlertOctagon className="w-5 h-5" />
            ) : needsRestockCount > 0 ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>

          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-black uppercase px-2 py-0.5 rounded-md tracking-wider ${
                  hasCritical
                    ? 'bg-rose-600 text-white animate-pulse'
                    : needsRestockCount > 0
                    ? 'bg-amber-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {hasCritical
                  ? 'Peringatan Visual: Stok Kritis (P1)'
                  : needsRestockCount > 0
                  ? 'Peringatan Visual: Stok Menipis (P2)'
                  : 'Status Stok Optimal'}
              </span>

              <span className="text-xs font-bold text-gray-600">
                Sistem Prioritas Restock Kasir
              </span>
            </div>

            <h3 className="text-sm sm:text-base font-black leading-snug">
              {hasCritical ? (
                <span>
                  Terdapat <strong className="text-rose-700 underline underline-offset-2">{criticalCount} bahan habis total</strong> dan{' '}
                  <strong className="text-amber-800">{warningCount} bahan menipis</strong> di bawah ambang batas minimum.
                </span>
              ) : needsRestockCount > 0 ? (
                <span>
                  Terdapat <strong className="text-amber-800">{warningCount} bahan baku</strong> perlu diprioritaskan untuk restock sebelum kehabisan.
                </span>
              ) : (
                <span className="text-emerald-800">
                  Seluruh {items.length} bahan baku operasional dalam kondisi aman di atas batas minimum.
                </span>
              )}
            </h3>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end lg:self-center">
          {/* Quick Bulk Restock Critical Items */}
          {criticalCount > 0 && (
            <button
              type="button"
              id="bulk-restock-critical-btn"
              onClick={onBulkRestockCritical}
              disabled={isBulkRestocking}
              className="flex items-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Tambahkan +10 unit ke semua bahan baku yang saat ini berstatus habis (0)"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isBulkRestocking ? 'Memproses...' : `Restock Semua Kritis (+10)`}</span>
            </button>
          )}

          {/* Share to WhatsApp */}
          {needsRestockCount > 0 && (
            <button
              type="button"
              id="share-restock-wa-btn"
              onClick={onShareToWhatsApp}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer"
              title="Kirimkan daftar bahan menipis ke Owner via WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Kirim Rekap WA ({needsRestockCount})</span>
            </button>
          )}

          {/* View Mode Toggle: Table vs Grid */}
          <div className="flex items-center gap-1 bg-white/90 p-1 rounded-xl border border-gray-200 shadow-2xs">
            <button
              type="button"
              id="view-mode-table-btn"
              onClick={() => onViewModeChange('table')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="Tampilkan dalam Tabel Prioritas Restock (Direkomendasikan)"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tabel Prioritas</span>
            </button>

            <button
              type="button"
              id="view-mode-grid-btn"
              onClick={() => onViewModeChange('grid')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="Tampilkan dalam Kartu Grid"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kartu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Priority Pill Selectors */}
      <div className="flex flex-wrap items-center gap-1.5 pt-3">
        <span className="text-xs font-bold text-gray-500 mr-1">Fokus Tampilan:</span>

        <button
          type="button"
          onClick={() => onFilterPriorityChange('all')}
          className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filterPriority === 'all'
              ? 'bg-gray-900 text-white shadow-2xs'
              : 'bg-white/80 text-gray-700 hover:bg-white border border-gray-200'
          }`}
        >
          Semua ({items.length})
        </button>

        <button
          type="button"
          onClick={() => onFilterPriorityChange('needs_restock')}
          className={`flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer ${
            filterPriority === 'needs_restock'
              ? 'bg-amber-600 text-white shadow-2xs'
              : 'bg-white/80 text-amber-900 hover:bg-white border border-amber-300'
          }`}
        >
          <AlertTriangle className="w-3 h-3" />
          <span>Perlu Restock ({needsRestockCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onFilterPriorityChange('critical')}
          className={`flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer ${
            filterPriority === 'critical'
              ? 'bg-rose-600 text-white shadow-2xs'
              : 'bg-white/80 text-rose-800 hover:bg-white border border-rose-300'
          }`}
        >
          <AlertOctagon className="w-3 h-3" />
          <span>P1 Kritis Habis ({criticalCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onFilterPriorityChange('warning')}
          className={`flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filterPriority === 'warning'
              ? 'bg-amber-500 text-white shadow-2xs'
              : 'bg-white/80 text-amber-800 hover:bg-white border border-amber-200'
          }`}
        >
          <span>P2 Menipis ({warningCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onFilterPriorityChange('safe')}
          className={`flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filterPriority === 'safe'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'bg-white/80 text-emerald-800 hover:bg-white border border-emerald-200'
          }`}
        >
          <CheckCircle2 className="w-3 h-3" />
          <span>P4 Aman ({safeCount})</span>
        </button>
      </div>
    </div>
  );
}
