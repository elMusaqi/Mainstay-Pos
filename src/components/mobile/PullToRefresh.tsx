import React, { useRef, useState } from 'react';
import { RefreshCw, ArrowDown } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  className?: string;
  threshold?: number;
}

/**
 * Native-feeling Pull-to-Refresh gesture container for mobile touch devices.
 * Activates only when scrolled to the very top of the page or container.
 */
export default function PullToRefresh({
  onRefresh,
  children,
  className = '',
  threshold = 72,
}: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startYRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isAtTop = () => {
    const windowTop = typeof window !== 'undefined' ? window.scrollY <= 2 : true;
    const elTop = containerRef.current ? containerRef.current.scrollTop <= 2 : true;
    return windowTop && elTop;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isRefreshing || !isAtTop()) {
      startYRef.current = null;
      return;
    }
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null || isRefreshing) return;
    if (!isAtTop() && pullDistance === 0) {
      startYRef.current = null;
      return;
    }

    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      // Logarithmic resistance curve for natural elastic pull feel
      const damped = Math.min(115, delta * 0.48);
      setPullDistance(damped);
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = async () => {
    if (startYRef.current === null) return;
    startYRef.current = null;

    if (pullDistance >= threshold && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(56);
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(12);
        }
        await onRefresh();
      } finally {
        setTimeout(() => {
          setIsRefreshing(false);
          setPullDistance(0);
        }, 280);
      }
    } else {
      setPullDistance(0);
    }
  };

  const progress = Math.min(1, pullDistance / threshold);
  const isReady = pullDistance >= threshold;

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={`relative ${className}`}
    >
      {/* Pull Indicator Pill */}
      <div
        className="flex items-center justify-center overflow-hidden pointer-events-none select-none transition-[height,opacity] duration-200"
        style={{
          height: pullDistance > 2 || isRefreshing ? `${Math.max(0, pullDistance)}px` : '0px',
          opacity: pullDistance > 8 || isRefreshing ? Math.min(1, progress * 1.3) : 0,
        }}
        aria-live="polite"
      >
        <div
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-sm border transition-colors ${
            isRefreshing || isReady
              ? 'bg-[#231710] text-[#FFFDF9] border-[#231710]'
              : 'bg-[#FFFDF9]/95 text-[#5D4D42] border-[#E7D8C8]'
          }`}
        >
          {isRefreshing ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Memperbarui...</span>
            </>
          ) : (
            <>
              <ArrowDown
                className="w-3.5 h-3.5 transition-transform duration-150"
                style={{ transform: `rotate(${isReady ? 180 : 0}deg)` }}
              />
              <span>{isReady ? 'Lepas untuk segarkan' : 'Tarik untuk segarkan'}</span>
            </>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
