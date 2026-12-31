import React from 'react';

interface FloatingActionButtonProps {
  icon: React.ComponentType<{ className?: string }>;
  label?: string;
  onClick: () => void;
  badgeCount?: number;
  variant?: 'caramel' | 'espresso' | 'purple' | 'amber' | 'dark';
  circular?: boolean;
  className?: string;
}

/**
 * Floating Action Button (FAB) matching the reference video:
 * Circular solid caramel/terracotta '+' button above the floating bottom dock,
 * or pill mode when a label is provided.
 */
export default function FloatingActionButton({
  icon: Icon,
  label,
  onClick,
  badgeCount,
  variant = 'caramel',
  circular = false,
  className = '',
}: FloatingActionButtonProps) {
  const variantStyles = {
    caramel: 'bg-[#C46331] hover:bg-[#A94F22] text-white shadow-[0_10px_28px_rgba(196,99,49,0.42)]',
    amber: 'bg-[#C46331] hover:bg-[#A94F22] text-white shadow-[0_10px_28px_rgba(196,99,49,0.42)]',
    espresso: 'bg-[#231710] hover:bg-[#3B2A20] text-[#FFFDF9] shadow-[0_10px_28px_rgba(35,23,16,0.34)]',
    dark: 'bg-[#231710] hover:bg-[#3B2A20] text-[#FFFDF9] shadow-[0_10px_28px_rgba(35,23,16,0.34)]',
    purple: 'bg-[#6D3EC4] hover:bg-[#5B2FB0] text-white shadow-[0_10px_28px_rgba(109,62,196,0.32)]',
  }[variant];

  const isCircle = circular || !label;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label || 'Aksi cepat'}
      className={`fixed right-5 bottom-[calc(5.2rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 z-40 rounded-full flex items-center justify-center gap-2 font-bold text-sm transition-all duration-150 active:scale-90 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C46331] ${
        isCircle ? 'w-14 h-14' : 'h-13 px-5'
      } ${variantStyles} ${className}`}
    >
      <div className="relative flex items-center justify-center">
        <Icon className={isCircle ? 'w-6 h-6 stroke-[2.5]' : 'w-5 h-5'} />
        {badgeCount !== undefined && badgeCount > 0 && (
          <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFFDF9] text-[#231710] text-[10px] font-extrabold flex items-center justify-center shadow-sm tabular-nums">
            {badgeCount}
          </span>
        )}
      </div>
      {!isCircle && label && <span>{label}</span>}
    </button>
  );
}
