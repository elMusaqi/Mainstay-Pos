import React, { useState } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord, updateRecord, deleteRecord } from '../../lib/db';
import { InventoryItem, FixedAsset } from '../../types';
import {
  Package,
  Wrench,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  Search,
  ArrowUpDown,
  CupSoda
} from 'lucide-react';
import DrinkInventoryTab from './DrinkInventoryTab';

export default function InventoryControlTab() {
  const { inventory, fixedAssets, menus } = useDataStore();
  const { showToast } = useStore();
  const [subTab, setSubTab] = useState<'drinks' | 'raw' | 'fixed'>('drinks');
  const [search, setSearch] = useState('');

  // Modals
  const [showAddRawModal, setShowAddRawModal] = useState(false);
  const [editingRawItem, setEditingRawItem] = useState<InventoryItem | null>(null);

  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [editingAssetItem, setEditingAssetItem] = useState<FixedAsset | null>(null);

  // Filter raw inventory
  const filteredRaw = inventory.filter(item =>
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    (item.category || '').toLowerCase().includes(search.toLowerCase())
  );

  const lowStockRawCount = inventory.filter(item => item.quantity <= (item.minThreshold || 5)).length;
  const outOrLowDrinkCount = menus.filter(m => !m.isAvailable || (m.portionCount ?? 0) <= 10).length;

  // Filter fixed assets
  const filteredAssets = fixedAssets.filter(item =>
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    (item.condition || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleAdjustRawQuantity = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, item.quantity + delta);
    try {
      await updateRecord<InventoryItem>('inventory_raw', item.id, {
        quantity: nextQty,
        lastUpdated: Date.now()
      });
      showToast(`Stok ${item.name} diperbarui: ${nextQty} ${item.unit}`);
    } catch (err: any) {
      alert('Gagal mengupdate stok: ' + err.message);
    }
  };

  const handleDeleteRaw = async (id: string, name: string) => {
    if (confirm(`Hapus bahan baku "${name}"?`)) {
      try {
        await deleteRecord('inventory_raw', id);
        showToast(`Bahan baku "${name}" dihapus`);
      } catch (err: any) {
        alert('Gagal menghapus: ' + err.message);
      }
    }
  };

  const handleDeleteAsset = async (id: string, name: string) => {
    if (confirm(`Hapus aset "${name}"?`)) {
      try {
        await deleteRecord('fixed_assets', id);
        showToast(`Aset "${name}" dihapus`);
      } catch (err: any) {
        alert('Gagal menghapus aset: ' + err.message);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Sub-tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Manajemen Kontrol Stok & Aset</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Kelola persediaan bahan baku harian dan inventaris peralatan toko secara real-time.
          </p>
        </div>

        {/* Triple Tab Switcher */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl text-xs font-bold shrink-0 flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setSubTab('drinks')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'drinks'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <CupSoda className="w-4 h-4 text-amber-600" />
            <span>Stok Menu Minuman</span>
            {outOrLowDrinkCount > 0 && (
              <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black">
                {outOrLowDrinkCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('raw')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'raw'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Bahan Baku & Konsumabel</span>
            {lowStockRawCount > 0 && (
              <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black animate-pulse">
                {lowStockRawCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('fixed')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'fixed'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>Peralatan & Aset Toko</span>
            <span className="bg-gray-200 text-gray-700 text-[10px] px-1.5 py-0.2 rounded-full">
              {fixedAssets.length}
            </span>
          </button>
        </div>
      </div>

      {/* SUB-TAB: STOK MENU MINUMAN */}
      {subTab === 'drinks' && <DrinkInventoryTab />}

      {/* SUB-TABS FOR RAW & FIXED INVENTORY */}
      {subTab !== 'drinks' && (
        <>
          {/* Control Bar: Search & Add Button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={subTab === 'raw' ? 'Cari bahan baku (kopi, gula, cup, boba)...' : 'Cari peralatan (blender, mesin cup sealer)...'}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-amber-500 focus:outline-hidden shadow-2xs"
              />
            </div>

            {subTab === 'raw' ? (
              <button
                type="button"
                onClick={() => setShowAddRawModal(true)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl text-xs font-bold transition-colors shadow-sm shadow-amber-500/20 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Bahan Baku</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddAssetModal(true)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl text-xs font-bold transition-colors shadow-sm shadow-amber-500/20 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Aset Peralatan</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* SUB-TAB 1: BAHAN BAKU & KONSUMABEL */}
      {subTab === 'raw' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3.5 px-4">Nama Bahan</th>
                  <th className="py-3.5 px-4">Kategori</th>
                  <th className="py-3.5 px-4 text-center">Stok Saat Ini</th>
                  <th className="py-3.5 px-4 text-center">Batas Minimum</th>
                  <th className="py-3.5 px-4">Harga / Satuan</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi Cepat</th>
                  <th className="py-3.5 px-4 text-right">Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredRaw.map(item => {
                  const isLow = item.quantity <= (item.minThreshold || 5);
                  return (
                    <tr key={item.id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-gray-900">
                        {item.name}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">
                        <span className="bg-gray-100 px-2 py-0.5 rounded-md font-medium text-[11px]">
                          {item.category || 'Umum'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-black text-sm">
                        <span className={isLow ? 'text-rose-600' : 'text-gray-900'}>
                          {(item.quantity || 0).toLocaleString('id-ID')}
                        </span>
                        <span className="text-[11px] text-gray-500 font-normal ml-1">{item.unit}</span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium text-gray-500">
                        {item.minThreshold || 5} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-gray-700">
                        {item.costPerUnit ? `Rp ${(item.costPerUnit || 0).toLocaleString('id-ID')}` : '-'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 animate-pulse">
                            <AlertTriangle className="w-3 h-3" />
                            Stok Kritis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Aman
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-xl p-0.5">
                          <button
                            onClick={() => handleAdjustRawQuantity(item, -1)}
                            className="w-6 h-6 rounded-lg bg-white hover:bg-gray-100 text-gray-700 font-bold flex items-center justify-center shadow-2xs"
                          >
                            -1
                          </button>
                          <button
                            onClick={() => handleAdjustRawQuantity(item, 1)}
                            className="w-6 h-6 rounded-lg bg-white hover:bg-amber-50 text-amber-700 font-bold flex items-center justify-center shadow-2xs"
                          >
                            +1
                          </button>
                          <button
                            onClick={() => handleAdjustRawQuantity(item, 5)}
                            className="px-1.5 h-6 rounded-lg bg-white hover:bg-amber-50 text-amber-700 font-bold text-[10px] flex items-center justify-center shadow-2xs"
                          >
                            +5
                          </button>
                          <button
                            onClick={() => handleAdjustRawQuantity(item, 10)}
                            className="px-1.5 h-6 rounded-lg bg-white hover:bg-amber-50 text-amber-700 font-bold text-[10px] flex items-center justify-center shadow-2xs"
                          >
                            +10
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setEditingRawItem(item)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteRaw(item.id, item.name)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredRaw.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-gray-400">
                      Belum ada data bahan baku. Klik "Tambah Bahan Baku" untuk menambahkan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PERALATAN & FIXED ASSETS */}
      {subTab === 'fixed' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3.5 px-4">Nama Peralatan</th>
                  <th className="py-3.5 px-4 text-center">Jumlah Unit</th>
                  <th className="py-3.5 px-4 text-center">Kondisi Fisik</th>
                  <th className="py-3.5 px-4">Tanggal Pembelian</th>
                  <th className="py-3.5 px-4">Catatan / Servis</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredAssets.map(asset => (
                  <tr key={asset.id} className="hover:bg-amber-50/30 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-gray-900">{asset.name}</td>
                    <td className="py-3.5 px-4 text-center font-bold text-gray-800">
                      {asset.quantity} Unit
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          asset.condition === 'Baik'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : asset.condition === 'Perlu Servis'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {asset.condition}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">{asset.purchaseDate || '-'}</td>
                    <td className="py-3.5 px-4 text-gray-600 max-w-xs truncate">{asset.notes || '-'}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEditingAssetItem(asset)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteAsset(asset.id, asset.name)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredAssets.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-16 text-gray-400">
                      Belum ada data aset peralatan. Klik "Tambah Aset Peralatan" untuk mencatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Raw Modal */}
      {(showAddRawModal || editingRawItem) && (
        <RawItemModal
          initialData={editingRawItem}
          onClose={() => {
            setShowAddRawModal(false);
            setEditingRawItem(null);
          }}
        />
      )}

      {/* Add / Edit Fixed Asset Modal */}
      {(showAddAssetModal || editingAssetItem) && (
        <FixedAssetModal
          initialData={editingAssetItem}
          onClose={() => {
            setShowAddAssetModal(false);
            setEditingAssetItem(null);
          }}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// RAW ITEM MODAL (Consumables)
// -------------------------------------------------------------
function RawItemModal({
  initialData,
  onClose
}: {
  initialData: InventoryItem | null;
  onClose: () => void;
}) {
  const { showToast } = useStore();
  const [name, setName] = useState(initialData?.name || '');
  const [quantity, setQuantity] = useState(initialData?.quantity || 0);
  const [unit, setUnit] = useState(initialData?.unit || 'gram');
  const [minThreshold, setMinThreshold] = useState(initialData?.minThreshold || 5);
  const [costPerUnit, setCostPerUnit] = useState(initialData?.costPerUnit || 0);
  const [category, setCategory] = useState(initialData?.category || 'Bahan Pokok');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRecord<InventoryItem>('inventory_raw', initialData.id, {
          name,
          quantity: Number(quantity),
          unit,
          minThreshold: Number(minThreshold),
          costPerUnit: Number(costPerUnit),
          category,
          lastUpdated: Date.now()
        });
        showToast(`Bahan baku "${name}" diperbarui`);
      } else {
        await addRecord<InventoryItem>('inventory_raw', {
          name,
          quantity: Number(quantity),
          unit,
          minThreshold: Number(minThreshold),
          costPerUnit: Number(costPerUnit),
          category,
          type: 'raw',
          lastUpdated: Date.now()
        });
        showToast(`Bahan baku "${name}" berhasil ditambahkan`);
      }
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base">
            {initialData ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-gray-800 block mb-1">Nama Bahan Baku</label>
            <input
              type="text"
              required
              placeholder="Contoh: Biji Kopi Espresso, Susu UHT, Sirup Vanila"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Stok Saat Ini</label>
              <input
                type="number"
                required
                value={quantity}
                onChange={e => setQuantity(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Satuan Unit</label>
              <select
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              >
                <option value="gram">gram</option>
                <option value="kg">kg</option>
                <option value="ml">ml</option>
                <option value="liter">liter</option>
                <option value="pcs">pcs / cup</option>
                <option value="pack">pack</option>
                <option value="botol">botol</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Batas Minimum Peringatan</label>
              <input
                type="number"
                value={minThreshold}
                onChange={e => setMinThreshold(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">HPP / Biaya per Unit (Rp)</label>
              <input
                type="number"
                value={costPerUnit}
                onChange={e => setCostPerUnit(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Kategori</label>
            <input
              type="text"
              placeholder="Contoh: Powder, Sirup, Dairy, Kemasan"
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Bahan Baku'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// FIXED ASSET MODAL (Equipment)
// -------------------------------------------------------------
function FixedAssetModal({
  initialData,
  onClose
}: {
  initialData: FixedAsset | null;
  onClose: () => void;
}) {
  const { showToast } = useStore();
  const [name, setName] = useState(initialData?.name || '');
  const [quantity, setQuantity] = useState(initialData?.quantity || 1);
  const [condition, setCondition] = useState<'Baik' | 'Perlu Servis' | 'Rusak'>(
    initialData?.condition || 'Baik'
  );
  const [purchaseDate, setPurchaseDate] = useState(initialData?.purchaseDate || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRecord<FixedAsset>('fixed_assets', initialData.id, {
          name,
          quantity: Number(quantity),
          condition,
          purchaseDate,
          notes
        });
        showToast(`Aset "${name}" diperbarui`);
      } else {
        await addRecord<FixedAsset>('fixed_assets', {
          name,
          quantity: Number(quantity),
          condition,
          purchaseDate,
          notes
        });
        showToast(`Aset "${name}" berhasil ditambahkan`);
      }
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan aset: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base">
            {initialData ? 'Edit Aset Peralatan' : 'Tambah Aset Peralatan Baru'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-gray-800 block mb-1">Nama Peralatan / Aset</label>
            <input
              type="text"
              required
              placeholder="Contoh: Mesin Espresso, Cup Sealer Matic, Blender Heavy Duty"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Jumlah Unit</label>
              <input
                type="number"
                required
                min={1}
                value={quantity}
                onChange={e => setQuantity(parseInt(e.target.value) || 1)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Kondisi</label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value as any)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              >
                <option value="Baik">Baik (Normal)</option>
                <option value="Perlu Servis">Perlu Servis</option>
                <option value="Rusak">Rusak</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Tanggal Pembelian</label>
            <input
              type="date"
              value={purchaseDate}
              onChange={e => setPurchaseDate(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Catatan Tambahan / Garansi</label>
            <textarea
              rows={2}
              placeholder="Contoh: Garansi resmi s/d Des 2026, servis berkala tiap 3 bulan"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Aset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
