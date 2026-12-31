import React from 'react';
import {
  Bell,
  Volume2,
  VolumeX,
  Sliders,
  Database,
  Sparkles,
  AlertTriangle,
  Layers
} from 'lucide-react';
import { StockNotification } from '../../types';

interface OwnerTopBarProps {
  activeTabTitle: string;
  notifications: StockNotification[];
  unreadCount: number;
  criticalCount: number;
  warningCount: number;
  globalThreshold: number;
  soundEnabled: boolean;
  isListeningFirestore: boolean;
  onOpenNotifications: () => void;
  onToggleSound: () => void;
  onQuickChangeThreshold: () => void;
}

export default function OwnerTopBar({
  activeTabTitle,
  notifications,
  unreadCount,
  criticalCount,
  warningCount,
  globalThreshold,
  soundEnabled,
  isListeningFirestore,
  onOpenNotifications,
  onToggleSound,
  onQuickChangeThreshold
}: OwnerTopBarProps) {
  const hasLowStock = notifications.length > 0;
  const hasCritical = criticalCount > 0;

  return (
    <header className="mb-4 bg-white rounded-2xl p-3 sm:p-4 border border-gray-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      {/* Left: Breadcrumbs & Status */}
      <div className="flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 font-semibold">
            <span>Owner Panel</span>
            <span>/</span>
            <span className="text-gray-900 font-bold">{activeTabTitle}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/80">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{isListeningFirestore ? 'Firestore Live Sync' : 'Database Sinkron'}</span>
            </span>

            {/* Threshold indicator */}
            <button
              type="button"
              onClick={onQuickChangeThreshold}
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
              title="Klik untuk mengatur ambang batas stok minimum default"
            >
              <Sliders className="w-3 h-3 text-gray-500" />
              <span>Batas Min Default: {globalThreshold}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right: Quick Action Controls */}
      <div className="flex items-center gap-2 self-end sm:self-auto">
        {/* Sound toggle button */}
        <button
          type="button"
          id="owner-topbar-sound-btn"
          onClick={onToggleSound}
          className={`p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
            soundEnabled
              ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
              : 'bg-gray-100 text-gray-400 border-gray-200 hover:bg-gray-200'
          }`}
          title={soundEnabled ? 'Suara Notifikasi Aktif (Klik untuk Mute)' : 'Suara Notifikasi Mati (Klik untuk Nyalakan)'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Stock Notification Bell Button */}
        <button
          type="button"
          id="owner-stock-notification-bell"
          onClick={onOpenNotifications}
          className={`relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95 border ${
            hasCritical
              ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300'
              : hasLowStock
              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
          }`}
          title="Buka Pusat Notifikasi Stok Bahan Baku Firestore"
        >
          <div className="relative">
            <Bell
              className={`w-4 h-4 ${
                hasCritical ? 'text-rose-600 animate-bounce' : hasLowStock ? 'text-amber-600' : 'text-gray-500'
              }`}
            />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white animate-ping" />
            )}
          </div>

          <span className="hidden sm:inline">Notifikasi Stok</span>

          {/* Badge count */}
          {notifications.length > 0 ? (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                hasCritical
                  ? 'bg-rose-600 text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              {notifications.length}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-emerald-600 hidden sm:inline">
              Aman
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
