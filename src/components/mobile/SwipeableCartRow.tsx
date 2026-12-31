import React, { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface SwipeableCartRowProps {
  children: React.ReactNode;
  onDismiss: () => void;
  dismissLabel?: string;
}

/**
 * Native Swipe-to-Dismiss row matching the video's Keranjang screen:
 * drag horizontally left to reveal delete action and swipe past threshold to remove item.
 */
export default function SwipeableCartRow({
  children,
  onDismiss,
  dismissLabel = 'Hapus',
}: SwipeableCartRowProps) {
  const [translateX, setTranslateX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const lockHorizontalRef = useRef<boolean | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isRemoving) return;
    startXRef.current = e.touches[0].clientX;
    startYRef.current = e.touches[0].clientY;
    lockHorizontalRef.current = null;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null || startYRef.current === null || isRemoving) return;
    const dx = e.touches[0].clientX - startXRef.current;
    const dy = e.touches[0].clientY - startYRef.current;

    if (lockHorizontalRef.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      lockHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
    }

    if (!lockHorizontalRef.current) return;

    // Allow swiping left cleanly, slight resistance to the right
    if (dx < 0) {
      setTranslateX(Math.max(-180, dx));
    } else {
      setTranslateX(dx * 0.15);
    }
  };

  const handleTouchEnd = () => {
    if (startXRef.current === null) return;
    startXRef.current = null;
    startYRef.current = null;
    lockHorizontalRef.current = null;
    setIsDragging(false);

    if (translateX < -96) {
      setIsRemoving(true);
      setTranslateX(-360);
      setTimeout(onDismiss, 200);
    } else if (translateX < -42) {
      // Snap open slightly to reveal delete button
      setTranslateX(-84);
    } else {
      setTranslateX(0);
    }
  };

  return (
    <div
      className={`relative rounded-[24px] overflow-hidden transition-all duration-200 ${
        isRemoving ? 'max-h-0 opacity-0 my-0' : 'max-h-40 opacity-100'
      }`}
    >
      {/* Revealed Delete Background */}
      <div className="absolute inset-0 bg-[#C4422E] flex items-center justify-end pr-5 rounded-[24px]">
        <button
          type="button"
          onClick={() => {
            setIsRemoving(true);
            setTranslateX(-360);
            setTimeout(onDismiss, 180);
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-white font-semibold text-[11px] cursor-pointer min-w-[44px] min-h-[44px]"
          aria-label={dismissLabel}
        >
          <Trash2 className="w-4 h-4" />
          <span>{dismissLabel}</span>
        </button>
      </div>

      {/* Swipeable Foreground Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: `translateX(${translateX}px)`,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="relative z-10"
      >
        {children}
      </div>
    </div>
  );
}
