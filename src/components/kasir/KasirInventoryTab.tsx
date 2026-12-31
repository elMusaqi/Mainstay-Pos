import React, { useState, useMemo } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord, updateRecord, deleteRecord } from '../../lib/db';
import { InventoryItem } from '../../types';
import KasirInventoryTable, { EnrichedInventoryItem, RestockPriority } from './KasirInventoryTable';
import KasirRestockPrioritizationBanner from './KasirRestockPrioritizationBanner';
import { playOrderChime } from '../../lib/audio';
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Minus,
  Search,
  Share2,
  RefreshCw,
  Sparkles,
  Edit2,
  Trash2,
  ClipboardList,
  Save,
  Clock,
  ArrowUpDown,
  X,
  Layers,
  Check,
  Zap,
  LayoutGrid,
  List,
  AlertOctagon
} from 'lucide-react';

const PRESET_CATEGORIES = [
  'Biji Kopi & Teh',
  'Susu & Krimer',
  'Sirup & Pemanis',
  'Bubuk Rasa',
  'Topping & Pelengkap',
  'Kemasan & Perlengkapan'
];

const PRESET_INGREDIENTS: Omit<InventoryItem, 'id'>[] = [
  { name: 'Espresso Coffee Beans (Arabica Blend)', quantity: 2.5, unit: 'kg', minThreshold: 4, costPerUnit: 180000, category: 'Biji Kopi & Teh', type: 'raw', lastUpdated: Date.now() },
  { name: 'Susu Fresh Milk UHT', quantity: 6, unit: 'liter', minThreshold: 12, costPerUnit: 18500, category: 'Susu & Krimer', type: 'raw', lastUpdated: Date.now() },
  { name: 'Gula Aren Organik Cair', quantity: 3, unit: 'liter', minThreshold: 6, costPerUnit: 28000, category: 'Sirup & Pemanis', type: 'raw', lastUpdated: Date.now() },
  { name: 'Bubuk Matcha Uji Premium', quantity: 1.2, unit: 'kg', minThreshold: 2.0, costPerUnit: 240000, category: 'Bubuk Rasa', type: 'raw', lastUpdated: Date.now() },
  { name: 'Bubuk Dark Chocolate Belgia', quantity: 3.5, unit: 'kg', minThreshold: 2.0, costPerUnit: 160000, category: 'Bubuk Rasa', type: 'raw', lastUpdated: Date.now() },
  { name: 'Bubuk Taro Vanilla', quantity: 0.8, unit: 'kg', minThreshold: 2.0, costPerUnit: 140000, category: 'Bubuk Rasa', type: 'raw', lastUpdated: Date.now() },
  { name: 'Sirup Salted Caramel', quantity: 1, unit: 'botol', minThreshold: 3, costPerUnit: 85000, category: 'Sirup & Pemanis', type: 'raw', lastUpdated: Date.now() },
  { name: 'Sirup Hazelnut Artisan', quantity: 4, unit: 'botol', minThreshold: 2, costPerUnit: 85000, category: 'Sirup & Pemanis', type: 'raw', lastUpdated: Date.now() },
  { name: 'Boba Tapioca Pearls Brown Sugar', quantity: 2.0, unit: 'kg', minThreshold: 5.0, costPerUnit: 35000, category: 'Topping & Pelengkap', type: 'raw', lastUpdated: Date.now() },
  { name: 'Grass Jelly (Cincau Hitam Kaleng)', quantity: 8, unit: 'kaleng', minThreshold: 4, costPerUnit: 16000, category: 'Topping & Pelengkap', type: 'raw', lastUpdated: Date.now() },
  { name: 'Macchiato Cheese Foam Powder', quantity: 1.5, unit: 'kg', minThreshold: 2.0, costPerUnit: 120000, category: 'Bubuk Rasa', type: 'raw', lastUpdated: Date.now() },
  { name: 'Es Batu Kristal Higienis', quantity: 4, unit: 'kantong', minThreshold: 6, costPerUnit: 12000, category: 'Topping & Pelengkap', type: 'raw', lastUpdated: Date.now() },
  { name: 'Cup Plastik Sablon 16oz', quantity: 85, unit: 'pcs', minThreshold: 150, costPerUnit: 650, category: 'Kemasan & Perlengkapan', type: 'raw', lastUpdated: Date.now() },
  { name: 'Cup Plastik Sablon 22oz', quantity: 160, unit: 'pcs', minThreshold: 100, costPerUnit: 850, category: 'Kemasan & Perlengkapan', type: 'raw', lastUpdated: Date.now() },
  { name: 'Sedotan Higienis Steril Wrap', quantity: 450, unit: 'pcs', minThreshold: 200, costPerUnit: 120, category: 'Kemasan & Perlengkapan', type: 'raw', lastUpdated: Date.now() },
  { name: 'Tutup Cup Sealer Film Roll', quantity: 1, unit: 'roll', minThreshold: 2, costPerUnit: 110000, category: 'Kemasan & Perlengkapan', type: 'raw', lastUpdated: Date.now() }
];

