import React, { useState } from 'react';
import { Tag, Plus, X, Check, Flame, ShoppingBag, Sparkles, UtensilsCrossed, AlertTriangle } from 'lucide-react';
import OrderTagBadge from './OrderTagBadge';
import { updateRecord } from '../../lib/db';
import { useStore } from '../../store';
import { Order } from '../../types';

export const PRESET_ORDER_TAGS = [
  { name: 'Urgent', color: 'border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100', icon: Flame },
  { name: 'Takeaway', color: 'border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100', icon: ShoppingBag },
  { name: 'VIP', color: 'border-purple-300 text-purple-800 bg-purple-50 hover:bg-purple-100', icon: Sparkles },
  { name: 'Dine-In', color: 'border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100', icon: UtensilsCrossed },
  { name: 'Alergi', color: 'border-red-300 text-red-800 bg-red-50 hover:bg-red-100', icon: AlertTriangle },
  { name: 'Less Sugar', color: 'border-blue-300 text-blue-800 bg-blue-50 hover:bg-blue-100', icon: Tag },
  { name: 'Pisah Kuah', color: 'border-indigo-300 text-indigo-800 bg-indigo-50 hover:bg-indigo-100', icon: Tag },
  { name: 'Extra Es', color: 'border-cyan-300 text-cyan-800 bg-cyan-50 hover:bg-cyan-100', icon: Tag },
];

interface OrderTagEditorModalProps {
  order: Order;
  onClose: () => void;
  onTagsUpdated?: (updatedTags: string[]) => void;
}

export default function OrderTagEditorModal({
  order,
  onClose,
  onTagsUpdated
}: OrderTagEditorModalProps) {
  const { showToast } = useStore();
  const [tags, setTags] = useState<string[]>(order.tags || []);
  const [customTagInput, setCustomTagInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const toggleTag = (tagName: string) => {
    if (tags.includes(tagName)) {
      setTags(tags.filter(t => t !== tagName));
    } else {
      setTags([...tags, tagName]);
    }
  };

  const handleAddCustomTag = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customTagInput.trim();
    if (!trimmed) return;
    if (!tags.some(t => t.toLowerCase() === trimmed.toLowerCase())) {
      setTags([...tags, trimmed]);
    }
    setCustomTagInput('');
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateRecord('orders', order.id, { tags });
      showToast(`Tag pesanan #${order.id} berhasil diperbarui!`);
      if (onTagsUpdated) onTagsUpdated(tags);
      onClose();
    } catch (err: any) {
      alert('Gagal memperbarui tag: ' + (err?.message || 'Error tidak diketahui'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">Kelola Tag Pesanan</h3>
              <p className="text-[11px] text-gray-500">No. Order: <span className="font-mono font-bold text-gray-800">#{order.id}</span></p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-amber-100 rounded-full text-gray-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Active Tags */}
          <div>
            <label className="text-xs font-bold text-gray-700 block mb-1.5">
              Tag Aktif ({tags.length})
            </label>
            {tags.length === 0 ? (
              <p className="text-xs text-gray-400 italic bg-gray-50 border border-dashed border-gray-200 p-3 rounded-xl text-center">
                Belum ada tag pada pesanan ini. Pilih dari opsi di bawah atau tambahkan tag kustom.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 p-2 bg-gray-50 rounded-2xl border border-gray-100 min-h-[44px]">
                {tags.map(t => (
                  <OrderTagBadge
                    key={t}
                    tag={t}
                    size="md"
                    onRemove={() => setTags(tags.filter(item => item !== t))}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Quick Preset Tags */}
          <div>
            <label className="text-xs font-bold text-gray-700 block mb-1.5">
              Pilihan Cepat (Klik untuk Pasang/Lepas)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_ORDER_TAGS.map(preset => {
                const isSelected = tags.includes(preset.name);
                const Icon = preset.icon;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => toggleTag(preset.name)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs ring-2 ring-amber-200'
                        : `${preset.color} shadow-2xs`
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{preset.name}</span>
                    {isSelected && <Check className="w-3 h-3 ml-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Tag Input */}
          <form onSubmit={handleAddCustomTag} className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 block">
              Tambah Tag Kustom
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Contoh: 'Extra Sambal', 'Pecah Belah', 'Grab Driver'..."
                value={customTagInput}
                onChange={e => setCustomTagInput(e.target.value)}
                className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!customTagInput.trim()}
                className="px-3.5 py-2 bg-gray-800 hover:bg-gray-900 disabled:opacity-40 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-200 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
