import React, { useState } from 'react';
import { Menu, Category } from '../types';
import { X, Save, AlertTriangle, Plus, Minus, Image as ImageIcon, Sparkles } from 'lucide-react';
import { DRINK_THEMES } from './DrinkPlaceholder';

interface EditMenuModalProps {
  menu: Menu;
  categories: Category[];
  globalThreshold: number;
  onClose: () => void;
  onSave: (menuId: string, updated: Partial<Menu>) => Promise<void>;
}

export default function EditMenuModal({
  menu,
  categories,
  globalThreshold,
  onClose,
  onSave,
}: EditMenuModalProps) {
  const [name, setName] = useState(menu.name || '');
  const [categoryId, setCategoryId] = useState(menu.categoryId || (categories[0]?.id || ''));
  const [image, setImage] = useState(menu.image || '');
  const [placeholderTheme, setPlaceholderTheme] = useState(menu.placeholderTheme || 'auto');
  const [normalPrice, setNormalPrice] = useState(menu.normalPrice || 0);
  const [cogs, setCogs] = useState(menu.cogs || 0);
  const [portionCount, setPortionCount] = useState(menu.portionCount ?? 0);
  const [isAvailable, setIsAvailable] = useState(menu.isAvailable ?? true);
  const [customThreshold, setCustomThreshold] = useState<string>(
    menu.lowStockThreshold !== undefined ? String(menu.lowStockThreshold) : ''
  );
  const [saving, setSaving] = useState(false);

  const effectiveThreshold = customThreshold !== '' ? parseInt(customThreshold, 10) || globalThreshold : globalThreshold;
  const isLowStock = portionCount <= effectiveThreshold;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updateData: Partial<Menu> = {
        name,
        categoryId,
        image: image.trim(),
        placeholderTheme: placeholderTheme === 'auto' ? undefined : placeholderTheme,
        normalPrice: Number(normalPrice),
        cogs: Number(cogs),
        portionCount: Number(portionCount),
        isAvailable: Boolean(isAvailable && portionCount > 0),
      };

      if (customThreshold.trim() !== '') {
        updateData.lowStockThreshold = parseInt(customThreshold, 10);
      } else {
        updateData.lowStockThreshold = undefined;
      }

      await onSave(menu.id, updateData);
      onClose();
    } catch (err) {
      console.error(err);
      alert('Gagal menyimpan perubahan menu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-100 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/70">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Edit Menu & Stok</h3>
            <p className="text-xs text-gray-500">Sesuaikan data porsi dan ambang batas peringatan stok</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Low Stock Warning Box inside modal if currently low */}
          {isLowStock && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div className="text-xs text-amber-800">
                <span className="font-bold">Perhatian: </span>
                Stok menu ini ({portionCount} porsi) berada di bawah ambang batas (
                {effectiveThreshold} porsi).
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Nama Menu
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Kategori
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Visual Presentation / Optional Image & Thematic Placeholder */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-100 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-amber-600" />
                Tampilan Visual Minuman
              </label>
              <span className="text-[11px] text-amber-700 font-medium">Opsional</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                URL Foto Minuman (Opsional)
              </label>
              <input
                type="url"
                placeholder="https://... atau kosongkan untuk ilustrasi"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                Jika foto kosong atau gagal dimuat, sistem menampilkan ilustrasi minuman bertema.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Tema Ilustrasi Placeholder
              </label>
              <select
                value={placeholderTheme}
                onChange={(e) => setPlaceholderTheme(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
              >
                <option value="auto">✨ Otomatis (Dideteksi dari nama & kategori)</option>
                {Object.values(DRINK_THEMES).map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.badgeEmoji} {th.name} ({th.tag})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Harga Jual (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                required
                value={normalPrice}
                onChange={(e) => setNormalPrice(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                HPP / COGS (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={cogs}
                onChange={(e) => setCogs(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Portion & Stock Management */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
            <label className="block text-xs font-bold text-gray-900 uppercase tracking-wider">
              Manajemen Stok / Porsi Tersedia
            </label>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-gray-200 rounded-xl bg-white overflow-hidden shadow-2xs">
                <button
                  type="button"
                  onClick={() => setPortionCount(Math.max(0, portionCount - 5))}
                  className="px-3 py-2 text-gray-600 hover:bg-gray-100 text-xs font-bold transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min="0"
                  value={portionCount}
                  onChange={(e) => setPortionCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-20 text-center font-bold text-sm text-gray-900 py-2 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setPortionCount(portionCount + 5)}
                  className="px-3 py-2 text-gray-600 hover:bg-gray-100 text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {[10, 25, 50].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setPortionCount((prev) => prev + step)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-amber-50 hover:border-amber-200 text-xs font-semibold text-gray-700 transition-colors"
                  >
                    +{step}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Low Stock Threshold for this specific item */}
            <div className="pt-2 border-t border-gray-200/80">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-gray-700">
                  Batas Peringatan Stok Khusus (Opsional)
                </label>
                <span className="text-[11px] text-gray-400">
                  Default global: {globalThreshold} porsi
                </span>
              </div>
              <input
                type="number"
                min="1"
                placeholder={`Gunakan default (${globalThreshold})`}
                value={customThreshold}
                onChange={(e) => setCustomThreshold(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                Jika diisi, menu ini akan menggunakan ambang batas ini alih-alih nilai global.
              </p>
            </div>
          </div>

          {/* Availability Switch */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 bg-white">
            <div>
              <span className="text-sm font-bold text-gray-900 block">Status Ketersediaan</span>
              <span className="text-xs text-gray-500">
                {portionCount === 0
                  ? 'Stok 0: Otomatis non-aktif di kasir & pelanggan'
                  : isAvailable
                  ? 'Tampil dan dapat dipesan di kasir & pelanggan'
                  : 'Ditandai Habis sementara'}
              </span>
            </div>
            <input
              type="checkbox"
              disabled={portionCount === 0}
              checked={isAvailable && portionCount > 0}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="w-5 h-5 text-amber-600 rounded-md focus:ring-amber-500 cursor-pointer disabled:opacity-50"
            />
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold rounded-xl text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 text-sm font-bold rounded-xl bg-amber-600 hover:bg-amber-700 text-white transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
