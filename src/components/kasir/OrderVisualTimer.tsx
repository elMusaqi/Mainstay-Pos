import React, { useState, useEffect } from 'react';
import { Timer, AlertCircle, Sparkles, Flame, CheckCircle2, Clock, Zap, Hourglass } from 'lucide-react';
import { Order } from '../../types';

export interface OrderVisualTimerProps {
  createdAt: number;
  status: Order['status'];
  id?: string;
  className?: string;
  targetMinutes?: number; // Standard service speed target in minutes (default: 15 mins)
  showProgressMeter?: boolean; // Show visual progress bar gauge
  compact?: boolean; // Compact inline version
}

export type SpeedTier = 'fast' | 'normal' | 'warning' | 'critical' | 'ready' | 'completed' | 'void';

export function getServiceSpeedTier(minutes: number, status: Order['status'], targetMinutes = 15): SpeedTier {
  if (status === 'Completed') return 'completed';
  if (status === 'Void') return 'void';
  if (status === 'Ready') return 'ready';
  if (minutes < 5) return 'fast';
  if (minutes < 12) return 'normal';
  if (minutes < targetMinutes + 5) return 'warning'; // 12-20 min
  return 'critical'; // > 20 min
}

export default function OrderVisualTimer({
  createdAt,
  status = 'Pending',
  id,
  className = '',
  targetMinutes = 15,
  showProgressMeter = true,
  compact = false
}: OrderVisualTimerProps) {
  // Live ticking state updated every second for active orders
  const [now, setNow] = useState<number>(Date.now());

  const isActive = status === 'Pending' || status === 'Cooking' || status === 'Ready';

  useEffect(() => {
    if (!isActive) return;

    // Tick every second to give smooth live stopwatch feedback
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive]);

  const elapsedMs = Math.max(0, now - createdAt);
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const elapsedMinutes = Math.floor(totalSeconds / 60);
  const elapsedSeconds = totalSeconds % 60;
  const elapsedHours = Math.floor(elapsedMinutes / 60);

  const speedTier = getServiceSpeedTier(elapsedMinutes, status, targetMinutes);

  // Digital stopwatch format (MM:SS or HH:MM:SS)
  const formattedStopwatch = elapsedHours > 0
    ? `${elapsedHours}:${String(elapsedMinutes % 60).padStart(2, '0')}:${String(elapsedSeconds).padStart(2, '0')}`
    : `${String(elapsedMinutes).padStart(2, '0')}:${String(elapsedSeconds).padStart(2, '0')}`;

  // Visual meter percentage (0 to 100% of target SLA)
  // Progress scales relative to targetMinutes, capped at 100%
  const progressPercent = Math.min(100, Math.max(4, Math.round((totalSeconds / (targetMinutes * 60)) * 100)));

  // Exact localized timestamp
  const exactTimeStr = new Date(createdAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  // Human friendly minutes text
  let minutesLabel = '';
  if (elapsedMinutes === 0) {
    minutesLabel = '< 1 Menit';
  } else if (elapsedMinutes === 1) {
    minutesLabel = '1 Menit';
  } else if (elapsedMinutes < 60) {
    minutesLabel = `${elapsedMinutes} Menit`;
  } else {
    minutesLabel = `${elapsedHours} Jam ${elapsedMinutes % 60} Menit`;
  }

  // Tier specific styling and iconography
  let tierConfig = {
    badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    meterBg: 'bg-emerald-500',
    containerBg: 'bg-emerald-50/60 border-emerald-200/80',
    pulseColor: 'bg-emerald-500',
    label: 'Cepat (< 5 mnt)',
    shortLabel: 'Cepat',
    icon: Zap,
    statusHint: `Kecepatan optimal • Target < ${targetMinutes} mnt`
  };

  if (speedTier === 'completed') {
    tierConfig = {
      badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      meterBg: 'bg-emerald-500',
      containerBg: 'bg-emerald-50/40 border-emerald-200/60',
      pulseColor: 'bg-emerald-500',
      label: 'Selesai Disajikan',
      shortLabel: 'Selesai',
      icon: CheckCircle2,
      statusHint: `Selesai dalam total ${minutesLabel}`
    };
  } else if (speedTier === 'ready') {
    tierConfig = {
      badgeBg: 'bg-teal-100 text-teal-900 border-teal-300 font-black',
      meterBg: 'bg-teal-500',
      containerBg: 'bg-teal-50/60 border-teal-300/80',
      pulseColor: 'bg-teal-500',
      label: 'Siap Saji (Ambil)',
      shortLabel: 'Siap Saji',
      icon: CheckCircle2,
      statusHint: `Siap saji • Waktu tunggu: ${minutesLabel}`
    };
  } else if (speedTier === 'void') {
    tierConfig = {
      badgeBg: 'bg-gray-100 text-gray-600 border-gray-200',
      meterBg: 'bg-gray-400',
      containerBg: 'bg-gray-50 border-gray-200',
      pulseColor: 'bg-gray-400',
      label: 'Dibatalkan',
      shortLabel: 'Void',
      icon: Clock,
      statusHint: 'Pesanan telah dibatalkan'
    };
  } else if (speedTier === 'fast') {
    tierConfig = {
      badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      meterBg: 'bg-emerald-500',
      containerBg: 'bg-emerald-50/50 border-emerald-200/80',
      pulseColor: 'bg-emerald-500',
      label: 'Cepat (< 5 mnt)',
      shortLabel: 'Cepat',
      icon: Sparkles,
      statusHint: `Kecepatan optimal • Sisa ~${Math.max(1, targetMinutes - elapsedMinutes)} mnt`
    };
  } else if (speedTier === 'normal') {
    tierConfig = {
      badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
      meterBg: 'bg-amber-500',
      containerBg: 'bg-amber-50/50 border-amber-200/80',
      pulseColor: 'bg-amber-500',
      label: 'Standar (5-12 mnt)',
      shortLabel: 'Standar',
      icon: Timer,
      statusHint: `Waktu wajar • Sisa ~${Math.max(1, targetMinutes - elapsedMinutes)} mnt`
    };
  } else if (speedTier === 'warning') {
    tierConfig = {
      badgeBg: 'bg-orange-100 text-orange-950 border-orange-300 font-black',
      meterBg: 'bg-orange-500',
      containerBg: 'bg-orange-50/70 border-orange-300',
      pulseColor: 'bg-orange-500',
      label: 'Waspada (12-20 mnt)',
      shortLabel: 'Waspada',
      icon: AlertCircle,
      statusHint: elapsedMinutes <= targetMinutes
        ? `Mendekati target (${targetMinutes - elapsedMinutes} mnt tersisa)`
        : `Melebihi target (+${elapsedMinutes - targetMinutes} mnt)`
    };
  } else if (speedTier === 'critical') {
    tierConfig = {
      badgeBg: 'bg-rose-100 text-rose-950 border-rose-400 font-black ring-1 ring-rose-300 animate-pulse',
      meterBg: 'bg-rose-600',
      containerBg: 'bg-rose-50/90 border-rose-300 ring-2 ring-rose-400/20',
      pulseColor: 'bg-rose-600',
      label: 'Prioritas Dapur! (> 20 mnt)',
      shortLabel: 'Terlambat',
      icon: Flame,
      statusHint: `⚠️ Segera selesaikan! Terlambat (+${elapsedMinutes - targetMinutes} mnt)`
    };
  }

  const TierIcon = tierConfig.icon;

  // COMPACT VIEW (used for tight lists, history table, badges)
  if (compact) {
    return (
      <div
        id={id}
        title={`Masuk: ${exactTimeStr} WIB • Berjalan: ${elapsedMinutes} menit ${elapsedSeconds} detik (${tierConfig.label})`}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold transition-all select-none ${tierConfig.badgeBg} ${className}`}
      >
        <TierIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="font-mono font-bold tracking-tight">
          {formattedStopwatch}
        </span>
        <span className="text-[10px] font-semibold opacity-90 border-l border-current/20 pl-1">
          {minutesLabel}
        </span>
      </div>
    );
  }

  // FULL VISUAL TIMER VIEW FOR ORDER CARDS
  return (
    <div
      id={id}
      title={`Waktu Masuk: ${exactTimeStr} WIB • Sudah berjalan ${elapsedMinutes} menit ${elapsedSeconds} detik`}
      className={`rounded-2xl border p-2.5 transition-all select-none ${tierConfig.containerBg} ${className}`}
    >
      {/* Header: Live Stopwatch & Speed Rating Badge */}
      <div className="flex items-center justify-between gap-2">
        {/* Live Digital Timer */}
        <div className="flex items-center gap-2">
          <div className="relative flex items-center justify-center">
            {isActive && (
              <span className={`animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full opacity-75 ${tierConfig.pulseColor}`} />
            )}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${tierConfig.pulseColor}`} />
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-sm sm:text-base font-black text-gray-900 tracking-tight leading-none">
                {formattedStopwatch}
              </span>
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                ({minutesLabel})
              </span>
            </div>
          </div>
        </div>

        {/* Speed Tier Badge */}
        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-black shrink-0 ${tierConfig.badgeBg}`}>
          <TierIcon className="w-3 h-3 shrink-0" />
          <span>{tierConfig.shortLabel}</span>
        </div>
      </div>

      {/* Visual Service Speed Progress Gauge */}
      {showProgressMeter && (
        <div className="mt-2 space-y-1">
          {/* Progress track */}
          <div className="w-full bg-gray-200/80 rounded-full h-1.5 overflow-hidden flex">
            <div
              className={`h-full transition-all duration-500 ease-out rounded-full ${tierConfig.meterBg}`}
              style={{ width: `${status === 'Completed' ? 100 : progressPercent}%` }}
            />
          </div>

          {/* Subtext info: Target SLA & Real-time Remaining / Overdue Status */}
          <div className="flex items-center justify-between text-[10px] font-medium text-gray-500">
            <span className="flex items-center gap-1">
              <Hourglass className="w-2.5 h-2.5 text-gray-400" />
              <span>Target: &lt; {targetMinutes} mnt</span>
            </span>
            <span className={`font-semibold ${
              speedTier === 'critical'
                ? 'text-rose-700 font-bold'
                : speedTier === 'warning'
                ? 'text-orange-700 font-bold'
                : 'text-gray-600'
            }`}>
              {tierConfig.statusHint}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
