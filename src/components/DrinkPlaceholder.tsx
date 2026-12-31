import React, { useState } from 'react';
import {
  Coffee,
  Leaf,
  Sparkles,
  CupSoda,
  Flame,
  Droplets,
  Heart,
  Image as ImageIcon,
  Check
} from 'lucide-react';

export type DrinkThemeType =
  | 'coffee'
  | 'matcha'
  | 'tea'
  | 'chocolate'
  | 'taro'
  | 'boba'
  | 'fruit'
  | 'milk'
  | 'auto';

export interface DrinkThemeConfig {
  id: string;
  name: string;
  tag: string;
  badgeEmoji: string;
  badgeBg: string;
  badgeText: string;
  bgGradient: string;
  liquidGradient: [string, string];
  foamColor?: string;
  hasIce: boolean;
  hasBoba: boolean;
  hasSteam: boolean;
  hasFruitSlice: boolean;
  hasLatteArt: boolean;
  accentColor: string;
  description: string;
}

export const DRINK_THEMES: Record<string, DrinkThemeConfig> = {
  coffee: {
    id: 'coffee',
    name: 'Kopi & Espresso',
    tag: 'ESPRESSO & KOPI',
    badgeEmoji: '☕',
    badgeBg: 'bg-amber-950/80 border-amber-700/60',
    badgeText: 'text-amber-200',
    bgGradient: 'from-[#1c0f08] via-[#2b170e] to-[#3d1f11]',
    liquidGradient: ['#451d0d', '#6f3918'],
    foamColor: '#d69e2e',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: true,
    accentColor: '#d97706',
    description: 'Aroma kopi mantap dengan roast profile kaya rasa',
  },
  matcha: {
    id: 'matcha',
    name: 'Matcha Series',
    tag: 'KYOTO MATCHA',
    badgeEmoji: '🍵',
    badgeBg: 'bg-emerald-950/80 border-emerald-700/60',
    badgeText: 'text-emerald-200',
    bgGradient: 'from-[#071d11] via-[#0d2e1c] to-[#15472d]',
    liquidGradient: ['#166534', '#22c55e'],
    foamColor: '#bbf7d0',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: false,
    accentColor: '#10b981',
    description: 'Matcha murni khas Jepang dengan tekstur creamy',
  },
  tea: {
    id: 'tea',
    name: 'Artisan Tea & Teh Tarik',
    tag: 'TEA SERIES',
    badgeEmoji: '🫖',
    badgeBg: 'bg-orange-950/80 border-orange-700/60',
    badgeText: 'text-orange-200',
    bgGradient: 'from-[#230d05] via-[#431407] to-[#7c2d12]',
    liquidGradient: ['#9a3412', '#ea580c'],
    foamColor: '#fed7aa',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: false,
    accentColor: '#f97316',
    description: 'Seduhan daun teh pilihan kaya aroma alami',
  },
  chocolate: {
    id: 'chocolate',
    name: 'Belgian Choco',
    tag: 'BELGIAN CHOCO',
    badgeEmoji: '🍫',
    badgeBg: 'bg-stone-950/80 border-stone-700/60',
    badgeText: 'text-amber-100',
    bgGradient: 'from-[#140b06] via-[#21120a] to-[#361c10]',
    liquidGradient: ['#3f200c', '#5c3116'],
    foamColor: '#e7d8ce',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: false,
    accentColor: '#b45309',
    description: 'Cokelat Belgia lezat dengan manis pas',
  },
  taro: {
    id: 'taro',
    name: 'Taro & Velvet',
    tag: 'CREAMY TARO',
    badgeEmoji: '🍠',
    badgeBg: 'bg-purple-950/80 border-purple-700/60',
    badgeText: 'text-purple-200',
    bgGradient: 'from-[#170526] via-[#2d0e46] to-[#4c1d70]',
    liquidGradient: ['#581c87', '#9333ea'],
    foamColor: '#f3e8ff',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: false,
    accentColor: '#a855f7',
    description: 'Rasa manis legit ubi ungu berpadu susu lembut',
  },
  boba: {
    id: 'boba',
    name: 'Boba & Brown Sugar',
    tag: 'BOBA SPECIAL',
    badgeEmoji: '🧋',
    badgeBg: 'bg-amber-950/80 border-amber-700/60',
    badgeText: 'text-amber-200',
    bgGradient: 'from-[#231206] via-[#3d1f0a] to-[#592c0c]',
    liquidGradient: ['#78350f', '#b45309'],
    foamColor: '#fef3c7',
    hasIce: true,
    hasBoba: true,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: false,
    accentColor: '#d97706',
    description: 'Topping boba kenyal dengan sirup gula aren legit',
  },
  fruit: {
    id: 'fruit',
    name: 'Fresh Refresher',
    tag: 'FRUIT REFRESHER',
    badgeEmoji: '🍓',
    badgeBg: 'bg-rose-950/80 border-rose-700/60',
    badgeText: 'text-rose-200',
    bgGradient: 'from-[#2a0410] via-[#4c0519] to-[#881337]',
    liquidGradient: ['#9f1239', '#e11d48'],
    foamColor: '#ffe4e6',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: true,
    hasLatteArt: false,
    accentColor: '#f43f5e',
    description: 'Kesegaran sari buah tropis penghilang dahaga',
  },
  milk: {
    id: 'milk',
    name: 'Milky & Vanilla',
    tag: 'MILK SERIES',
    badgeEmoji: '🥛',
    badgeBg: 'bg-zinc-950/80 border-zinc-700/60',
    badgeText: 'text-zinc-200',
    bgGradient: 'from-[#18181b] via-[#27272a] to-[#3f3f46]',
    liquidGradient: ['#52525b', '#71717a'],
    foamColor: '#fafafa',
    hasIce: true,
    hasBoba: false,
    hasSteam: false,
    hasFruitSlice: false,
    hasLatteArt: false,
    accentColor: '#a1a1aa',
    description: 'Krim susu lembut bercita rasa gurih manis',
  },
};

