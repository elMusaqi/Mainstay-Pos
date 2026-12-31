import React from 'react';

export interface MobileNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  hasDot?: boolean;
  onClick: () => void;
  active?: boolean;
}

interface MobileBottomNavProps {
  items: MobileNavItem[];
}

/**
 * Floating frosted-cream capsule bottom dock matching the reference video:
 * active item expands into a solid dark espresso pill with icon + label,
 * while inactive items display clean minimal icons.
 */
export default function MobileBottomNav({ items }: MobileBottomNavProps) {
  return (
    <div className="md:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3.5 right-3.5 z-40 flex justify-center pointer-events-none">
      <nav
        aria-label="Navigasi Utama"
        className="pointer-events-auto w-full max-w-[400px] bg-[#FFFDF9]/92 backdrop-blur-xl rounded-full border border-[#EBDCCB]/85 shadow-[0_12px_36px_rgba(35,23,16,0.14)] p-1.5 flex items-center justify-between gap-1"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = Boolean(item.active);

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative min-h-[44px] rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                isActive
                  ? 'bg-[#231710] text-[#FFFDF9] px-4 gap-2 shadow-[0_4px_12px_rgba(35,23,16,0.22)] shrink-0'
                  : 'text-[#6A5A4E] hover:text-[#231710] hover:bg-[#F3E7DA]/60 flex-1 px-2'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className={`w-[19px] h-[19px] ${isActive ? 'stroke-[2.2]' : 'stroke-[1.9]'}`} />
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums ring-2 ${
                      isActive
                        ? 'bg-[#C46331] text-white ring-[#231710]'
                        : 'bg-[#C46331] text-white ring-[#FFFDF9]'
                    }`}
                  >
                    {item.badgeCount > 99 ? '99+' : item.badgeCount}
                  </span>
                )}
                {!item.badgeCount && item.hasDot && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#C46331] ring-2 ring-[#FFFDF9]" />
                )}
              </div>

              {isActive && (
                <span className="text-xs font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
