import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerMedia?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  maxWidthClass?: string;
  showCloseButton?: boolean;
  noPadding?: boolean;
}

/**
 * Native app-style Bottom Sheet matching the reference video:
 * warm cream panel rising from bottom with grab handle and swipe-to-dismiss.
 */
export default function BottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  headerMedia,
  footer,
  children,
  maxWidthClass = 'sm:max-w-lg',
  showCloseButton = true,
  noPadding = false,
}: BottomSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    setDragY(0);
    setIsClosing(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleDismiss = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
      setDragY(0);
    }, 180);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    startYRef.current = e.clientY;
    startTimeRef.current = Date.now();
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startYRef.current === null) return;
    const delta = e.clientY - startYRef.current;
    if (delta >= 0) {
      setDragY(delta);
    } else {
      setDragY(delta * 0.18);
    }
  };

  const handlePointerEnd = () => {
    if (startYRef.current === null) return;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = dragY / elapsed;

    startYRef.current = null;
    setIsDragging(false);

    if (dragY > 105 || velocity > 0.5) {
      handleDismiss();
    } else {
      setDragY(0);
    }
  };

  if (!isOpen) return null;

  const backdropOpacity = Math.max(0.15, 0.42 - dragY / 650);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0 bg-[#1B110A] backdrop-blur-[3px] transition-opacity duration-200"
        style={{ opacity: isClosing ? 0 : backdropOpacity }}
        onClick={handleDismiss}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 w-full ${maxWidthClass} bg-[#FFFDF9] rounded-t-[30px] sm:rounded-[30px] shadow-[0_-10px_40px_rgba(35,23,16,0.18)] border-t border-[#EEDFD1] sm:border flex flex-col max-h-[90dvh] sm:max-h-[86vh] overflow-hidden ${
          !isDragging && !isClosing ? 'sheet-enter' : ''
        }`}
        style={{
          transform: isClosing ? 'translateY(105%)' : `translateY(${dragY}px)`,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease',
        }}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="touch-none select-none cursor-grab active:cursor-grabbing shrink-0"
        >
          {headerMedia ? (
            <div className="relative">
              <div className="absolute top-2.5 inset-x-0 z-30 flex justify-center pointer-events-none">
                <span className="w-11 h-1.5 rounded-full bg-[#231710]/20" />
              </div>
              {headerMedia}
              {showCloseButton && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismiss();
                  }}
                  aria-label="Tutup"
                  className="absolute top-3.5 right-3.5 z-30 min-w-[38px] min-h-[38px] rounded-full bg-[#FFFDF9]/90 hover:bg-[#FFFDF9] text-[#231710] shadow-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="bg-[#FFFDF9] pt-2.5 pb-2 px-5 border-b border-[#F1E5D8]">
              <div className="flex justify-center mb-2.5">
                <span className="w-11 h-1.5 rounded-full bg-[#D9C7B6]" />
              </div>
              {(title || showCloseButton) && (
                <div className="flex items-start justify-between gap-3 pb-1">
                  <div className="min-w-0">
                    {title && (
                      <h2 className="text-base sm:text-lg font-extrabold text-[#231710] leading-snug truncate">
                        {title}
                      </h2>
                    )}
                    {subtitle && (
                      <p className="text-xs text-[#7A6B5F] mt-0.5 truncate">
                        {subtitle}
                      </p>
                    )}
                  </div>
                  {showCloseButton && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDismiss();
                      }}
                      aria-label="Tutup"
                      className="min-w-[38px] min-h-[38px] -mr-1.5 -mt-1 rounded-full bg-[#F5ECE2] hover:bg-[#EADACA] text-[#3B2A20] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          className={`flex-1 overflow-y-auto overscroll-contain ${
            noPadding ? '' : 'px-5 py-4'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 bg-[#FFFDF9] border-t border-[#F1E5D8] px-5 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
