import React from 'react';
import { Clock, Flame, CheckCircle2, Layers, Search, X, Maximize2, Minimize2, BellRing, UtensilsCrossed } from 'lucide-react';

export type KitchenStatus = 'AllActive' | 'Pending' | 'Preparing' | 'Ready' | 'Completed' | 'All';

export interface KitchenStatusFilterProps {
  currentStatus: KitchenStatus;
  onStatusChange: (status: KitchenStatus) => void;
  counts: {
    allActive?: number;
    pending: number;
    preparing: number;
    ready: number;
    completed: number;
    all?: number;
  };
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  className?: string;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

export default function KitchenStatusFilter({
  currentStatus,
  onStatusChange,
  counts,
  searchQuery = '',
  onSearchChange,
  className = '',
  isFullScreen = false,
  onToggleFullScreen
}: KitchenStatusFilterProps) {
  const totalActive = counts.allActive !== undefined ? counts.allActive : (counts.pending + counts.preparing + counts.ready);

  return (
    <div
      id="kasir-kitchen-status-filter"
      className={`bg-white rounded-2xl border border-gray-200/80 p-2.5 sm:p-3 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 ${className}`}
    >
      {/* Status Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
        {/* All Active Orders Button */}
        <button
          type="button"
          id="kitchen-filter-all-active-btn"
          onClick={() => onStatusChange('AllActive')}
          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            currentStatus === 'AllActive'
              ? 'bg-amber-600 text-white shadow-xs ring-2 ring-amber-400/40'
              : 'bg-amber-50/80 text-amber-900 hover:bg-amber-100 border border-amber-200/80'
          }`}
          title="Tampilkan semua pesanan aktif (Menunggu, Dimasak, & Siap Saji)"
        >
          <UtensilsCrossed className={`w-3.5 h-3.5 ${currentStatus === 'AllActive' ? 'text-white' : 'text-amber-700'}`} />
          <span>Semua Aktif</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[20px] text-center ${
              currentStatus === 'AllActive'
                ? 'bg-white text-amber-800'
                : 'bg-amber-200/90 text-amber-950'
            }`}
          >
            {totalActive}
          </span>
        </button>

        {/* Pending Button */}
        <button
          type="button"
          id="kitchen-filter-pending-btn"
          onClick={() => onStatusChange('Pending')}
          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            currentStatus === 'Pending'
              ? 'bg-amber-500 text-white shadow-xs ring-2 ring-amber-400/40'
              : 'bg-amber-50/60 text-amber-900 hover:bg-amber-100 border border-amber-200/60'
          }`}
          title="Filter pesanan baru masuk yang menunggu konfirmasi/diterima"
        >
          <Clock className={`w-3.5 h-3.5 ${currentStatus === 'Pending' ? 'text-white' : 'text-amber-600'}`} />
          <span>Menunggu</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[20px] text-center ${
              currentStatus === 'Pending'
                ? 'bg-white text-amber-700'
                : 'bg-amber-200/80 text-amber-900'
            } ${counts.pending > 0 ? 'animate-pulse' : ''}`}
          >
            {counts.pending}
          </span>
        </button>

        {/* Preparing (Cooking) Button */}
        <button
          type="button"
          id="kitchen-filter-preparing-btn"
          onClick={() => onStatusChange('Preparing')}
          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            currentStatus === 'Preparing'
              ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400/40'
              : 'bg-blue-50/70 text-blue-900 hover:bg-blue-100 border border-blue-200/60'
          }`}
          title="Filter pesanan yang sedang disiapkan / dimasak oleh staf dapur"
        >
          <Flame className={`w-3.5 h-3.5 ${currentStatus === 'Preparing' ? 'text-white' : 'text-blue-600'}`} />
          <span>Dimasak</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[20px] text-center ${
              currentStatus === 'Preparing'
                ? 'bg-white text-blue-700'
                : 'bg-blue-200/80 text-blue-900'
            }`}
          >
            {counts.preparing}
          </span>
        </button>

        {/* Ready (Siap Saji / Siap Ambil) Button */}
        <button
          type="button"
          id="kitchen-filter-ready-btn"
          onClick={() => onStatusChange('Ready')}
          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            currentStatus === 'Ready'
              ? 'bg-teal-600 text-white shadow-xs ring-2 ring-teal-400/40'
              : 'bg-teal-50/80 text-teal-900 hover:bg-teal-100 border border-teal-200/70'
          }`}
          title="Filter pesanan yang sudah selesai dimasak & siap disajikan/diambil pelanggan"
        >
          <BellRing className={`w-3.5 h-3.5 ${currentStatus === 'Ready' ? 'text-white' : 'text-teal-600'}`} />
          <span>Siap Saji</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[20px] text-center ${
              currentStatus === 'Ready'
                ? 'bg-white text-teal-800'
                : 'bg-teal-200/90 text-teal-950'
            } ${counts.ready > 0 ? 'animate-bounce' : ''}`}
          >
            {counts.ready}
          </span>
        </button>

        {/* Completed Button */}
        <button
          type="button"
          id="kitchen-filter-completed-btn"
          onClick={() => onStatusChange('Completed')}
          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            currentStatus === 'Completed'
              ? 'bg-emerald-700 text-white shadow-xs ring-2 ring-emerald-400/40'
              : 'bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100 border border-emerald-200/60'
          }`}
          title="Filter pesanan yang sudah selesai diserahkan"
        >
          <CheckCircle2 className={`w-3.5 h-3.5 ${currentStatus === 'Completed' ? 'text-white' : 'text-emerald-600'}`} />
          <span>Selesai</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[20px] text-center ${
              currentStatus === 'Completed'
                ? 'bg-white text-emerald-800'
                : 'bg-emerald-200/80 text-emerald-900'
            }`}
          >
            {counts.completed}
          </span>
        </button>

        {/* All Orders Button */}
        <button
          type="button"
          id="kitchen-filter-all-btn"
          onClick={() => onStatusChange('All')}
          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            currentStatus === 'All'
              ? 'bg-gray-800 text-white shadow-xs'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200'
          }`}
          title="Tampilkan seluruh riwayat pesanan (aktif & selesai)"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Semua</span>
          {counts.all !== undefined && (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                currentStatus === 'All' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              {counts.all}
            </span>
          )}
        </button>
      </div>

      {/* Quick Search & Summary */}
      <div className="flex items-center gap-2">
        {onSearchChange && (
          <div className="relative flex-1 md:w-56">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="kitchen-filter-search-input"
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Cari No. Order / Meja / Nama..."
              className="w-full pl-8 pr-7 py-1.5 bg-gray-50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs focus:outline-hidden focus:border-amber-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 rounded-full cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {totalActive > 0 && (
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-bold text-amber-800 shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            <span>{totalActive} Pesanan Aktif</span>
          </div>
        )}

        {onToggleFullScreen && (
          <button
            type="button"
            id="kitchen-filter-fullscreen-btn"
            onClick={onToggleFullScreen}
            title={isFullScreen ? 'Keluar Layar Penuh (ESC)' : 'Mode Layar Penuh Dapur (F)'}
            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95 ${
              isFullScreen
                ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-2xs'
            }`}
          >
            {isFullScreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-rose-600" />
                <span className="hidden sm:inline">Normal</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-amber-700" />
                <span className="hidden sm:inline">Layar Penuh</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
