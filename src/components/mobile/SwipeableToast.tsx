import React, { useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface SwipeableToastProps {
  message: string;
  onDismiss: () => void;
  hasBottomNav?: boolean;
}

/**
 * Floating native app-style toast notification with Swipe-to-Dismiss
 * (swipe horizontally or downward to dismiss).
 */
export default function SwipeableToast({
  message,
  onDismiss,
  hasBottomNav = true,
}: SwipeableToastProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    startRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!startRef.current) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    setOffset({ x: dx, y: dy > 0 ? dy : dy * 0.25 });
  };

  const handlePointerEnd = () => {
    if (!startRef.current) return;
    startRef.current = null;
    setIsDragging(false);

    if (Math.abs(offset.x) > 80 || offset.y > 48) {
      setDismissed(true);
      setTimeout(onDismiss, 160);
    } else {
      setOffset({ x: 0, y: 0 });
    }
  };

  const opacity = dismissed
    ? 0
    : Math.max(0.2, 1 - (Math.abs(offset.x) + Math.max(0, offset.y)) / 180);

  return (
    <div
      className={`fixed left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-50 flex justify-center pointer-events-none ${
        hasBottomNav
          ? 'bottom-[calc(4.9rem+env(safe-area-inset-bottom))] md:bottom-6'
          : 'bottom-6'
      }`}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        role="status"
        aria-live="polite"
        className="pointer-events-auto touch-none select-none cursor-grab active:cursor-grabbing max-w-md w-full sm:w-auto bg-[#231710]/95 backdrop-blur-md text-[#FFFDF9] px-4 py-3 rounded-full shadow-[0_12px_32px_rgba(35,23,16,0.28)] border border-white/10 flex items-center gap-3 toast-enter"
        style={{
          transform: dismissed
            ? `translate(${offset.x > 0 ? 120 : offset.x < 0 ? -120 : 0}px, ${offset.y + 40}px)`
            : `translate(${offset.x}px, ${offset.y}px)`,
          opacity,
          transition: isDragging
            ? 'none'
            : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease',
        }}
      >
        <CheckCircle2 className="w-4 h-4 text-[#E88A56] shrink-0" />
        <span className="text-xs sm:text-sm font-medium leading-snug flex-1">
          {message}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          aria-label="Tutup notifikasi"
          className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
