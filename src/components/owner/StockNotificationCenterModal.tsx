import React, { useState } from 'react';
import {
  Bell,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  X,
  Volume2,
  VolumeX,
  Sparkles,
  Package,
  Plus,
  Sliders,
  Check,
  Trash2,
  Clock,
  ArrowDownRight,
  Database,
  ExternalLink,
  ChevronRight,
  Info
} from 'lucide-react';
import { StockNotification } from '../../types';

interface StockNotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: StockNotification[];
  unreadCount: number;
  criticalCount: number;
  warningCount: number;
  globalThreshold: number;
  soundEnabled: boolean;
  onSetGlobalThreshold: (val: number) => void;
  onSetSoundEnabled: (val: boolean) => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDismissNotification: (id: string) => void;
  onClearDismissed: () => void;
  onQuickRestock: (itemId: string, addQuantity: number) => Promise<void>;
  onUpdateItemThreshold: (itemId: string, newThreshold: number) => Promise<void>;
  onTriggerTestNotification: () => void;
  onNavigateToInventory: () => void;
  isListeningFirestore: boolean;
  lastCheckedAt: Date | null;
}

export default function StockNotificationCenterModal({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  criticalCount,
  warningCount,
  globalThreshold,
  soundEnabled,
  onSetGlobalThreshold,
  onSetSoundEnabled,
  onMarkAsRead,
  onMarkAllAsRead,
  onDismissNotification,
  onClearDismissed,
  onQuickRestock,
  onUpdateItemThreshold,
  onTriggerTestNotification,
  onNavigateToInventory,
  isListeningFirestore,
  lastCheckedAt
}: StockNotificationCenterModalProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'critical' | 'warning' | 'settings'>('all');
  const [editingThresholdItemId, setEditingThresholdItemId] = useState<string | null>(null);
  const [tempThresholdValue, setTempThresholdValue] = useState<number>(5);
  const [restockingItemId, setRestockingItemId] = useState<string | null>(null);
  const [customRestockQty, setCustomRestockQty] = useState<Record<string, number>>({});

  if (!isOpen) return null;

  // Filter notifications according to active tab
  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === 'critical') return item.severity === 'critical';
    if (activeTab === 'warning') return item.severity === 'warning';
    return true; // 'all'
  });

  const handleStartEditThreshold = (item: StockNotification) => {
    setEditingThresholdItemId(item.itemId);
    setTempThresholdValue(item.threshold);
  };

  const handleSaveItemThreshold = async (itemId: string) => {
    await onUpdateItemThreshold(itemId, tempThresholdValue);
    setEditingThresholdItemId(null);
  };

  const handleQuickRestockSubmit = async (itemId: string, qty: number) => {
    setRestockingItemId(itemId);
    try {
      await onQuickRestock(itemId, qty);
    } finally {
      setRestockingItemId(null);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSeconds < 60) return 'Baru saja';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} menit yang lalu`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} jam yang lalu`;
    return new Date(timestamp).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        id="owner-stock-notification-center-modal"
        className="bg-white rounded-3xl shadow-2xl border border-gray-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between gap-3 bg-gradient-to-r from-gray-50 via-white to-amber-50/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-gray-900">
                  Pusat Notifikasi Stok Firestore
                </h2>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-rose-500 text-white animate-pulse">
                    {unreadCount} Baru
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>{isListeningFirestore ? 'Real-time Firestore Terhubung' : 'Sinkronisasi Aktif'}</span>
                </span>
                {lastCheckedAt && (
                  <span>
                    • Terakhir dicek: {lastCheckedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="toggle-sound-btn"
              onClick={() => onSetSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                  : 'bg-gray-100 text-gray-400 border-gray-200 hover:bg-gray-200'
              }`}
              title={soundEnabled ? 'Audio Alert Aktif (Klik untuk Mute)' : 'Audio Alert Mati (Klik untuk Nyalakan)'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              id="close-notification-modal-btn"
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selector & Controls Bar */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-gray-50/50">
          <div className="flex items-center gap-1 bg-gray-200/70 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              id="tab-all-notifications-btn"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Semua ({notifications.length})
            </button>
            <button
              type="button"
              id="tab-critical-notifications-btn"
              onClick={() => setActiveTab('critical')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'critical'
                  ? 'bg-white text-rose-700 shadow-2xs'
                  : 'text-gray-600 hover:text-rose-600'
              }`}
            >
              <span>Habis / 0</span>
              {criticalCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {criticalCount}
                </span>
              )}
            </button>
            <button
              type="button"
              id="tab-warning-notifications-btn"
              onClick={() => setActiveTab('warning')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'warning'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-gray-600 hover:text-amber-600'
              }`}
            >
              <span>Menipis</span>
              {warningCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {warningCount}
                </span>
              )}
            </button>
            <button
              type="button"
              id="tab-settings-notifications-btn"
              onClick={() => setActiveTab('settings')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-gray-600 hover:text-blue-600'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Pengaturan</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                id="mark-all-read-btn"
                onClick={onMarkAllAsRead}
                className="text-xs font-bold text-gray-600 hover:text-gray-900 bg-white border border-gray-200 px-2.5 py-1.5 rounded-xl shadow-2xs hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Tandai Semua Dibaca
              </button>
            )}

            <button
              type="button"
              id="test-trigger-notif-btn"
              onClick={onTriggerTestNotification}
              className="flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer shadow-2xs"
              title="Picu uji coba notifikasi untuk mendengarkan lonceng dan melihat tampilan alert"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tes Pemicu</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {/* TAB: Settings & Threshold Customizer */}
          {activeTab === 'settings' && (
            <div className="space-y-4 max-w-xl mx-auto py-2">
              <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 text-xs text-blue-900 flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="space-y-1 leading-relaxed">
                  <p className="font-bold">Cara Kerja Sistem Notifikasi Stok Firestore:</p>
                  <p>
                    Setiap kali kasir memproses transaksi pesanan, atau saat stok bahan baku diperbarui di database Firestore,
                    sistem secara otomatis memeriksa kuantitas bahan terhadap ambang batas minimum (threshold).
                    Jika kuantitas berada di bawah batas, peringatan ini akan langsung dipicu.
                  </p>
                </div>
              </div>

              {/* Global Default Threshold Setting */}
              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-gray-900">Batas Threshold Default (Global)</h3>
                    <p className="text-xs text-gray-500">
                      Batas stok minimum umum untuk bahan baku yang belum memiliki threshold khusus.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSetGlobalThreshold(Math.max(1, globalThreshold - 1))}
                      className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-black text-base text-gray-900 w-8 text-center">
                      {globalThreshold}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSetGlobalThreshold(globalThreshold + 1)}
                      className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Audio Chime Notification Setting */}
              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-gray-900">Suara Peringatan (Audio Chime)</h3>
                  <p className="text-xs text-gray-500">
                    Memainkan nada dering lonceng saat stok bahan baku turun di bawah batas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSetSoundEnabled(!soundEnabled)}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-colors cursor-pointer ${
                    soundEnabled
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {soundEnabled ? 'Aktif' : 'Mati'}
                </button>
              </div>

              {/* Action to Full Inventory Tab */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToInventory();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gray-900 hover:bg-black text-white font-bold text-xs transition-all shadow-2xs cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  <span>Buka Halaman Manajemen Kontrol Stok Lengkap</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* TAB: Notification List (All, Critical, Warning) */}
          {activeTab !== 'settings' && (
            <>
              {filteredNotifications.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-gray-900">
                      Semua Stok Bahan Baku Aman
                    </h3>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                      Tidak ada bahan baku yang berada di bawah ambang batas threshold di database Firestore saat ini.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onTriggerTestNotification}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Coba Uji Pemicu Notifikasi</span>
                  </button>
                </div>
              ) : (
                filteredNotifications.map((item) => {
                  const isCritical = item.severity === 'critical';
                  const percentage = Math.min(
                    100,
                    Math.round((item.currentQuantity / (item.threshold || 1)) * 100)
                  );
                  const isEditingThis = editingThresholdItemId === item.itemId;
                  const isRestockingThis = restockingItemId === item.itemId;

                  return (
                    <div
                      key={item.id}
                      id={`stock-notif-card-${item.itemId}`}
                      onClick={() => !item.read && onMarkAsRead(item.id)}
                      className={`relative rounded-2xl p-4 border transition-all duration-200 ${
                        !item.read
                          ? isCritical
                            ? 'bg-rose-50/80 border-rose-300 shadow-2xs'
                            : 'bg-amber-50/80 border-amber-300 shadow-2xs'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {/* Unread indicator */}
                      {!item.read && (
                        <div className="absolute top-3 right-3 flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                          <span className="text-[10px] font-black uppercase tracking-wider text-rose-600">
                            Baru
                          </span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              isCritical
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-500 text-white'
                            }`}
                          >
                            {isCritical ? (
                              <AlertOctagon className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-black text-sm text-gray-900">
                                {item.itemName}
                              </h4>
                              {item.category && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                                  {item.category}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                                  isCritical
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {isCritical ? 'Habis (0)' : 'Menipis'}
                              </span>
                            </div>

                            <p className="text-xs text-gray-700 leading-relaxed">
                              {item.message}
                            </p>

                            {/* Drop comparison indicator if available */}
                            {item.previousQuantity !== undefined && item.previousQuantity > item.currentQuantity && (
                              <div className="flex items-center gap-1 text-[11px] font-bold text-rose-700">
                                <ArrowDownRight className="w-3.5 h-3.5" />
                                <span>
                                  Turun dari {item.previousQuantity} ke {item.currentQuantity} {item.unit}
                                </span>
                              </div>
                            )}

                            {/* Remaining stock progress bar */}
                            <div className="pt-1 max-w-xs space-y-1">
                              <div className="flex justify-between text-[11px] font-bold">
                                <span className={isCritical ? 'text-rose-700' : 'text-amber-700'}>
                                  Tersisa: {item.currentQuantity} {item.unit}
                                </span>
                                <span className="text-gray-500">
                                  Batas Min: {item.threshold} {item.unit}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-gray-200 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isCritical
                                      ? 'bg-rose-500'
                                      : percentage < 50
                                      ? 'bg-amber-500'
                                      : 'bg-yellow-500'
                                  }`}
                                  style={{ width: `${Math.max(5, percentage)}%` }}
                                />
                              </div>
                            </div>

                            <div className="flex items-center gap-3 pt-1 text-[11px] text-gray-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>{formatTimestamp(item.triggeredAt)}</span>
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                                <Database className="w-3 h-3" />
                                <span>Firestore Database</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Dismiss action */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDismissNotification(item.id);
                          }}
                          className="self-start sm:self-auto p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                          title="Hapus notifikasi ini"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Interactive Actions Row: Quick Restock & Threshold adjustment */}
                      <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                        {/* Quick Restock Buttons */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold text-gray-500 mr-1">
                            Restock Cepat:
                          </span>
                          <button
                            type="button"
                            disabled={isRestockingThis}
                            onClick={() => handleQuickRestockSubmit(item.itemId, 5)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95"
                          >
                            +5 {item.unit}
                          </button>
                          <button
                            type="button"
                            disabled={isRestockingThis}
                            onClick={() => handleQuickRestockSubmit(item.itemId, 10)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95"
                          >
                            +10 {item.unit}
                          </button>
                          <button
                            type="button"
                            disabled={isRestockingThis}
                            onClick={() => handleQuickRestockSubmit(item.itemId, 25)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95 hidden sm:inline-block"
                          >
                            +25 {item.unit}
                          </button>
                        </div>

                        {/* Adjust Threshold & Navigate to Inventory */}
                        <div className="flex items-center gap-2">
                          {isEditingThis ? (
                            <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-amber-300 shadow-xs">
                              <span className="text-[11px] text-gray-500 font-bold px-1">
                                Min:
                              </span>
                              <input
                                type="number"
                                min={1}
                                value={tempThresholdValue}
                                onChange={(e) => setTempThresholdValue(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                className="w-12 text-xs font-bold border border-gray-300 rounded px-1 py-0.5 text-center"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveItemThreshold(item.itemId)}
                                className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                                title="Simpan batas minimum baru"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingThresholdItemId(null)}
                                className="p-1 rounded bg-gray-200 text-gray-700 hover:bg-gray-300"
                                title="Batal"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStartEditThreshold(item)}
                              className="text-[11px] font-bold text-gray-600 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-200 px-2 py-1 rounded-lg shadow-2xs transition-colors cursor-pointer"
                              title="Ubah batas ambang (threshold) khusus untuk bahan ini"
                            >
                              Ubah Batas ({item.threshold})
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onNavigateToInventory();
                            }}
                            className="text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                            title="Buka di tab Kontrol Stok"
                          >
                            <span>Lihat Stok</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-gray-100 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-gray-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-700">Total Alert:</span>
            <span>{notifications.length} notifikasi</span>
            <span>•</span>
            <span className="text-rose-600 font-bold">{criticalCount} kritis</span>
            <span>•</span>
            <span className="text-amber-600 font-bold">{warningCount} menipis</span>
          </div>

          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <button
                type="button"
                id="clear-notifications-btn"
                onClick={onClearDismissed}
                className="font-bold text-gray-600 hover:text-rose-600 transition-colors cursor-pointer"
              >
                Hapus Yang Sudah Dibaca
              </button>
            )}
            <button
              type="button"
              id="close-footer-btn"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white font-bold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
