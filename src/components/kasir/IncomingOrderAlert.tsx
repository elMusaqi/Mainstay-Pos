import React, { useEffect, useState, useRef } from 'react';
import { Order } from '../../types';
import {
  Bell,
  X,
  MapPin,
  Clock,
  ArrowRight,
  Volume2,
  VolumeX,
  ChevronRight,
  ChevronLeft,
  Smartphone,
  Calendar,
  Sparkles
} from 'lucide-react';
import { playOrderChime, ChimeToneType } from '../../lib/audio';
import TimeSinceOrderBadge from './TimeSinceOrderBadge';
import OrderTagBadge from './OrderTagBadge';

interface IncomingOrderAlertProps {
  orders: Order[];
  onDismiss: (orderId?: string) => void;
  onViewOrder: (orderId: string) => void;
  audioEnabled: boolean;
  onToggleAudio?: () => void;
  chimeType?: ChimeToneType;
  chimeVolume?: number;
  chimeRepeat?: number;
}

export default function IncomingOrderAlert({
  orders,
  onDismiss,
  onViewOrder,
  audioEnabled,
  onToggleAudio,
  chimeType = 'bell',
  chimeVolume = 0.70,
  chimeRepeat = 1
}: IncomingOrderAlertProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const durationMs = 9000;
  const timerRef = useRef<any>(null);

  // Keep index within bounds if orders change
  useEffect(() => {
    if (currentIndex >= orders.length && orders.length > 0) {
      setCurrentIndex(orders.length - 1);
    }
  }, [orders.length, currentIndex]);

  const currentOrder = orders[currentIndex];

  // Auto-dismiss countdown timer that pauses on mouse hover
  useEffect(() => {
    if (!currentOrder || isPaused) return;

    setProgress(100);
    const intervalTime = 100;
    const step = (intervalTime / durationMs) * 100;

    timerRef.current = setInterval(() => {
      setProgress(prev => {
        if (prev <= step) {
          clearInterval(timerRef.current);
          onDismiss(currentOrder.id);
          return 0;
        }
        return prev - step;
      });
    }, intervalTime);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentOrder?.id, isPaused, onDismiss]);

  if (!currentOrder) return null;

  const totalItemsCount = currentOrder.items.reduce((sum, item) => sum + item.quantity, 0);

  const formatTime = (timestamp: number) => {
    try {
      return new Date(timestamp).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return 'Baru saja';
    }
  };

  const handleReplayChime = () => {
    if (audioEnabled) {
      playOrderChime({ type: chimeType, volume: chimeVolume, repeat: chimeRepeat });
    }
  };

  return (
    <div
      className="fixed top-3 sm:top-5 right-3 sm:right-5 z-50 w-full max-w-[92vw] sm:max-w-md animate-in slide-in-from-top-4 fade-in duration-300"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      role="alert"
      aria-live="assertive"
    >
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border-2 border-amber-400 shadow-xl overflow-hidden transition-all text-gray-900">
        {/* Top Header Strip */}
        <div className="bg-gradient-to-r from-amber-500 via-amber-500 to-amber-600 px-4 py-2.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-200 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
            </span>
            <div className="flex items-center gap-1.5 font-black text-xs sm:text-sm tracking-tight">
              <Bell className="w-4 h-4 text-white" />
              <span>Pesanan Pelanggan Baru!</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Multi-order navigation if more than 1 in queue */}
            {orders.length > 1 && (
              <div className="flex items-center bg-black/20 rounded-lg px-2 py-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setCurrentIndex(prev => (prev > 0 ? prev - 1 : orders.length - 1))}
                  className="hover:text-amber-200 cursor-pointer p-0.5"
                  title="Sebelumnya"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <span className="mx-1">
                  {currentIndex + 1}/{orders.length}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentIndex(prev => (prev < orders.length - 1 ? prev + 1 : 0))}
                  className="hover:text-amber-200 cursor-pointer p-0.5"
                  title="Selanjutnya"
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Sound Replay & Toggle */}
            {audioEnabled && (
              <button
                type="button"
                onClick={handleReplayChime}
                className="px-2 py-1 rounded-lg bg-black/20 hover:bg-black/35 text-white transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                title="Bunyikan Ulang Chime"
              >
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                <span className="hidden sm:inline">Bunyikan Ulang</span>
              </button>
            )}

            {onToggleAudio && (
              <button
                type="button"
                onClick={onToggleAudio}
                className="p-1 rounded-lg bg-black/15 hover:bg-black/25 text-white transition-colors cursor-pointer"
                title={audioEnabled ? 'Bunyi Aktif (Klik untuk Membisukan)' : 'Bunyi Senyap (Klik untuk Mengaktifkan)'}
              >
                {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={() => onDismiss(currentOrder.id)}
              className="p-1 rounded-lg bg-black/15 hover:bg-black/25 text-white transition-colors cursor-pointer ml-1"
              title="Tutup Notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-3">
          {/* Metadata & Origin */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-base text-gray-900 font-mono tracking-tight">
                  #{currentOrder.id}
                </span>

                {/* Table Origin or Self-Order Badge */}
                {currentOrder.tableNumber ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-purple-100 text-purple-900 border border-purple-200">
                    <MapPin className="w-3 h-3 text-purple-700" />
                    {currentOrder.tableNumber} (Dine-in)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
                    <Smartphone className="w-3 h-3 text-amber-700" />
                    Self-Order Pelanggan
                  </span>
                )}

                {currentOrder.type === 'Pre-Order' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-900 border border-blue-200">
                    <Calendar className="w-3 h-3 text-blue-700" />
                    Pre-Order
                  </span>
                )}
              </div>

              {/* Customer Name & WhatsApp */}
              <div className="text-xs text-gray-600 mt-1 font-medium flex items-center gap-1.5 flex-wrap">
                <span>Pemesan:</span>
                <span className="font-bold text-gray-900">
                  {currentOrder.customerName || 'Pelanggan Walk-in'}
                </span>
                {currentOrder.customerWA && (
                  <span className="text-emerald-700 font-mono text-[11px] bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                    WA: {currentOrder.customerWA}
                  </span>
                )}
              </div>

              {/* Order Tags */}
              {currentOrder.tags && currentOrder.tags.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap mt-1.5">
                  {currentOrder.tags.map(t => (
                    <OrderTagBadge key={t} tag={t} size="xs" />
                  ))}
                </div>
              )}
            </div>

            <div className="text-right shrink-0 flex flex-col items-end gap-1">
              <TimeSinceOrderBadge
                id={`incoming-alert-time-since-${currentOrder.id}`}
                createdAt={currentOrder.createdAt}
                status={currentOrder.status}
              />
              <div className="flex items-center justify-end gap-1 text-[11px] text-gray-500 font-mono">
                <Clock className="w-3 h-3 text-gray-400" />
                <span>{formatTime(currentOrder.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Ordered Items Summary */}
          <div className="bg-gray-50/80 rounded-xl p-2.5 border border-gray-100 text-xs space-y-1.5 max-h-32 overflow-y-auto">
            {currentOrder.items.slice(0, 3).map((item, idx) => (
              <div key={idx} className="flex justify-between items-center text-gray-700">
                <div className="flex items-center gap-1.5 truncate mr-2">
                  <span className="px-1.5 py-0.2 bg-amber-100 text-amber-900 font-black rounded text-[11px]">
                    {item.quantity}x
                  </span>
                  <span className="font-bold truncate text-gray-900">{item.name}</span>
                  {(item.size || item.iceLevel || item.sugarLevel) && (
                    <span className="text-[10px] text-gray-500 truncate hidden sm:inline">
                      ({[item.size?.name, item.iceLevel?.name, item.sugarLevel?.name].filter(Boolean).join(', ')})
                    </span>
                  )}
                </div>
                <span className="text-gray-900 font-semibold shrink-0">
                  Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                </span>
              </div>
            ))}

            {currentOrder.items.length > 3 && (
              <div className="text-[11px] text-amber-700 font-bold pt-1 border-t border-gray-200 text-center">
                +{currentOrder.items.length - 3} menu lainnya ({totalItemsCount} total item)
              </div>
            )}
          </div>

          {/* Price & Payment Method */}
          <div className="flex items-center justify-between pt-1 border-t border-gray-100">
            <div>
              <div className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">
                Total Tagihan
              </div>
              <div className="text-base font-black text-amber-700">
                Rp {(currentOrder.grandTotal || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold px-2.5 py-1 bg-gray-100 text-gray-800 rounded-lg border border-gray-200 inline-block">
                Metode: {currentOrder.paymentMethod}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onDismiss(currentOrder.id)}
              className="py-2 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
            >
              <span>Nanti Saja</span>
            </button>

            <button
              type="button"
              onClick={() => onViewOrder(currentOrder.id)}
              className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Lihat di Tab 1</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Auto-dismiss progress countdown line */}
        <div className="w-full bg-gray-100 h-1 overflow-hidden">
          <div
            className="bg-amber-500 h-full transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