/**
 * Detects the most appropriate drink theme based on item name, category, or explicit theme
 */
export function resolveDrinkTheme(
  name: string,
  categoryName?: string,
  explicitTheme?: string
): DrinkThemeConfig {
  if (explicitTheme && DRINK_THEMES[explicitTheme]) {
    return DRINK_THEMES[explicitTheme];
  }

  const text = `${name} ${categoryName || ''}`.toLowerCase();

  if (text.includes('boba') || text.includes('bubble') || text.includes('pearl')) {
    return DRINK_THEMES.boba;
  }
  if (
    text.includes('matcha') ||
    text.includes('green tea') ||
    text.includes('greentea') ||
    text.includes('uji')
  ) {
    return DRINK_THEMES.matcha;
  }
  if (
    text.includes('taro') ||
    text.includes('ube') ||
    text.includes('purple') ||
    text.includes('lavender')
  ) {
    return DRINK_THEMES.taro;
  }
  if (
    text.includes('cokelat') ||
    text.includes('chocolate') ||
    text.includes('choco') ||
    text.includes('cocoa') ||
    text.includes('belgia') ||
    text.includes('milo') ||
    text.includes('mocha')
  ) {
    return DRINK_THEMES.chocolate;
  }
  if (
    text.includes('tea') ||
    text.includes('teh') ||
    text.includes('thai') ||
    text.includes('earl grey') ||
    text.includes('jasmine') ||
    text.includes('chamomile') ||
    text.includes('oolong')
  ) {
    return DRINK_THEMES.tea;
  }
  if (
    text.includes('berry') ||
    text.includes('straw') ||
    text.includes('lemon') ||
    text.includes('mangga') ||
    text.includes('mango') ||
    text.includes('lychee') ||
    text.includes('leci') ||
    text.includes('mojito') ||
    text.includes('fruit') ||
    text.includes('buah') ||
    text.includes('refresher') ||
    text.includes('yakult') ||
    text.includes('soda') ||
    text.includes('passion')
  ) {
    return DRINK_THEMES.fruit;
  }
  if (
    text.includes('susu') ||
    text.includes('milk') ||
    text.includes('vanilla') ||
    text.includes('caramel') ||
    text.includes('velvet') ||
    text.includes('creamy')
  ) {
    // If it mentions kopi or coffee, prefer coffee
    if (
      text.includes('kopi') ||
      text.includes('coffee') ||
      text.includes('espresso') ||
      text.includes('americano')
    ) {
      return DRINK_THEMES.coffee;
    }
    return DRINK_THEMES.milk;
  }

  // Default to coffee for coffee shop
  return DRINK_THEMES.coffee;
}

