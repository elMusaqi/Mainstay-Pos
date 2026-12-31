import React, { useState, useEffect } from 'react';
import { Clock, Timer, AlertCircle, Sparkles, Flame } from 'lucide-react';
import { Order } from '../../types';
import OrderVisualTimer, { OrderVisualTimerProps } from './OrderVisualTimer';

export { OrderVisualTimer };

export interface TimeSinceOrderBadgeProps {
  createdAt: number;
  status?: Order['status'];
  className?: string;
  id?: string;
  compact?: boolean;
  showPrefix?: boolean;
  variant?: 'badge' | 'timer';
  targetMinutes?: number;
  showProgressMeter?: boolean;
}

export default function TimeSinceOrderBadge({
  createdAt,
  status = 'Pending',
  className = '',
  id,
  compact = false,
  showPrefix = true,
  variant = 'badge',
  targetMinutes = 15,
  showProgressMeter = true
}: TimeSinceOrderBadgeProps) {
  // If timer variant is requested, render full visual timer component
  if (variant === 'timer') {
    return (
      <OrderVisualTimer
        id={id}
        createdAt={createdAt}
        status={status}
        className={className}
        compact={compact}
        targetMinutes={targetMinutes}
        showProgressMeter={showProgressMeter}
      />
    );
  }

  // Live ticking state updated every 2 seconds for active orders
  const [now, setNow] = useState<number>(Date.now());
  const isActive = status === 'Pending' || status === 'Cooking' || status === 'Ready';

  useEffect(() => {
    if (!isActive) return;

    const timer = setInterval(() => {
      setNow(Date.now());
    }, 2000);

    return () => clearInterval(timer);
  }, [isActive]);

  const elapsedMs = Math.max(0, now - createdAt);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  const elapsedDays = Math.floor(elapsedHours / 24);

  // Human-friendly string formatting indicating minutes passed
  let labelText = '';
  let fullAriaText = '';

  if (elapsedMinutes === 0) {
    labelText = compact ? '< 1 mnt' : '< 1 menit lalu';
    fullAriaText = 'Kurang dari 1 menit yang lalu';
  } else if (elapsedMinutes === 1) {
    labelText = compact ? '1 mnt' : '1 menit lalu';
    fullAriaText = '1 menit yang lalu';
  } else if (elapsedMinutes < 60) {
    labelText = compact ? `${elapsedMinutes} mnt` : `${elapsedMinutes} menit lalu`;
    fullAriaText = `${elapsedMinutes} menit yang lalu`;
  } else if (elapsedHours < 24) {
    const remMinutes = elapsedMinutes % 60;
    if (remMinutes === 0) {
      labelText = compact ? `${elapsedHours} jam` : `${elapsedHours} jam lalu`;
    } else {
      labelText = compact
        ? `${elapsedMinutes} mnt`
        : `${elapsedMinutes} menit (${elapsedHours}j ${remMinutes}m)`;
    }
    fullAriaText = `${elapsedHours} jam ${remMinutes} menit yang lalu`;
  } else {
    labelText = compact ? `${elapsedDays} hari` : `${elapsedDays} hari lalu`;
    fullAriaText = `${elapsedDays} hari yang lalu`;
  }

  // Urgency tiers styling based on minutes passed
  let badgeStyle = '';
  let Icon = Timer;

  if (!isActive) {
    // Completed or Void orders - calm neutral
    badgeStyle = 'bg-gray-100/90 text-gray-600 border-gray-200/80';
    Icon = Clock;
  } else if (elapsedMinutes < 5) {
    // Tier 1: Fresh order (< 5 minutes)
    badgeStyle = 'bg-emerald-50 text-emerald-800 border-emerald-200/90 shadow-2xs';
    Icon = Sparkles;
  } else if (elapsedMinutes < 15) {
    // Tier 2: Normal order preparation (5 - 15 minutes)
    badgeStyle = 'bg-amber-50 text-amber-900 border-amber-200/90 shadow-2xs';
    Icon = Timer;
  } else if (elapsedMinutes < 25) {
    // Tier 3: Taking longer than usual (15 - 25 minutes)
    badgeStyle = 'bg-orange-50 text-orange-900 border-orange-300 font-black animate-pulse shadow-2xs';
    Icon = AlertCircle;
  } else {
    // Tier 4: Critical delay (> 25 minutes) - Highlight for immediate cashier / kitchen attention
    badgeStyle = 'bg-rose-100 text-rose-900 border-rose-300 font-black ring-2 ring-rose-400/30 animate-pulse shadow-xs';
    Icon = Flame;
  }

  const exactTimeStr = new Date(createdAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  return (
    <div
      id={id}
      title={`Waktu pesanan masuk: ${exactTimeStr} WIB (${elapsedMinutes} menit ${elapsedSeconds % 60} detik lalu)`}
      aria-label={fullAriaText}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border transition-all select-none ${badgeStyle} ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span className="font-mono tracking-tight whitespace-nowrap">
        {showPrefix && isActive && elapsedMinutes >= 15 && <span className="opacity-90">⚠️ </span>}
        {labelText}
      </span>
    </div>
  );
}