export default function KasirInventoryTab() {
  const { inventory } = useDataStore();
  const { showToast } = useStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [sortBy, setSortBy] = useState<'priority' | 'name' | 'quantity' | 'deficit'>('priority');
  const [filterPriority, setFilterPriority] = useState<'all' | 'critical' | 'warning' | 'needs_restock' | 'safe'>('all');
  const [isBulkRestocking, setIsBulkRestocking] = useState(false);

  const [isOpnameMode, setIsOpnameMode] = useState(false);
  const [opnameCounts, setOpnameCounts] = useState<Record<string, number>>({});
  const [savingOpname, setSavingOpname] = useState(false);

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Quick adjust custom count modal
  const [quickAdjustItem, setQuickAdjustItem] = useState<InventoryItem | null>(null);
  const [customAdjustVal, setCustomAdjustVal] = useState<string>('');

  // Enrich items with priority ranking, deficit calculations and percentage
  const enrichedItems: EnrichedInventoryItem[] = useMemo(() => {
    return inventory.map(item => {
      const thresh = item.minThreshold || 5;
      const qty = Number(item.quantity) || 0;
      let priority: RestockPriority = 'safe';
      let priorityRank = 4;

      if (qty <= 0) {
        priority = 'critical';
        priorityRank = 1;
      } else if (qty <= thresh) {
        priority = 'warning';
        priorityRank = 2;
      } else if (qty <= thresh * 1.5) {
        priority = 'approaching';
        priorityRank = 3;
      }

      // Deficit is amount needed to reach safe buffer threshold
      const deficit = qty < thresh ? parseFloat((thresh - qty).toFixed(1)) : 0;
      const targetCap = thresh * 2;
      const stockPercent = Math.min(100, Math.round((qty / (targetCap || 1)) * 100));

      return {
        ...item,
        quantity: qty,
        minThreshold: thresh,
        priority,
        priorityRank,
        deficit,
        stockPercent
      };
    });
  }, [inventory]);

  const criticalCount = enrichedItems.filter(i => i.priority === 'critical').length;
  const warningCount = enrichedItems.filter(i => i.priority === 'warning').length;
  const approachingCount = enrichedItems.filter(i => i.priority === 'approaching').length;
  const safeCount = enrichedItems.filter(i => i.priority === 'safe' || i.priority === 'approaching').length;
  const totalFlaggedCount = criticalCount + warningCount;

  // Filtered and Sorted items for Kasir Table / Grid
  const filteredAndSortedItems = useMemo(() => {
    const result = enrichedItems.filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.category || '').toLowerCase().includes(search.toLowerCase());

      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;

      let matchesPriority = true;
      if (filterPriority === 'needs_restock') {
        matchesPriority = item.priority === 'critical' || item.priority === 'warning';
      } else if (filterPriority === 'critical') {
        matchesPriority = item.priority === 'critical';
      } else if (filterPriority === 'warning') {
        matchesPriority = item.priority === 'warning';
      } else if (filterPriority === 'safe') {
        matchesPriority = item.priority === 'safe' || item.priority === 'approaching';
      }

      return matchesSearch && matchesCategory && matchesPriority;
    });

    return [...result].sort((a, b) => {
      if (sortBy === 'priority') {
        if (a.priorityRank !== b.priorityRank) {
          return a.priorityRank - b.priorityRank;
        }
        return a.quantity - b.quantity;
      }
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name, 'id-ID');
      }
      if (sortBy === 'quantity') {
        return a.quantity - b.quantity;
      }
      if (sortBy === 'deficit') {
        return b.deficit - a.deficit;
      }
      return 0;
    });
  }, [enrichedItems, search, selectedCategory, filterPriority, sortBy]);

  // Adjust quantity (+ / -)
  const handleAdjustQuantity = async (item: InventoryItem, delta: number) => {
    const nextVal = Math.max(0, parseFloat((item.quantity + delta).toFixed(2)));
    try {
      await updateRecord<InventoryItem>('inventory_raw', item.id, {
        quantity: nextVal,
        lastUpdated: Date.now()
      });
      showToast(`Stok ${item.name} kini ${nextVal} ${item.unit}`);
    } catch (err: any) {
      alert('Gagal mengupdate stok: ' + err.message);
    }
  };

  // Quick Restock Deficit (fills exact quantity needed to reach threshold)
  const handleRestockDeficit = async (item: InventoryItem, deficit: number) => {
    const addQty = Math.max(1, Math.ceil(deficit));
    await handleAdjustQuantity(item, addQty);
    showToast(`Restock defisit ${item.name}: +${addQty} ${item.unit} berhasil dipenuhi!`);
  };

  // Bulk Restock Critical Items (+10)
  const handleBulkRestockCritical = async () => {
    const criticalItems = enrichedItems.filter(i => i.priority === 'critical');
    if (criticalItems.length === 0) {
      showToast('Tidak ada bahan dengan status kritis/habis total (0).');
      return;
    }

    setIsBulkRestocking(true);
    try {
      for (const item of criticalItems) {
        const restockAmt = item.minThreshold ? Math.max(5, item.minThreshold) : 10;
        await updateRecord<InventoryItem>('inventory_raw', item.id, {
          quantity: restockAmt,
          lastUpdated: Date.now()
        });
      }
      try {
        playOrderChime({ type: 'chime', volume: 0.8 });
      } catch {}
      showToast(`Berhasil restock massal ${criticalItems.length} bahan kritis!`);
    } catch (err: any) {
      alert('Gagal restock massal: ' + err.message);
    } finally {
      setIsBulkRestocking(false);
    }
  };

  // Set direct quantity
  const handleSetExactQuantity = async () => {
    if (!quickAdjustItem) return;
    const val = parseFloat(customAdjustVal);
    if (isNaN(val) || val < 0) {
      alert('Masukkan angka stok yang valid');
      return;
    }

    try {
      await updateRecord<InventoryItem>('inventory_raw', quickAdjustItem.id, {
        quantity: val,
        lastUpdated: Date.now()
      });
      showToast(`Stok ${quickAdjustItem.name} disetel ke ${val} ${quickAdjustItem.unit}`);
      setQuickAdjustItem(null);
      setCustomAdjustVal('');
    } catch (err: any) {
      alert('Gagal menyetel stok: ' + err.message);
    }
  };

  // Save Stock Opname
  const handleSaveOpname = async () => {
    setSavingOpname(true);
    try {
      const updates = Object.entries(opnameCounts);
      for (const [id, count] of updates) {
        await updateRecord<InventoryItem>('inventory_raw', id, {
          quantity: Math.max(0, Number(count) || 0),
          lastUpdated: Date.now()
        });
      }
      showToast(`Audit stok fisik (${updates.length} bahan) berhasil disimpan!`);
      setIsOpnameMode(false);
      setOpnameCounts({});
    } catch (err: any) {
      alert('Gagal menyimpan hasil opname: ' + err.message);
    } finally {
      setSavingOpname(false);
    }
  };

  // Delete item
  const handleDelete = async (item: InventoryItem) => {
    if (confirm(`Hapus bahan baku "${item.name}" dari inventaris?`)) {
      try {
        await deleteRecord('inventory_raw', item.id);
        showToast(`Bahan baku "${item.name}" dihapus`);
      } catch (err: any) {
        alert('Gagal menghapus: ' + err.message);
      }
    }
  };

  // Seed sample ingredients
  const handleSeedSampleIngredients = async () => {
    setSeeding(true);
    try {
      for (const item of PRESET_INGREDIENTS) {
        await addRecord<InventoryItem>('inventory_raw', item);
      }
      showToast('16 Bahan baku sampel kafe berhasil dimuat!');
    } catch (err: any) {
      alert('Gagal memuat sampel bahan: ' + err.message);
    } finally {
      setSeeding(false);
    }
  };

  // Share Low Stock List to WhatsApp
  const handleShareToWhatsApp = () => {
    const flagged = enrichedItems.filter(item => item.priority === 'critical' || item.priority === 'warning');
    if (flagged.length === 0) {
      alert('Semua stok bahan saat ini dalam kondisi aman (tidak ada yang menipis).');
      return;
    }

    let message = `*PERINGATAN PRIORITAS RESTOCK - MAINSTAY DRINK*\n`;
    message += `Dicatat oleh Kasir: ${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}\n\n`;
    message += `Daftar bahan baku prioritas tinggi untuk segera dipesan ke supplier:\n\n`;

    flagged.forEach((it, idx) => {
      const statusLabel = it.priority === 'critical' ? '🔴 HABIS TOTAL (0)' : '⚠️ STOK MENIPIS';
      message += `${idx + 1}. *${it.name}* [${statusLabel}]\n`;
      message += `   - Stok Fisik: ${it.quantity} ${it.unit}\n`;
      message += `   - Batas Minimum: ${it.minThreshold || 5} ${it.unit}\n`;
      if (it.deficit > 0) {
        message += `   - Defisit Perlu Restock: +${it.deficit} ${it.unit}\n`;
      }
      message += `\n`;
    });

    message += `Mohon segera dilakukan pemesanan ulang untuk mencegah kekosongan menu. Terima kasih!`;

    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-gray-900 tracking-tight">
                Inventaris & Kontrol Bahan Baku
              </h2>
              {totalFlaggedCount > 0 ? (
                <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 text-[11px] font-black px-2.5 py-0.5 rounded-full border border-rose-200 animate-pulse">
                  <AlertTriangle className="w-3 h-3" />
                  {totalFlaggedCount} Perlu Restock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3" /> Stok Aman
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Pantau jumlah stok bahan individual secara real-time dan terima indikator otomatis saat stok mendekati batas minimum.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Opname Mode Toggle */}
          <button
            onClick={() => {
              if (isOpnameMode) {
                setIsOpnameMode(false);
                setOpnameCounts({});
              } else {
                const initialMap: Record<string, number> = {};
                inventory.forEach(item => {
                  initialMap[item.id] = item.quantity;
                });
                setOpnameCounts(initialMap);
                setIsOpnameMode(true);
              }
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              isOpnameMode
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>{isOpnameMode ? 'Batal Opname' : 'Stok Opname Shift'}</span>
          </button>

          {/* Share to WA */}
          <button
            onClick={handleShareToWhatsApp}
            title="Kirim Daftar Bahan Menipis ke Owner via WA"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span>Daftar Belanja WA</span>
          </button>

          {/* Add New Ingredient */}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Bahan</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-2xs">
          <span className="text-[11px] font-bold text-gray-400 block uppercase">Total Varian Bahan</span>
          <span className="text-xl font-black text-gray-900">{inventory.length} item</span>
          <span className="text-[10px] text-gray-400 block mt-0.5">Semua kategori bahan</span>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-700 block uppercase">Stok Aman</span>
          <span className="text-xl font-black text-emerald-600">
            {safeCount} item
          </span>
          <span className="text-[10px] text-emerald-600/80 block mt-0.5">Di atas ambang batas</span>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-700 block uppercase">Stok Menipis (Flagged)</span>
          <span className="text-xl font-black text-amber-600">{warningCount} item</span>
          <span className="text-[10px] text-amber-600/80 block mt-0.5">≤ batas minimum</span>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-2xs">
          <span className="text-[11px] font-bold text-rose-700 block uppercase">Stok Habis (0)</span>
          <span className="text-xl font-black text-rose-600">{criticalCount} item</span>
          <span className="text-[10px] text-rose-600/80 block mt-0.5">Kosong total</span>
        </div>
      </div>

      {/* RESTOCK PRIORITIZATION & VISUAL ALERT SYSTEM BANNER */}
      <KasirRestockPrioritizationBanner
        items={enrichedItems}
        criticalCount={criticalCount}
        warningCount={warningCount}
        safeCount={safeCount}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        filterPriority={filterPriority}
        onFilterPriorityChange={setFilterPriority}
        onBulkRestockCritical={handleBulkRestockCritical}
        onShareToWhatsApp={handleShareToWhatsApp}
        isBulkRestocking={isBulkRestocking}
      />

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-gray-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Search Field */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama bahan, kopi, sirup, bubuk, cup..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
            />
          </div>

          {/* Quick Filter Modes */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-bold shrink-0">
            <button
              onClick={() => setFilterPriority('all')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                filterPriority === 'all' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Semua ({enrichedItems.length})
            </button>
            <button
              onClick={() => setFilterPriority('needs_restock')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                filterPriority === 'needs_restock'
                  ? 'bg-rose-500 text-white shadow-2xs'
                  : 'text-rose-700 hover:text-rose-900'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              <span>Perlu Restock ({totalFlaggedCount})</span>
            </button>
            <button
              onClick={() => setFilterPriority('critical')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                filterPriority === 'critical'
                  ? 'bg-gray-900 text-white shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <span>Habis ({criticalCount})</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-white'
                : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            Semua Kategori
          </button>
          {PRESET_CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-amber-500 text-white'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* STOCK OPNAME AUDIT BAR (Active when in Opname Mode) */}
      {isOpnameMode && (
        <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-purple-700" />
            <div>
              <h4 className="text-sm font-black text-purple-900">
                Mode Audit / Stok Opname Shift Aktif
              </h4>
              <p className="text-xs text-purple-700">
                Ketik jumlah fisik aktual yang terhitung di toko. Sistem akan mencocokkan selisih secara otomatis.
              </p>
            </div>
          </div>

          <button
            onClick={handleSaveOpname}
            disabled={savingOpname}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{savingOpname ? 'Menyimpan...' : 'Simpan Seluruh Hasil Opname'}</span>
          </button>
        </div>
      )}

      {/* Inventory Display: Table View (Default, with low-stock visual alert highlights) OR Card Grid View */}
      {viewMode === 'table' ? (
        <KasirInventoryTable
          items={filteredAndSortedItems}
          onAdjustQuantity={handleAdjustQuantity}
          onSetExactQuantity={(item) => {
            setQuickAdjustItem(item);
            setCustomAdjustVal(String(item.quantity));
          }}
          onEditItem={(item) => setEditingItem(item)}
          onDeleteItem={handleDelete}
          onRestockDeficit={handleRestockDeficit}
          isOpnameMode={isOpnameMode}
          opnameCounts={opnameCounts}
          onOpnameCountChange={(itemId, val) =>
            setOpnameCounts({ ...opnameCounts, [itemId]: val })
          }
          sortBy={sortBy}
          onSortChange={setSortBy}
        />
      ) : (
        /* Main Ingredient Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredAndSortedItems.map(item => {
            const isCritical = item.priority === 'critical';
            const isWarning = item.priority === 'warning';
            const isApproaching = item.priority === 'approaching';

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl p-4 border transition-all shadow-2xs flex flex-col justify-between gap-3 ${
                  isCritical
                    ? 'border-rose-400 bg-rose-50/30 ring-1 ring-rose-200'
                    : isWarning
                    ? 'border-amber-400 bg-amber-50/30'
                    : isApproaching
                    ? 'border-yellow-300 bg-yellow-50/20'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div>
                  {/* Card Top Row: Category & Status Badge */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-100 px-2 py-0.5 rounded-md">
                      {item.category || 'Umum'}
                    </span>

                    {/* Flag indicator */}
                    {isCritical ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full border border-rose-200 animate-pulse">
                        <AlertOctagon className="w-3 h-3 text-rose-600" /> P1 HABIS TOTAL
                      </span>
                    ) : isWarning ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                        <AlertTriangle className="w-3 h-3 text-amber-600" /> P2 MENIPIS
                      </span>
                    ) : isApproaching ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-yellow-800 bg-yellow-100 px-2 py-0.5 rounded-full">
                        P3 Mendekati Batas
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> P4 Aman
                      </span>
                    )}
                  </div>

                  {/* Ingredient Title & Unit Cost */}
                  <h4 className="font-bold text-gray-900 text-sm leading-snug">{item.name}</h4>
                  {item.costPerUnit && item.costPerUnit > 0 && (
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      HPP: Rp {(item.costPerUnit || 0).toLocaleString('id-ID')} / {item.unit}
                    </p>
                  )}

                  {/* Quantity Gauge Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="text-xs text-gray-500 font-medium">Kuantitas Stok:</span>
                      <div className="flex items-baseline gap-1">
                        <span
                          className={`text-lg font-black ${
                            isCritical ? 'text-rose-600' : isWarning ? 'text-amber-600' : 'text-gray-900'
                          }`}
                        >
                          {item.quantity}
                        </span>
                        <span className="text-xs font-semibold text-gray-500">{item.unit}</span>
                        <span className="text-[10px] text-gray-400 ml-1">
                          (min {item.minThreshold || 5})
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : isApproaching ? 'bg-yellow-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(5, item.stockPercent)}%` }}
                      />
                    </div>

                    {item.deficit > 0 && (
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className="text-rose-600 font-bold">Kurang {item.deficit} {item.unit}</span>
                        <button
                          type="button"
                          onClick={() => handleRestockDeficit(item, item.deficit)}
                          className="text-[10px] text-amber-700 hover:text-amber-900 font-black underline cursor-pointer"
                        >
                          Penuhi Defisit (+{item.deficit})
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Opname Input (if Opname mode is active) */}
                  {isOpnameMode && (
                    <div className="mt-3 p-2.5 rounded-xl bg-purple-50 border border-purple-200">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-purple-900">Fisik Aktual:</span>
                        <span className="text-[11px] text-purple-700">
                          Selisih:{' '}
                          <strong
                            className={
                              (opnameCounts[item.id] ?? item.quantity) - item.quantity < 0
                                ? 'text-rose-600'
                                : 'text-emerald-700'
                            }
                          >
                            {((opnameCounts[item.id] ?? item.quantity) - item.quantity).toFixed(1)} {item.unit}
                          </strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={opnameCounts[item.id] ?? item.quantity}
                          onChange={e =>
                            setOpnameCounts({
                              ...opnameCounts,
                              [item.id]: parseFloat(e.target.value) || 0
                            })
                          }
                          className="w-full bg-white border border-purple-300 px-2 py-1 rounded-lg text-xs font-bold text-purple-950 focus:outline-hidden focus:ring-1 focus:ring-purple-500"
                        />
                        <span className="text-xs text-purple-700 font-semibold">{item.unit}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer: Quick Actions */}
                <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-1">
                  {/* Quick Decrement (-) */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleAdjustQuantity(item, -1)}
                      title="Kurang 1 unit (Pemakaian)"
                      className="p-1.5 bg-gray-100 hover:bg-rose-50 hover:text-rose-600 text-gray-600 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleAdjustQuantity(item, -5)}
                      title="Kurang 5 unit (Pemakaian batch)"
                      className="px-1.5 py-1 bg-gray-100 hover:bg-rose-50 hover:text-rose-600 text-gray-600 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                    >
                      -5
                    </button>
                  </div>

                  {/* Direct Exact Count Adjustment button */}
                  <button
                    onClick={() => {
                      setQuickAdjustItem(item);
                      setCustomAdjustVal(String(item.quantity));
                    }}
                    className="px-2 py-1 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-lg text-[11px] font-bold border border-gray-200 cursor-pointer"
                    title="Ketik Angka Stok Langsung"
                  >
                    Set Stok
                  </button>

                  {/* Quick Increment (+) */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleAdjustQuantity(item, 1)}
                      title="Tambah 1 unit"
                      className="p-1.5 bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 text-gray-600 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleAdjustQuantity(item, 5)}
                      title="Tambah 5 unit (Restock)"
                      className="px-1.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-[10px] font-bold border border-emerald-200 transition-colors cursor-pointer"
                    >
                      +5
                    </button>
                    <button
                      onClick={() => handleAdjustQuantity(item, 10)}
                      title="Tambah 10 unit (Restock)"
                      className="px-1.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-[10px] font-bold border border-emerald-200 transition-colors cursor-pointer"
                    >
                      +10
                    </button>
                  </div>

                  {/* Edit & Delete */}
                  <div className="flex items-center gap-1 pl-1 border-l border-gray-100">
                    <button
                      onClick={() => setEditingItem(item)}
                      className="p-1.5 text-gray-400 hover:text-amber-600 rounded-lg transition-colors cursor-pointer"
                      title="Edit Data Bahan"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(item)}
                      className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                      title="Hapus Bahan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {filteredAndSortedItems.length === 0 && (
        <div className="bg-white rounded-3xl p-8 text-center border border-gray-200 shadow-xs">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-gray-800">
            {inventory.length === 0 ? 'Belum Ada Data Bahan Baku' : 'Tidak Ada Bahan Sesuai Pencarian'}
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto mt-1 mb-4">
            {inventory.length === 0
              ? 'Mulai lacak stok bahan individual (biji kopi, susu, sirup, boba, cup) dengan menambahkan bahan atau memuat sampel bahan kafe.'
              : 'Coba ubah kata kunci pencarian atau reset filter kategori.'}
          </p>

          {inventory.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={handleSeedSampleIngredients}
                disabled={seeding}
                className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{seeding ? 'Menyiapkan...' : 'Muat 16 Sampel Bahan Baku Kafe'}</span>
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Bahan Manual</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD / EDIT INGREDIENT */}
      {(showAddModal || editingItem) && (
        <IngredientFormModal
          isOpen={true}
          item={editingItem}
          onClose={() => {
            setShowAddModal(false);
            setEditingItem(null);
          }}
          onSave={() => {
            setShowAddModal(false);
            setEditingItem(null);
          }}
        />
      )}

      {/* MODAL: QUICK SET DIRECT QUANTITY */}
      {quickAdjustItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm border border-gray-100 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 text-sm">Setel Stok Fisik Langsung</h3>
              <button
                onClick={() => setQuickAdjustItem(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500 mb-3">
              Perbarui jumlah stok <strong className="text-gray-900">{quickAdjustItem.name}</strong> ke angka aktual:
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  autoFocus
                  value={customAdjustVal}
                  onChange={e => setCustomAdjustVal(e.target.value)}
                  placeholder="Jumlah stok..."
                  className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
                <span className="text-xs font-bold text-gray-500 px-2 py-2 bg-gray-100 rounded-xl">
                  {quickAdjustItem.unit}
                </span>
              </div>

              {/* Threshold indicator helper */}
              <div className="text-[11px] text-gray-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>Batas minimum otomatis: {quickAdjustItem.minThreshold || 5} {quickAdjustItem.unit}</span>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickAdjustItem(null)}
                  className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSetExactQuantity}
                  className="flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer"
                >
                  Simpan Stok
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// SUB-MODAL: INGREDIENT FORM MODAL (ADD / EDIT)
// -------------------------------------------------------------
function IngredientFormModal({
  isOpen,
  item,
  onClose,
  onSave
}: {
  isOpen: boolean;
  item: InventoryItem | null;
  onClose: () => void;
  onSave: () => void;
}) {
  const { showToast } = useStore();
  const [name, setName] = useState(item?.name || '');
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 10));
  const [unit, setUnit] = useState(item?.unit || 'kg');
  const [minThreshold, setMinThreshold] = useState(String(item?.minThreshold ?? 5));
  const [category, setCategory] = useState(item?.category || PRESET_CATEGORIES[0]);
  const [costPerUnit, setCostPerUnit] = useState(String(item?.costPerUnit ?? ''));
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Nama bahan baku wajib diisi');
      return;
    }

    setSaving(true);
    try {
      const dataPayload = {
        name: name.trim(),
        quantity: Math.max(0, parseFloat(quantity) || 0),
        unit: unit.trim(),
        minThreshold: Math.max(0, parseFloat(minThreshold) || 5),
        category,
        costPerUnit: parseFloat(costPerUnit) || 0,
        type: 'raw' as const,
        lastUpdated: Date.now()
      };

      if (item) {
        await updateRecord<InventoryItem>('inventory_raw', item.id, dataPayload);
        showToast(`Bahan baku "${name}" berhasil diperbarui!`);
      } else {
        await addRecord<InventoryItem>('inventory_raw', dataPayload);
        showToast(`Bahan baku baru "${name}" berhasil ditambahkan!`);
      }
      onSave();
    } catch (err: any) {
      alert('Gagal menyimpan bahan baku: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-5 sm:p-6 w-full max-w-md border border-gray-100 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-gray-900 text-sm sm:text-base">
              {item ? 'Edit Data Bahan Baku' : 'Tambah Bahan Baku Baru'}
            </h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {/* Name */}
          <div>
            <label className="font-bold text-gray-700 block mb-1">Nama Bahan Baku *</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Contoh: Susu Fresh Milk Diamond, Bubuk Matcha Uji..."
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          {/* Category */}
          <div>
            <label className="font-bold text-gray-700 block mb-1">Kategori Bahan</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            >
              {PRESET_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-bold text-gray-700 block mb-1">Stok Saat Ini *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>
            <div>
              <label className="font-bold text-gray-700 block mb-1">Satuan Unit *</label>
              <input
                type="text"
                required
                value={unit}
                onChange={e => setUnit(e.target.value)}
                placeholder="kg, liter, gr, pcs, roll, botol"
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>
          </div>

          {/* Minimum Threshold (Auto-Flagging Trigger) */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-bold text-amber-800 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Batas Minimum Peringatan (Auto-Flag) *
              </label>
              <span className="text-[10px] text-gray-400">Trigger alert menipis</span>
            </div>
            <input
              type="number"
              step="0.1"
              min="0"
              required
              value={minThreshold}
              onChange={e => setMinThreshold(e.target.value)}
              placeholder="5"
              className="w-full px-3 py-2 bg-amber-50/50 border border-amber-200 rounded-xl text-xs font-bold text-amber-950 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Jika kuantitas berada di bawah atau sama dengan angka ini, sistem otomatis memberi label merah dan memicu notifikasi restock.
            </p>
          </div>

          {/* Cost per unit */}
          <div>
            <label className="font-bold text-gray-700 block mb-1">Harga Beli / HPP per Unit (Rp)</label>
            <input
              type="number"
              min="0"
              value={costPerUnit}
              onChange={e => setCostPerUnit(e.target.value)}
              placeholder="Contoh: 18500"
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : item ? 'Simpan Perubahan' : 'Tambah Bahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
