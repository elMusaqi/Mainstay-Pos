import React from 'react';
import { Flame, ShoppingBag, Sparkles, UtensilsCrossed, AlertTriangle, Tag, X } from 'lucide-react';

export interface OrderTagBadgeProps {
  key?: React.Key;
  tag: string;
  onRemove?: () => void;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function getTagStyle(tag: string): { bg: string; text: string; border: string; icon: React.ReactNode } {
  const lower = tag.toLowerCase().trim();

  if (lower === 'urgent' || lower === 'prioritas' || lower === 'darurat') {
    return {
      bg: 'bg-rose-500 text-white',
      text: 'text-white',
      border: 'border-rose-600',
      icon: <Flame className="w-3 h-3 shrink-0 animate-pulse text-white fill-white/40" />
    };
  }

  if (lower === 'takeaway' || lower === 'bungkus' || lower === 'bawa pulang') {
    return {
      bg: 'bg-amber-100 text-amber-900',
      text: 'text-amber-900',
      border: 'border-amber-300',
      icon: <ShoppingBag className="w-3 h-3 shrink-0 text-amber-700" />
    };
  }

  if (lower === 'dine-in' || lower === 'dine in' || lower === 'makan di tempat') {
    return {
      bg: 'bg-emerald-100 text-emerald-900',
      text: 'text-emerald-900',
      border: 'border-emerald-300',
      icon: <UtensilsCrossed className="w-3 h-3 shrink-0 text-emerald-700" />
    };
  }

  if (lower === 'vip' || lower === 'langganan' || lower === 'member') {
    return {
      bg: 'bg-purple-100 text-purple-900',
      text: 'text-purple-900',
      border: 'border-purple-300',
      icon: <Sparkles className="w-3 h-3 shrink-0 text-purple-700" />
    };
  }

  if (lower === 'alergi' || lower === 'pantangan') {
    return {
      bg: 'bg-red-100 text-red-900',
      text: 'text-red-900',
      border: 'border-red-300',
      icon: <AlertTriangle className="w-3 h-3 shrink-0 text-red-700" />
    };
  }

  // Generic / Custom tags
  return {
    bg: 'bg-slate-100 text-slate-800',
    text: 'text-slate-800',
    border: 'border-slate-300',
    icon: <Tag className="w-2.5 h-2.5 shrink-0 text-slate-500" />
  };
}

export default function OrderTagBadge({
  tag,
  onRemove,
  size = 'sm',
  className = ''
}: OrderTagBadgeProps) {
  const style = getTagStyle(tag);

  const sizeClasses = {
    xs: 'text-[9px] px-1.5 py-0.5 gap-1',
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5'
  }[size];

  return (
    <span
      className={`inline-flex items-center font-bold rounded-lg border shadow-2xs transition-all ${style.bg} ${style.border} ${sizeClasses} ${className}`}
    >
      {style.icon}
      <span className="tracking-tight whitespace-nowrap">{tag}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 hover:opacity-70 focus:outline-none p-0.5 rounded-full cursor-pointer"
          title={`Hapus tag ${tag}`}
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );
}
