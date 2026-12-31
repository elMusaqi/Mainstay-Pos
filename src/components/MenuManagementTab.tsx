import React, { useState } from 'react';
import { Menu, Category } from '../types';
import { addRecord, updateRecord } from '../lib/db';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Edit2,
  Sparkles,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import EditMenuModal from './EditMenuModal';

interface MenuManagementTabProps {
  menus: Menu[];
  categories: Category[];
  threshold: number;
  onThresholdChange: (newThreshold: number) => void;
  onRestock: (menuId: string, addQuantity: number) => Promise<void>;
  onUpdateMenu: (menuId: string, updated: Partial<Menu>) => Promise<void>;
  initialFilterLowStock?: boolean;
}

export default function MenuManagementTab({
  menus,
  categories,
  threshold,
  onThresholdChange,
  onRestock,
  onUpdateMenu,
  initialFilterLowStock = false,
}: MenuManagementTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low' | 'out' | 'safe'>(
    initialFilterLowStock ? 'low' : 'all'
  );
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [restockingId, setRestockingId] = useState<string | null>(null);

  const getEffectiveThreshold = (item: Menu) => item.lowStockThreshold ?? threshold;

  // Stock categories
  const lowStockItems = menus.filter((m) => (m.portionCount ?? 0) <= getEffectiveThreshold(m));
  const outOfStockItems = menus.filter((m) => (m.portionCount ?? 0) === 0);
  const safeItems = menus.filter((m) => (m.portionCount ?? 0) > getEffectiveThreshold(m));

  const filteredMenus = menus.filter((menu) => {
    // Filter by search query
    if (
      searchQuery.trim() &&
      !menu.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }

    // Filter by stock mode
    const limit = getEffectiveThreshold(menu);
    const stock = menu.portionCount ?? 0;
    if (filterMode === 'low') return stock <= limit;
    if (filterMode === 'out') return stock === 0;
    if (filterMode === 'safe') return stock > limit;
    return true;
  });

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const handleQuickRestock = async (menuId: string, qty: number) => {
    try {
      setRestockingId(menuId);
      await onRestock(menuId, qty);
    } catch (e) {
      console.error(e);
      alert('Gagal menambah stok.');
    } finally {
      setRestockingId(null);
    }
  };

  const handleToggleAvailability = async (menu: Menu) => {
    const nextVal = !menu.isAvailable;
    if (nextVal && (menu.portionCount ?? 0) === 0) {
      alert('Peringatan: Stok porsi masih 0. Harap tambah stok terlebih dahulu agar dapat diaktifkan.');
      return;
    }
    await onUpdateMenu(menu.id, { isAvailable: nextVal });
  };

  const handleSeedDefaultData = async () => {
    setSeeding(true);
    try {
      // Create categories
      const catKopiId = await addRecord<Category>('categories', { name: 'Kopi', order: 1 });
      const catNonKopiId = await addRecord<Category>('categories', { name: 'Non-Kopi', order: 2 });
      const catTeaId = await addRecord<Category>('categories', { name: 'Tea Series', order: 3 });

      // Seed varied menu items with distinct stock counts
      const sampleItems: Omit<Menu, 'id'>[] = [
        {
          categoryId: catKopiId,
          name: 'Kopi Susu Gula Aren',
          normalPrice: 18000,
          cogs: 9000,
          image: '',
          isAvailable: true,
          isBestSeller: true,
          isStampEligible: true,
          portionCount: 45, // Safe
        },
        {
          categoryId: catKopiId,
          name: 'Americano Ice Robusta',
          normalPrice: 15000,
          cogs: 6500,
          image: '',
          isAvailable: true,
          isBestSeller: false,
          isStampEligible: true,
          portionCount: 30, // Safe
        },
        {
          categoryId: catNonKopiId,
          name: 'Matcha Latte Creamy',
          normalPrice: 22000,
          cogs: 11000,
          image: '',
          isAvailable: true,
          isBestSeller: true,
          isStampEligible: true,
          portionCount: 4, // ⚠️ LOW STOCK (< 10)
        },
        {
          categoryId: catTeaId,
          name: 'Thai Tea Signature',
          normalPrice: 16000,
          cogs: 7500,
          image: '',
          isAvailable: true,
          isBestSeller: false,
          isStampEligible: true,
          portionCount: 7, // ⚠️ LOW STOCK (< 10)
        },
        {
          categoryId: catNonKopiId,
          name: 'Taro Milk Tea Boba',
          normalPrice: 20000,
          cogs: 10000,
          image: '',
          isAvailable: false,
          isBestSeller: false,
          isStampEligible: true,
          portionCount: 0, // 🚨 OUT OF STOCK
        },
        {
          categoryId: catNonKopiId,
          name: 'Cokelat Klasik Belgia',
          normalPrice: 20000,
          cogs: 9500,
          image: '',
          isAvailable: true,
          isBestSeller: true,
          isStampEligible: true,
          portionCount: 38, // Safe
        },
      ];

      for (const item of sampleItems) {
        await addRecord<Menu>('menus', item);
      }

      alert('Katalog menu dengan variasi status stok berhasil dimuat!');
    } catch (e) {
      console.error(e);
      alert('Gagal memuat data menu default.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Katalog Menu & Kontrol Stok</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Kelola ketersediaan, porsi harian, dan peringatan stok otomatis
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSeedDefaultData}
            disabled={seeding}
            className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            {seeding ? 'Memuat...' : 'Muat Sampel Data Menu'}
          </button>
        </div>
      </div>

      {/* Configurable Low-Stock Alert & Control Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-xl shrink-0 ${
                lowStockItems.length > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {lowStockItems.length > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-gray-900 text-base">
                  Konfigurasi Ambang Batas Peringatan Stok (Threshold)
                </span>
                {lowStockItems.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    {lowStockItems.length} Menu Di Bawah Ambang
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Item menu dengan porsi ≤{' '}
                <span className="font-bold text-gray-800">{threshold} porsi</span> akan disorot
                dengan latar belakang peringatan berwarna amber/merah.
              </p>
            </div>
          </div>

          {/* Stepper and Presets */}
          <div className="flex items-center gap-3 self-start lg:self-auto bg-gray-50 p-1.5 rounded-xl border border-gray-200">
            <span className="text-xs font-medium text-gray-600 pl-2">Ambang Batas:</span>
            <div className="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden shadow-2xs">
              <button
                onClick={() => onThresholdChange(Math.max(1, threshold - 1))}
                className="px-2.5 py-1 text-gray-600 hover:bg-gray-100 text-xs font-bold transition-colors"
                title="Kurangi 1"
              >
                -
              </button>
              <input
                type="number"
                min="1"
                max="500"
                value={threshold}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val >= 0) onThresholdChange(val);
                }}
                className="w-14 text-center font-bold text-xs text-gray-900 py-1 focus:outline-none"
              />
              <button
                onClick={() => onThresholdChange(threshold + 1)}
                className="px-2.5 py-1 text-gray-600 hover:bg-gray-100 text-xs font-bold transition-colors"
                title="Tambah 1"
              >
                +
              </button>
            </div>

            <div className="flex items-center gap-1">
              {[5, 10, 15, 20].map((preset) => (
                <button
                  key={preset}
                  onClick={() => onThresholdChange(preset)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors ${
                    threshold === preset
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filter Pills & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                filterMode === 'all'
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Semua Menu ({menus.length})
            </button>

            <button
              onClick={() => setFilterMode('low')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                filterMode === 'low'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : lowStockItems.length > 0
                  ? 'bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Stok Rendah ({lowStockItems.length})</span>
            </button>

            <button
              onClick={() => setFilterMode('out')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                filterMode === 'out'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : outOfStockItems.length > 0
                  ? 'bg-rose-100 text-rose-800 hover:bg-rose-200 border border-rose-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Habis ({outOfStockItems.length})</span>
            </button>

            <button
              onClick={() => setFilterMode('safe')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                filterMode === 'safe'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Aman ({safeItems.length})</span>
            </button>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama menu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Catalog Table with Dynamic Low-Stock Row Highlighting */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Menu & Kategori</th>
                <th className="px-6 py-4">Harga / HPP</th>
                <th className="px-6 py-4">Sisa Stok (Porsi)</th>
                <th className="px-6 py-4">Status Kasir</th>
                <th className="px-6 py-4 text-right">Aksi Restock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/80">
              {filteredMenus.map((menu) => {
                const effectiveThreshold = getEffectiveThreshold(menu);
                const stock = menu.portionCount ?? 0;
                const isOut = stock === 0;
                const isLow = stock <= effectiveThreshold;

                return (
                  <tr
                    key={menu.id}
                    className={`transition-colors ${
                      isOut
                        ? 'bg-rose-50/70 border-l-4 border-l-rose-500 hover:bg-rose-100/50'
                        : isLow
                        ? 'bg-amber-50/70 border-l-4 border-l-amber-500 hover:bg-amber-100/50'
                        : 'hover:bg-gray-50/80'
                    }`}
                  >
                    {/* Name & Category */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div>
                          <div className="font-bold text-gray-900 flex items-center gap-2">
                            <span>{menu.name}</span>
                            {isOut ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                <AlertCircle className="w-3 h-3" /> HABIS
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 animate-pulse">
                                <AlertTriangle className="w-3 h-3" /> MENIPIS
                              </span>
                            ) : null}
                          </div>
                          <span className="text-xs text-gray-500 font-medium">
                            {categoryMap.get(menu.categoryId) || 'Minuman'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Price & COGS */}
                    <td className="px-6 py-4">
                      <div className="text-gray-900 font-semibold">
                        Rp {(menu.normalPrice || 0).toLocaleString('id-ID')}
                      </div>
                      {menu.cogs ? (
                        <div className="text-[11px] text-gray-400">
                          HPP: Rp {(menu.cogs || 0).toLocaleString('id-ID')}
                        </div>
                      ) : null}
                    </td>

                    {/* Stock Count with Visual Badges */}
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${
                              isOut
                                ? 'bg-rose-100 text-rose-700 border-rose-300'
                                : isLow
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {isOut ? (
                              <AlertCircle className="w-3.5 h-3.5" />
                            ) : isLow ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {stock} porsi
                            </span>
                          </span>

                          <span className="text-[11px] text-gray-400">
                            Min: {effectiveThreshold}
                          </span>
                        </div>

                        {/* Visual progress bar */}
                        <div className="w-28 bg-gray-200 rounded-full h-1.5 overflow-hidden mt-0.5">
                          <div
                            className={`h-full rounded-full ${
                              isOut ? 'bg-rose-500 w-full' : isLow ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{
                              width: isOut
                                ? '100%'
                                : `${Math.min(100, Math.max(10, Math.round((stock / (effectiveThreshold * 2)) * 100)))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Status Toggle */}
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleToggleAvailability(menu)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          menu.isAvailable && stock > 0
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {menu.isAvailable && stock > 0 ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Tersedia</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-gray-500" />
                            <span>Nonaktif</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions & Inline Quick Restock */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          disabled={restockingId === menu.id}
                          onClick={() => handleQuickRestock(menu.id, 10)}
                          className="px-2 py-1 bg-white hover:bg-amber-50 text-gray-700 hover:text-amber-800 border border-gray-200 hover:border-amber-300 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-0.5"
                          title="Tambah 10 porsi"
                        >
                          <Plus className="w-3 h-3 text-amber-600" />
                          <span>10</span>
                        </button>

                        <button
                          disabled={restockingId === menu.id}
                          onClick={() => handleQuickRestock(menu.id, 25)}
                          className="px-2 py-1 bg-white hover:bg-amber-50 text-gray-700 hover:text-amber-800 border border-gray-200 hover:border-amber-300 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-0.5"
                          title="Tambah 25 porsi"
                        >
                          <Plus className="w-3 h-3 text-amber-600" />
                          <span>25</span>
                        </button>

                        <button
                          onClick={() => setEditingMenu(menu)}
                          className="p-1.5 text-gray-500 hover:text-amber-700 hover:bg-gray-100 rounded-lg transition-colors ml-1"
                          title="Edit detail menu dan porsi"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredMenus.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <Package className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="font-semibold text-gray-700">Tidak ada menu yang sesuai</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {filterMode !== 'all'
                        ? 'Coba ganti filter stok atau kata kunci pencarian.'
                        : 'Belum ada menu di database.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Menu Modal */}
      {editingMenu && (
        <EditMenuModal
          menu={editingMenu}
          categories={categories}
          globalThreshold={threshold}
          onClose={() => setEditingMenu(null)}
          onSave={onUpdateMenu}
        />
      )}
    </div>
  );
}