interface DrinkPlaceholderProps {
  name: string;
  categoryName?: string;
  theme?: string;
  aspect?: 'square' | 'video' | 'compact';
  className?: string;
  isAvailable?: boolean;
  isBestSeller?: boolean;
}

export function DrinkPlaceholder({
  name,
  categoryName,
  theme,
  aspect = 'square',
  className = '',
  isAvailable = true,
  isBestSeller = false,
}: DrinkPlaceholderProps) {
  const config = resolveDrinkTheme(name, categoryName, theme);
  const isVideo = aspect === 'video';
  const isCompact = aspect === 'compact';

  return (
    <div
      className={`relative w-full h-full select-none overflow-hidden bg-gradient-to-br ${config.bgGradient} flex flex-col items-center justify-between p-3 sm:p-4 ${className}`}
    >
      {/* Background Decorative Ambient Glow & Light Ripples */}
      <div
        className="absolute -top-10 -right-10 w-36 h-36 rounded-full blur-2xl opacity-20 pointer-events-none"
        style={{ backgroundColor: config.accentColor }}
      />
      <div
        className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full blur-2xl opacity-25 pointer-events-none"
        style={{ backgroundColor: config.liquidGradient[0] }}
      />

      {/* Subtle background radial pattern */}
      <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

      {/* Top Bar: Drink Tag Badge */}
      <div className="w-full flex items-center justify-between z-10">
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md border shadow-xs ${config.badgeBg} ${config.badgeText}`}
        >
          <span>{config.badgeEmoji}</span>
          <span>{config.tag}</span>
        </span>

        {isBestSeller && isAvailable && (
          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
            <Sparkles className="w-2.5 h-2.5" />
            <span>FAVORIT</span>
          </span>
        )}
      </div>

      {/* Centered Stylized Beverage Vector Illustration */}
      <div
        className={`relative flex items-center justify-center my-auto transition-transform duration-300 group-hover:scale-105 ${
          isVideo ? 'h-32 w-32' : isCompact ? 'h-16 w-16' : 'h-24 w-24 sm:h-28 sm:w-28'
        }`}
      >
        <svg
          viewBox="0 0 100 120"
          className="w-full h-full drop-shadow-[0_10px_15px_rgba(0,0,0,0.5)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Liquid Fill Gradient */}
            <linearGradient id={`liquid-${config.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={config.liquidGradient[1]} />
              <stop offset="100%" stopColor={config.liquidGradient[0]} />
            </linearGradient>

            {/* Cup Rim Highlight */}
            <linearGradient id={`glass-${config.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
              <stop offset="30%" stopColor="#ffffff" stopOpacity="0.1" />
              <stop offset="70%" stopColor="#ffffff" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.3" />
            </linearGradient>

            {/* Straw Gradient */}
            <linearGradient id={`straw-${config.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor={config.accentColor} />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>

          {/* Straw (slanted out of cup) */}
          <path
            d="M58 8 L72 -12"
            stroke={`url(#straw-${config.id})`}
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Cup Dome Lid */}
          <path
            d="M26 30 C26 18 74 18 74 30 Z"
            fill="rgba(255, 255, 255, 0.22)"
            stroke="rgba(255, 255, 255, 0.45)"
            strokeWidth="1.5"
          />
          {/* Lid Brim */}
          <rect
            x="22"
            y="30"
            width="56"
            height="4"
            rx="2"
            fill="rgba(255, 255, 255, 0.3)"
            stroke="rgba(255, 255, 255, 0.45)"
            strokeWidth="1"
          />

          {/* Cup Body Outline (Tapered Plastic Cup) */}
          <path
            d="M25 34 L32 110 C32.5 113 36 115 40 115 L60 115 C64 115 67.5 113 68 110 L75 34 Z"
            fill="rgba(255, 255, 255, 0.08)"
            stroke={`url(#glass-${config.id})`}
            strokeWidth="1.5"
          />

          {/* Liquid Fill */}
          <path
            d="M27 50 Q50 47 73 50 L67.5 109 C67 112 63.5 114 60 114 L40 114 C36.5 114 33 112 32.5 109 Z"
            fill={`url(#liquid-${config.id})`}
          />

          {/* Creamy Foam Layer / Wave */}
          {config.foamColor && (
            <path
              d="M27 50 Q38 46 50 49 Q62 52 73 50 L72 54 Q61 56 50 53 Q39 50 28 54 Z"
              fill={config.foamColor}
              opacity="0.85"
            />
          )}

          {/* Ice Cubes */}
          {config.hasIce && (
            <>
              {/* Ice cube 1 */}
              <rect
                x="38"
                y="56"
                width="14"
                height="14"
                rx="3"
                transform="rotate(15 45 63)"
                fill="rgba(255, 255, 255, 0.35)"
                stroke="rgba(255, 255, 255, 0.6)"
                strokeWidth="1"
              />
              {/* Ice cube 2 */}
              <rect
                x="52"
                y="66"
                width="12"
                height="12"
                rx="2.5"
                transform="rotate(-12 58 72)"
                fill="rgba(255, 255, 255, 0.3)"
                stroke="rgba(255, 255, 255, 0.55)"
                strokeWidth="1"
              />
              {/* Ice cube 3 */}
              <rect
                x="36"
                y="78"
                width="11"
                height="11"
                rx="2.5"
                transform="rotate(8 41 83)"
                fill="rgba(255, 255, 255, 0.25)"
                stroke="rgba(255, 255, 255, 0.5)"
                strokeWidth="0.8"
              />
            </>
          )}

          {/* Boba Pearls (for Boba / Brown sugar drinks) */}
          {config.hasBoba && (
            <g fill="#1f1308" stroke="#3b210c" strokeWidth="1">
              <circle cx="38" cy="106" r="4" />
              <circle cx="47" cy="107" r="4.2" />
              <circle cx="56" cy="106" r="4" />
              <circle cx="63" cy="105" r="3.8" />
              <circle cx="42" cy="99" r="3.9" />
              <circle cx="51" cy="98" r="4.1" />
              <circle cx="59" cy="99" r="3.7" />
              <circle cx="46" cy="91" r="3.5" />
            </g>
          )}

          {/* Fruit Slice for Refresher */}
          {config.hasFruitSlice && (
            <g transform="translate(48, 62) rotate(25)">
              <circle cx="0" cy="0" r="10" fill="#f43f5e" opacity="0.8" stroke="#ffe4e6" strokeWidth="1" />
              <circle cx="0" cy="0" r="7.5" fill="#fb7185" />
              <path d="M0 -7.5 L0 7.5 M-7.5 0 L7.5 0" stroke="#fff" strokeWidth="0.8" opacity="0.7" />
            </g>
          )}

          {/* Glass Specular Reflection */}
          <path
            d="M30 40 L35 105"
            stroke="rgba(255, 255, 255, 0.4)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Ambient Steam effect for Hot Drinks or Aroma */}
        <div className="absolute -top-3 text-amber-300/40 animate-pulse">
          <Sparkles className="w-4 h-4" />
        </div>
      </div>

      {/* Bottom Drink Name & Identifier Accent */}
      <div className="w-full text-center z-10 pt-1">
        <p className="text-[11px] font-bold text-white/90 truncate tracking-tight px-1 drop-shadow-sm">
          {name}
        </p>
        <span className="inline-block text-[9px] font-medium text-white/50 tracking-wider">
          Mainstay Signature
        </span>
      </div>

      {/* Out of Stock Dark Overlay */}
      {!isAvailable && (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center z-20">
          <span className="bg-rose-600 text-white px-3 py-1 rounded-full font-black text-xs tracking-wider shadow-lg border border-rose-400 animate-pulse">
            HABIS
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Universal Drink Visual Handler:
 * - If custom image URL is valid and loads -> displays the image.
 * - If custom image is missing or errors -> displays the DrinkPlaceholder.
 * - Supports customer preference to toggle placeholder illustrations or clean view.
 */
interface DrinkVisualProps {
  image?: string;
  name: string;
  categoryName?: string;
  theme?: string;
  aspect?: 'square' | 'video' | 'compact';
  isAvailable?: boolean;
  isBestSeller?: boolean;
  showIllustration?: boolean;
  className?: string;
}

export function DrinkVisual({
  image,
  name,
  categoryName,
  theme,
  aspect = 'square',
  isAvailable = true,
  isBestSeller = false,
  showIllustration = true,
  className = '',
}: DrinkVisualProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  // If no image URL is provided, or image failed to load, show placeholder
  const shouldShowPlaceholder = !image || image.trim() === '' || imageError || image === '/logo-512.png';

  if (shouldShowPlaceholder) {
    if (!showIllustration) {
      // Clean minimalist fallback when illustrations are toggled off
      const config = resolveDrinkTheme(name, categoryName, theme);
      return (
        <div
          className={`w-full h-full bg-gradient-to-br ${config.bgGradient} flex flex-col items-center justify-center p-4 relative ${className}`}
        >
          <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-sm mb-2">
            <Coffee className="w-8 h-8 text-amber-300" />
          </div>
          <span className="text-[11px] font-bold text-white/90 text-center line-clamp-1 px-2">
            {name}
          </span>
          <span className="text-[10px] text-white/60 uppercase font-semibold mt-0.5">
            {config.tag}
          </span>
          {!isAvailable && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center z-20">
              <span className="bg-rose-600 text-white px-3 py-1 rounded-full font-black text-xs tracking-wider shadow-lg">
                HABIS
              </span>
            </div>
          )}
        </div>
      );
    }

    return (
      <DrinkPlaceholder
        name={name}
        categoryName={categoryName}
        theme={theme}
        aspect={aspect}
        isAvailable={isAvailable}
        isBestSeller={isBestSeller}
        className={className}
      />
    );
  }

  // Real Image with Graceful Error Fallback
  return (
    <div className={`relative w-full h-full overflow-hidden bg-gray-100 ${className}`}>
      <img
        src={image}
        alt={name}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          imageLoaded ? 'opacity-100' : 'opacity-0'
        }`}
        onLoad={() => setImageLoaded(true)}
        onError={() => setImageError(true)}
      />

      {/* Loading Skeleton before real image loads */}
      {!imageLoaded && !imageError && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center">
          <ImageIcon className="w-8 h-8 text-gray-400" />
        </div>
      )}

      {/* Best Seller ribbon on real photo */}
      {isBestSeller && isAvailable && (
        <div className="absolute top-2 right-2 z-10">
          <span className="bg-orange-500 text-white px-2 py-1 rounded-lg font-bold text-[10px] shadow-sm flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" />
            BEST SELLER
          </span>
        </div>
      )}

      {/* Out of Stock overlay on real photo */}
      {!isAvailable && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
          <span className="bg-rose-600 text-white px-3 py-1 rounded-full font-bold text-xs tracking-wider">
            HABIS
          </span>
        </div>
      )}
    </div>
  );
}
