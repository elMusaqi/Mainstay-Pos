import React, { useRef, useEffect } from 'react';
import { 
  Coffee, 
  CupSoda, 
  Cookie, 
  Milk, 
  Sparkles, 
  LayoutGrid, 
  ChevronLeft, 
  ChevronRight, 
  Flame, 
  Cake, 
  UtensilsCrossed, 
  Tag
} from 'lucide-react';
import { Category, Menu } from '../../types';

export interface CategoryNavigationTabsProps {
  categories: Category[];
  menus: Menu[];
  activeCategory: string;
  onSelectCategory: (categoryId: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  className?: string;
}

/**
 * Maps category IDs or names to intuitive Lucide icons
 */
export function getCategoryIcon(cat: { id?: string; name?: string; icon?: string }) {
  const name = (cat.name || '').toLowerCase();
  const id = (cat.id || '').toLowerCase();
  const icon = (cat.icon || '').toLowerCase();

  if (icon === 'coffee' || name.includes('coffee') || name.includes('kopi') || id.includes('coffee')) {
    return Coffee;
  }
  if (icon === 'cup-soda' || icon === 'tea' || name.includes('tea') || name.includes('teh') || id.includes('tea')) {
    return CupSoda;
  }
  if (icon === 'cookie' || icon === 'snack' || name.includes('snack') || name.includes('camilan') || name.includes('makanan') || name.includes('bites') || id.includes('snack')) {
    return Cookie;
  }
  if (icon === 'milk' || name.includes('milk') || name.includes('susu') || name.includes('creamy') || id.includes('milk') || id.includes('creamy')) {
    return Milk;
  }
  if (icon === 'sparkles' || name.includes('signature') || name.includes('andalan') || name.includes('spesial') || id.includes('signature')) {
    return Sparkles;
  }
  if (name.includes('cake') || name.includes('kue') || name.includes('pastry') || name.includes('dessert') || name.includes('bakery')) {
    return Cake;
  }
  if (name.includes('mie') || name.includes('noodle') || name.includes('food')) {
    return UtensilsCrossed;
  }
  if (name.includes('bestseller') || name.includes('favorit') || name.includes('populer')) {
    return Flame;
  }
  return Tag;
}

/**
 * Intelligent helper to resolve a menu's category ID matching the available categories list
 */
export function resolveMenuCategoryId(menu: Menu, categories: Category[]): string {
  // 1. Direct match by categoryId
  if (menu.categoryId && categories.some(c => c.id === menu.categoryId)) {
    return menu.categoryId;
  }

  // 2. Direct match by category name or id (case-insensitive)
  const menuCatName = ((menu as any).category || menu.categoryId || '').toLowerCase().trim();
  if (menuCatName) {
    const found = categories.find(c => 
      c.id.toLowerCase() === menuCatName || 
      c.name.toLowerCase() === menuCatName
    );
    if (found) return found.id;
  }

  // 3. Fallback inference by menu name keywords
  const n = (menu.name || '').toLowerCase();
  if (n.includes('kopi') || n.includes('coffee') || n.includes('espresso') || n.includes('americano') || n.includes('latte') || n.includes('macchiato') || n.includes('cold brew') || n.includes('cappuccino')) {
    const coffeeCat = categories.find(c => c.id === 'cat_coffee' || c.name.toLowerCase().includes('coffee') || c.name.toLowerCase().includes('kopi'));
    if (coffeeCat) return coffeeCat.id;
  }
  if (n.includes('tea') || n.includes('teh') || n.includes('matcha')) {
    const teaCat = categories.find(c => c.id === 'cat_tea' || c.name.toLowerCase().includes('tea') || c.name.toLowerCase().includes('teh'));
    if (teaCat) return teaCat.id;
  }
  if (n.includes('mie') || n.includes('pukis') || n.includes('snack') || n.includes('roti') || n.includes('toast') || n.includes('fries') || n.includes('croissant') || n.includes('bites') || n.includes('camilan') || n.includes('makanan')) {
    const snackCat = categories.find(c => c.id === 'cat_snacks' || c.name.toLowerCase().includes('snack') || c.name.toLowerCase().includes('makanan') || c.name.toLowerCase().includes('bites'));
    if (snackCat) return snackCat.id;
  }
  if (n.includes('milk') || n.includes('susu') || n.includes('taro') || n.includes('choco') || n.includes('cokelat') || n.includes('vanilla') || n.includes('boba')) {
    const milkCat = categories.find(c => c.id === 'cat_milky' || c.name.toLowerCase().includes('milk') || c.name.toLowerCase().includes('creamy'));
    if (milkCat) return milkCat.id;
  }

  return menu.categoryId || 'other';
}

/**
 * Standard default categories if database has no categories yet
 */
export const DEFAULT_FALLBACK_CATEGORIES: Category[] = [
  { id: 'cat_coffee', name: 'Coffee', order: 1, icon: 'coffee', description: 'Espresso blend segar & cold brew pilihan' },
  { id: 'cat_tea', name: 'Tea', order: 2, icon: 'cup-soda', description: 'Artisan tea & racikan teh buah segar' },
  { id: 'cat_snacks', name: 'Snacks', order: 3, icon: 'cookie', description: 'Camilan lezat & makanan pendamping' },
  { id: 'cat_milky', name: 'Milky & Creamy', order: 4, icon: 'milk', description: 'Minuman susu creamy & rasa favorit' },
  { id: 'cat_signature', name: 'Signature', order: 5, icon: 'sparkles', description: 'Menu racikan andalan khas Mainstay' }
];

export const CategoryNavigationTabs: React.FC<CategoryNavigationTabsProps> = ({
  categories,
  menus,
  activeCategory,
  onSelectCategory,
  className = ''
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);

  // Use provided categories or standard fallback if empty
  const activeCategoriesList = categories.length > 0 ? categories : DEFAULT_FALLBACK_CATEGORIES;

  // Auto-scroll active tab into view
  useEffect(() => {
    if (activeTabRef.current && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const tab = activeTabRef.current;
      const scrollLeft = tab.offsetLeft - container.offsetWidth / 2 + tab.offsetWidth / 2;
      container.scrollTo({ left: Math.max(0, scrollLeft), behavior: 'smooth' });
    }
  }, [activeCategory]);

  const scrollLeft = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -220, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 220, behavior: 'smooth' });
    }
  };

  // Calculate counts for each category accurately
  const getCategoryCount = (categoryId: string) => {
    if (categoryId === 'all') return menus.length;
    return menus.filter(m => resolveMenuCategoryId(m, activeCategoriesList) === categoryId).length;
  };

  return (
    <div className={`relative group/tabs ${className}`}>
      {/* Optional Left Scroll Arrow for desktop */}
      <button
        type="button"
        onClick={scrollLeft}
        aria-label="Scroll kategori ke kiri"
        className="hidden sm:flex absolute -left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[#FFFDF9]/95 backdrop-blur border border-[#EADACA] shadow-md items-center justify-center text-[#5D4D42] hover:text-[#231710] hover:scale-105 active:scale-95 transition-all cursor-pointer opacity-0 group-hover/tabs:opacity-100"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* Tabs Container with Scroll Snap */}
      <div
        ref={scrollContainerRef}
        className="flex overflow-x-auto snap-x snap-proximity gap-2 py-1 no-scrollbar scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0 items-center"
      >
        {/* 'Semua' Tab */}
        <button
          ref={activeCategory === 'all' ? activeTabRef : null}
          onClick={() => onSelectCategory('all')}
          className={`snap-start min-h-[38px] px-4 py-2 rounded-full whitespace-nowrap text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 select-none active:scale-95 ${
            activeCategory === 'all'
              ? 'bg-[#231710] text-[#FFFDF9] shadow-[0_4px_12px_rgba(35,23,16,0.22)]'
              : 'bg-[#FFFDF9]/85 text-[#3B2A20] hover:bg-[#F3E6D8] border border-[#E7D8C8]'
          }`}
        >
          <span>Semua</span>
          <span
            className={`text-[10px] font-bold tabular-nums opacity-75`}
          >
            {getCategoryCount('all')}
          </span>
        </button>

        {/* Dynamic Category Tabs */}
        {activeCategoriesList.map((cat, idx) => {
          const count = getCategoryCount(cat.id);
          const isActive = activeCategory === cat.id;
          const uniqueKey = cat.id ? `cat-tab-${cat.id}` : `cat-tab-${cat.name || idx}`;

          return (
            <button
              key={uniqueKey}
              ref={isActive ? activeTabRef : null}
              onClick={() => onSelectCategory(cat.id)}
              className={`snap-start min-h-[38px] px-4 py-2 rounded-full whitespace-nowrap text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 select-none active:scale-95 ${
                isActive
                  ? 'bg-[#231710] text-[#FFFDF9] shadow-[0_4px_12px_rgba(35,23,16,0.22)]'
                  : 'bg-[#FFFDF9]/85 text-[#3B2A20] hover:bg-[#F3E6D8] border border-[#E7D8C8]'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-[10px] font-bold tabular-nums opacity-70">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional Right Scroll Arrow for desktop */}
      <button
        type="button"
        onClick={scrollRight}
        aria-label="Scroll kategori ke kanan"
        className="hidden sm:flex absolute -right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[#FFFDF9]/95 backdrop-blur border border-[#EADACA] shadow-md items-center justify-center text-[#5D4D42] hover:text-[#231710] hover:scale-105 active:scale-95 transition-all cursor-pointer opacity-0 group-hover/tabs:opacity-100"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
