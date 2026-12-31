import React from 'react';
import { 
  X, 
  ChevronRight, 
  Sparkles 
} from 'lucide-react';
import { Category } from '../../types';
import { getCategoryIcon } from './CategoryNavigationTabs';

interface CategoryHeaderBannerProps {
  category: Category;
  itemCount: number;
  onResetToAll: () => void;
  onSelectCategory: (categoryId: string) => void;
  allCategories: Category[];
}

export const CategoryHeaderBanner: React.FC<CategoryHeaderBannerProps> = ({
  category,
  itemCount,
  onResetToAll,
  onSelectCategory,
  allCategories
}) => {
  const IconComponent = getCategoryIcon(category);

  // Find next category to allow quick sequential browsing
  const currentIndex = allCategories.findIndex(c => c.id === category.id);
  const nextCategory = currentIndex >= 0 && currentIndex < allCategories.length - 1 
    ? allCategories[currentIndex + 1] 
    : allCategories[0];

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/10 via-amber-100/40 to-orange-50 border border-amber-200/70 p-4 sm:p-5 mb-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
            <IconComponent className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">
                {category.name}
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500 text-white shadow-2xs">
                {itemCount} Menu
              </span>
            </div>
            <p className="text-xs text-gray-600 mt-0.5 line-clamp-1">
              {category.description || `Jelajahi sajian terbaik pilihan dalam kategori ${category.name}`}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-end sm:self-center">
          {nextCategory && nextCategory.id !== category.id && (
            <button
              type="button"
              onClick={() => onSelectCategory(nextCategory.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-gray-700 hover:text-amber-800 text-xs font-bold border border-amber-200/80 shadow-2xs transition-all cursor-pointer"
            >
              <span>Lanjut: {nextCategory.name}</span>
              <ChevronRight className="w-3.5 h-3.5 text-amber-600" />
            </button>
          )}

          <button
            type="button"
            onClick={onResetToAll}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            title="Kembali ke semua kategori"
          >
            <X className="w-3.5 h-3.5" />
            <span>Lihat Semua</span>
          </button>
        </div>
      </div>

      {/* Decorative accent icon */}
      <div className="absolute -right-3 -bottom-5 text-amber-500/10 pointer-events-none">
        <Sparkles className="w-24 h-24" />
      </div>
    </div>
  );
};
