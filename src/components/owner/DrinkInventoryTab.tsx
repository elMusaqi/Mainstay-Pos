import React, { useState, useMemo } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { updateRecord } from '../../lib/db';
import { Menu, Category } from '../../types';
import {
  CupSoda,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  RotateCcw,
  SlidersHorizontal,
  Plus,
  Minus,
  Sparkles,
  RefreshCw,
  Layers,
  ArrowUpDown,
  Filter,
  Check,
  AlertCircle,
  Save,
  Coffee,
  Boxes,
  Zap,
  Tag,
  ChevronDown
} from 'lucide-react';

export default function DrinkInventoryTab() {
  const { menus, categories } = useDataStore();
  const { showToast } = useStore();

  // Search, Category, Status & Sort state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'low' | 'empty' | 'disabled'>('all');
  const [sortBy, setSortBy] = useState<'stock-asc' | 'stock-desc' | 'name-asc' | 'price-desc'>('stock-asc');

  // Quick Inline Edit State
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [customStockValue, setCustomStockValue] = useState<string>('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Global low stock threshold setting
  const [globalThreshold, setGlobalThreshold] = useState<number>(() => {
    const saved = localStorage.getItem('mainstay_low_stock_threshold');
    return saved ? parseInt(saved, 10) || 10 : 10;
  });
  const [showThresholdSettings, setShowThresholdSettings] = useState(false);

  const getEffectiveThreshold = (item: Menu) => item.lowStockThreshold ?? globalThreshold;

  // Category map for quick lookup
  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  // Summary Metrics calculation
  const metrics = useMemo(() => {
    const total = menus.length;
    const available = menus.filter((m) => m.isAvailable && (m.portionCount ?? 0) > 0).length;
    const lowStock = menus.filter(
      (m) => (m.portionCount ?? 0) > 0 && (m.portionCount ?? 0) <= getEffectiveThreshold(m)
    ).length;
    const outOfStock = menus.filter((m) => (m.portionCount ?? 0) === 0).length;
    const disabled = menus.filter((m) => !m.isAvailable).length;
    const totalServings = menus.reduce((acc, m) => acc + (m.portionCount ?? 0), 0);

    return {
      total,
      available,
      lowStock,
      outOfStock,
      disabled,
      totalServings,
    };
  }, [menus, globalThreshold]);

  // Filter and sort items
  const filteredMenus = useMemo(() => {
    return menus
      .filter((menu) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = menu.name.toLowerCase().includes(q);
          const catName = categoryMap.get(menu.categoryId)?.toLowerCase() || '';
          const matchesCategory = catName.includes(q);
          if (!matchesName && !matchesCategory) return false;
        }

        // Category filter
        if (selectedCategory !== 'all' && menu.categoryId !== selectedCategory) {
          return false;
        }

        // Status filter
        const threshold = getEffectiveThreshold(menu);
        const stock = menu.portionCount ?? 0;
        if (statusFilter === 'available') {
          return menu.isAvailable && stock > 0;
        }
        if (statusFilter === 'low') {
          return stock > 0 && stock <= threshold;
        }
        if (statusFilter === 'empty') {
          return stock === 0;
        }
        if (statusFilter === 'disabled') {
          return !menu.isAvailable;
        }

        return true;
      })
      .sort((a, b) => {
        const stockA = a.portionCount ?? 0;
        const stockB = b.portionCount ?? 0;
        if (sortBy === 'stock-asc') return stockA - stockB;
        if (sortBy === 'stock-desc') return stockB - stockA;
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name, 'id-ID');
        if (sortBy === 'price-desc') return (b.normalPrice || 0) - (a.normalPrice || 0);
        return 0;
      });
  }, [menus, searchQuery, selectedCategory, statusFilter, sortBy, categoryMap, globalThreshold]);

  // Toggle availability handler
  const handleToggleAvailability = async (menu: Menu) => {
    const nextAvailability = !menu.isAvailable;
    setUpdatingId(menu.id);
    try {
      // If turning on and stock is 0, offer automatic 10 servings or keep 0 with warning
      let updatedPortions = menu.portionCount ?? 0;
      if (nextAvailability && updatedPortions === 0) {
        updatedPortions = 15; // Set reasonable initial portions so it can be ordered
      }

      await updateRecord<Menu>('menus', menu.id, {
        isAvailable: nextAvailability,
        portionCount: updatedPortions,
      });

      showToast(
        nextAvailability
          ? `${menu.name} sekarang TERSEDIA (${updatedPortions} porsi)`
          : `${menu.name} ditandai HABIS / NONAKTIF`
      );
    } catch (err: any) {
      alert(`Gagal mengubah ketersediaan: ${err.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  // Adjust portion quantity by delta (+1, -1, +5, +10, etc.)
  const handleAdjustQuantity = async (menu: Menu, delta: number) => {
    const current = menu.portionCount ?? 0;
    const nextStock = Math.max(0, current + delta);
    setUpdatingId(menu.id);
    try {
      await updateRecord<Menu>('menus', menu.id, {
        portionCount: nextStock,
        // Auto-enable if adding stock to empty item
        isAvailable: nextStock > 0 ? true : menu.isAvailable,
      });
      showToast(`Stok ${menu.name} diperbarui: ${nextStock} porsi`);
    } catch (err: any) {
      alert(`Gagal memperbarui stok: ${err.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  // Save direct numeric input
  const handleSaveCustomStock = async (menu: Menu) => {
    const parsed = parseInt(customStockValue, 10);
    if (isNaN(parsed) || parsed < 0) {
      alert('Masukkan jumlah stok porsi yang valid (angka 0 atau lebih).');
      return;
    }
    setUpdatingId(menu.id);
    try {
      await updateRecord<Menu>('menus', menu.id, {
        portionCount: parsed,
        isAvailable: parsed > 0 ? true : menu.isAvailable,
      });
      showToast(`Stok ${menu.name} disimpan: ${parsed} porsi`);
      setEditingStockId(null);
      setCustomStockValue('');
    } catch (err: any) {
      alert(`Gagal menyimpan stok: ${err.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  // Batch action: Set all filtered items as available
  const handleBatchSetAvailable = async () => {
    if (!confirm(`Aktifkan ketersediaan untuk ${filteredMenus.length} menu yang sedang ditampilkan?`)) {
      return;
    }
    try {
      for (const item of filteredMenus) {
        const nextStock = (item.portionCount ?? 0) === 0 ? 15 : item.portionCount;
        await updateRecord<Menu>('menus', item.id, {
          isAvailable: true,
          portionCount: nextStock,
        });
      }
      showToast(`${filteredMenus.length} menu berhasil diaktifkan`);
    } catch (err: any) {
      alert(`Gagal mengubah batch: ${err.message}`);
    }
  };

  // Batch action: Restock +20 portions for all low stock items
  const handleBatchRestockLowStock = async () => {
    const lowItems = menus.filter((m) => (m.portionCount ?? 0) <= getEffectiveThreshold(m));
    if (lowItems.length === 0) {
      alert('Semua menu minuman saat ini berada di atas ambang batas stok.');
      return;
    }
    if (!confirm(`Tambahkan +20 porsi untuk ${lowItems.length} menu yang stoknya menipis?`)) {
      return;
    }
    try {
      for (const item of lowItems) {
        await updateRecord<Menu>('menus', item.id, {
          portionCount: (item.portionCount ?? 0) + 20,
          isAvailable: true,
        });
      }
      showToast(`Berhasil restock +20 porsi ke ${lowItems.length} menu`);
    } catch (err: any) {
      alert(`Gagal restock masal: ${err.message}`);
    }
  };

  return (
    <div id="drink-inventory-management-tab" className="space-y-6">
      {/* Top Header & Overview */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-200/90 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <CupSoda className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black text-gray-900 tracking-tight">
                  Manajemen Stok & Ketersediaan Minuman
                </h2>
                <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-200">
                  Real-time POS & Self-Order
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Kelola status ketersediaan (on/off) dan jumlah sisa porsi minuman secara langsung
              </p>
            </div>
          </div>

          {/* Quick Batch Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleBatchRestockLowStock}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs border border-amber-200 transition-colors cursor-pointer shadow-2xs"
              title="Tambah +20 porsi ke semua menu yang stoknya menipis"
            >
              <Zap className="w-3.5 h-3.5 text-amber-700" />
              <span>Restock Menipis (+20)</span>
            </button>

            <button
              type="button"
              onClick={handleBatchSetAvailable}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-xs border border-emerald-200 transition-colors cursor-pointer shadow-2xs"
              title="Aktifkan semua menu yang sedang difilter"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>Aktifkan Semua</span>
            </button>

            <button
              type="button"
              onClick={() => setShowThresholdSettings(!showThresholdSettings)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
              title="Ubah ambang batas peringatan stok menipis"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-gray-600" />
              <span>Batas Alert ({globalThreshold})</span>
            </button>
          </div>
        </div>

        {/* Expandable Threshold Settings Box */}
        {showThresholdSettings && (
          <div className="mt-4 p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-amber-900">
                Ambang Batas Peringatan Stok Menipis Global:
              </span>
              <p className="text-amber-800 text-[11px] mt-0.5">
                Menu dengan jumlah porsi di bawah angka ini akan otomatis ditandai sebagai "Stok Menipis".
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                max="100"
                value={globalThreshold}
                onChange={(e) => {
                  const val = Math.max(1, parseInt(e.target.value, 10) || 10);
                  setGlobalThreshold(val);
                  localStorage.setItem('mainstay_low_stock_threshold', String(val));
                }}
                className="w-20 px-3 py-1.5 bg-white rounded-xl border border-amber-300 font-bold text-gray-900 text-center"
              />
              <span className="text-amber-900 font-semibold">Porsi</span>
              <button
                type="button"
                onClick={() => setShowThresholdSettings(false)}
                className="px-3 py-1.5 bg-amber-600 text-white font-bold rounded-xl hover:bg-amber-700"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </div>

      {/* KPI Cards Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        <div className="p-4 bg-white rounded-2xl border border-gray-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-gray-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Menu</span>
            <Boxes className="w-4 h-4 text-gray-400" />
          </div>
          <div className="text-xl font-black text-gray-900">{metrics.total} Varian</div>
          <span className="text-[10px] text-gray-500 mt-0.5 block">{metrics.totalServings} total porsi</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-gray-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Siap Jual</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-black text-emerald-700">{metrics.available} Menu</div>
          <span className="text-[10px] text-emerald-600 mt-0.5 block">Tersedia di Kasir & QR</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-gray-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-amber-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Stok Menipis</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl font-black text-amber-700">{metrics.lowStock} Menu</div>
          <span className="text-[10px] text-amber-600 mt-0.5 block">≤ {globalThreshold} porsi tersisa</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-gray-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-rose-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Habis Total</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black text-rose-700">{metrics.outOfStock} Menu</div>
          <span className="text-[10px] text-rose-600 mt-0.5 block">0 porsi tersisa</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-gray-200/80 shadow-2xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-gray-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Nonaktif Manual</span>
            <Tag className="w-4 h-4 text-gray-400" />
          </div>
          <div className="text-xl font-black text-gray-700">{metrics.disabled} Menu</div>
          <span className="text-[10px] text-gray-500 mt-0.5 block">Ketersediaan dimatikan</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-200/90 shadow-2xs space-y-3.5">
        {/* Row 1: Search & Sort */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama minuman atau kategori..."
              className="w-full pl-10 pr-10 py-2.5 rounded-2xl border border-gray-200 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-500 flex items-center gap-1 shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5" />
              Urutkan:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-hidden cursor-pointer"
            >
              <option value="stock-asc">Stok Paling Sedikit (Prioritas)</option>
              <option value="stock-desc">Stok Terbanyak</option>
              <option value="name-asc">Nama Minuman (A - Z)</option>
              <option value="price-desc">Harga Tertinggi</option>
            </select>
          </div>
        </div>

        {/* Row 2: Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <span className="text-gray-400 font-bold text-[11px] mr-1 shrink-0 flex items-center gap-1">
            <Coffee className="w-3 h-3" />
            Kategori:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Semua ({menus.length})
          </button>
          {categories.map((cat) => {
            const count = menus.filter((m) => m.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Row 3: Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs border-t border-gray-100 pt-2.5">
          <span className="text-gray-400 font-bold text-[11px] mr-1 shrink-0 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Status:
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Semua ({menus.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('available')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'available'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            Tersedia Saja ({metrics.available})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('low')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'low'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            Stok Menipis ({metrics.lowStock})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('empty')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'empty'
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            Habis (0) ({metrics.outOfStock})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('disabled')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'disabled'
                ? 'bg-gray-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Nonaktif ({metrics.disabled})
          </button>
        </div>
      </div>

      {/* Drink Items Table / List */}
      <div className="bg-white rounded-3xl border border-gray-200/90 shadow-2xs overflow-hidden">
        {/* Table Header (Desktop) */}
        <div className="hidden lg:grid grid-cols-12 gap-4 px-6 py-3.5 bg-gray-50/80 border-b border-gray-100 text-[11px] font-black uppercase tracking-wider text-gray-500">
          <div className="col-span-4">Informasi Menu Minuman</div>
          <div className="col-span-2 text-center">Status Ketersediaan</div>
          <div className="col-span-3 text-center">Jumlah Sisa Porsi (Stok)</div>
          <div className="col-span-3 text-right">Aksi Cepat Restock</div>
        </div>

        {/* Menu Items List */}
        <div className="divide-y divide-gray-100">
          {filteredMenus.length > 0 ? (
            filteredMenus.map((menu) => {
              const stock = menu.portionCount ?? 0;
              const threshold = getEffectiveThreshold(menu);
              const isLow = stock > 0 && stock <= threshold;
              const isEmpty = stock === 0;
              const isUpdating = updatingId === menu.id;
              const catName = categoryMap.get(menu.categoryId) || 'Minuman';

              return (
                <div
                  key={menu.id}
                  className={`p-4 sm:p-5 lg:px-6 transition-colors hover:bg-amber-50/30 ${
                    !menu.isAvailable ? 'bg-gray-50/60 opacity-90' : ''
                  }`}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                    {/* Column 1: Info Menu (Name, Category, Price, Image) */}
                    <div className="lg:col-span-4 flex items-center gap-3">
                      {/* Thumbnail */}
                      <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0 relative flex items-center justify-center">
                        {menu.image ? (
                          <img
                            src={menu.image}
                            alt={menu.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Coffee className="w-6 h-6 text-gray-400" />
                        )}
                        {!menu.isAvailable && (
                          <div className="absolute inset-0 bg-black/50 backdrop-blur-2xs flex items-center justify-center text-white text-[10px] font-black tracking-tight uppercase">
                            Tutup
                          </div>
                        )}
                      </div>

                      {/* Text details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-extrabold text-sm sm:text-base text-gray-900 tracking-tight truncate">
                            {menu.name}
                          </h4>
                          {menu.isBestSeller && (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                              Best Seller
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                          <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-semibold text-[11px]">
                            {catName}
                          </span>
                          <span className="font-bold text-gray-900">
                            Rp {menu.normalPrice.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Column 2: Availability Toggle */}
                    <div className="lg:col-span-2 flex flex-col sm:flex-row lg:flex-col items-start lg:items-center justify-center gap-2">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(menu)}
                          disabled={isUpdating}
                          className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                            menu.isAvailable ? 'bg-emerald-500' : 'bg-gray-300'
                          } ${isUpdating ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title={menu.isAvailable ? 'Klik untuk nonaktifkan' : 'Klik untuk aktifkan'}
                        >
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              menu.isAvailable ? 'translate-x-6' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <div className="flex flex-col">
                          <span
                            className={`text-xs font-black ${
                              menu.isAvailable ? 'text-emerald-700' : 'text-gray-500'
                            }`}
                          >
                            {menu.isAvailable ? 'Tersedia' : 'Nonaktif'}
                          </span>
                          <span className="text-[10px] text-gray-400">
                            {menu.isAvailable ? 'Muncul di Menu' : 'Sembunyi / Habis'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Column 3: Stock Portion Count & Status */}
                    <div className="lg:col-span-3 flex flex-col items-start lg:items-center justify-center gap-1.5">
                      {/* Status badge */}
                      <div className="flex items-center gap-2">
                        {isEmpty ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full border border-rose-200">
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                            <span>Habis (0 Porsi)</span>
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full border border-amber-200 animate-pulse">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Stok Menipis ({stock} Porsi)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black bg-emerald-100 text-emerald-900 px-2.5 py-1 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Aman ({stock} Porsi)</span>
                          </span>
                        )}
                      </div>

                      {/* Direct inline edit */}
                      {editingStockId === menu.id ? (
                        <div className="flex items-center gap-1.5 mt-1">
                          <input
                            type="number"
                            min="0"
                            value={customStockValue}
                            onChange={(e) => setCustomStockValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveCustomStock(menu);
                              if (e.key === 'Escape') setEditingStockId(null);
                            }}
                            autoFocus
                            className="w-20 px-2 py-1 text-xs font-black text-center border-2 border-amber-500 rounded-lg focus:outline-hidden bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveCustomStock(menu)}
                            disabled={isUpdating}
                            className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                            title="Simpan"
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStockId(null)}
                            className="p-1.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 cursor-pointer"
                            title="Batal"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500">
                            Sisa: <strong className="text-gray-900 text-sm">{stock}</strong> porsi
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStockId(menu.id);
                              setCustomStockValue(String(stock));
                            }}
                            className="text-[11px] text-amber-700 font-bold hover:underline cursor-pointer"
                          >
                            Edit Angka
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Column 4: Quick Restock & Adjust Buttons */}
                    <div className="lg:col-span-3 flex items-center justify-start lg:justify-end gap-1.5 flex-wrap">
                      {/* Decrement buttons */}
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(menu, -5)}
                        disabled={isUpdating || stock === 0}
                        className="px-2 py-1.5 bg-gray-100 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer"
                        title="Kurangi 5 porsi"
                      >
                        -5
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(menu, -1)}
                        disabled={isUpdating || stock === 0}
                        className="px-2.5 py-1.5 bg-gray-100 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer flex items-center"
                        title="Kurangi 1 porsi"
                      >
                        <Minus className="w-3 h-3" />
                      </button>

                      {/* Increment buttons */}
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(menu, 1)}
                        disabled={isUpdating}
                        className="px-2.5 py-1.5 bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer flex items-center"
                        title="Tambah 1 porsi"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(menu, 5)}
                        disabled={isUpdating}
                        className="px-2 py-1.5 bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer"
                        title="Tambah 5 porsi"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(menu, 20)}
                        disabled={isUpdating}
                        className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shadow-2xs"
                        title="Restock Cepat +20 Porsi"
                      >
                        +20
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-16 px-4 text-center">
              <CupSoda className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h4 className="text-base font-bold text-gray-700">Tidak ada menu minuman yang cocok</h4>
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Coba ubah kata kunci pencarian, filter kategori, atau filter status ketersediaan.
              </p>
              {(searchQuery || selectedCategory !== 'all' || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                    setStatusFilter('all');
                  }}
                  className="mt-3 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
                >
                  Reset Semua Filter
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
