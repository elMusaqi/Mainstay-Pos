import React, { useState } from 'react';
import { Tag, Plus, Check } from 'lucide-react';
import OrderTagBadge from './OrderTagBadge';
import { PRESET_ORDER_TAGS } from './OrderTagEditorModal';

interface OrderTagSelectorProps {
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  label?: string;
  className?: string;
}

export default function OrderTagSelector({
  selectedTags,
  onChange,
  label = 'Tag Pesanan (Opsional)',
  className = ''
}: OrderTagSelectorProps) {
  const [customTag, setCustomTag] = useState('');

  const toggleTag = (name: string) => {
    if (selectedTags.includes(name)) {
      onChange(selectedTags.filter(t => t !== name));
    } else {
      onChange([...selectedTags, name]);
    }
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customTag.trim();
    if (!trimmed) return;
    if (!selectedTags.some(t => t.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...selectedTags, trimmed]);
    }
    setCustomTag('');
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-amber-600" />
          <span>{label}</span>
        </label>
        {selectedTags.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[10px] font-semibold text-rose-600 hover:underline"
          >
            Hapus Semua ({selectedTags.length})
          </button>
        )}
      </div>

      {/* Selected tags badges */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2 bg-amber-50/50 rounded-xl border border-amber-200/60">
          {selectedTags.map(tag => (
            <OrderTagBadge
              key={tag}
              tag={tag}
              size="sm"
              onRemove={() => onChange(selectedTags.filter(t => t !== tag))}
            />
          ))}
        </div>
      )}

      {/* Preset Quick Buttons */}
      <div className="flex flex-wrap gap-1">
        {PRESET_ORDER_TAGS.map(preset => {
          const isSelected = selectedTags.includes(preset.name);
          const Icon = preset.icon;
          return (
            <button
              key={preset.name}
              type="button"
              onClick={() => toggleTag(preset.name)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{preset.name}</span>
              {isSelected && <Check className="w-3 h-3 ml-0.5" />}
            </button>
          );
        })}
      </div>

      {/* Custom Tag Input */}
      <div className="flex gap-1.5">
        <input
          type="text"
          placeholder="Tambah tag kustom (misal: 'Pecah Belah', 'Extra Es')..."
          value={customTag}
          onChange={e => setCustomTag(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddCustomTag(e);
            }
          }}
          className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none placeholder:text-gray-400"
        />
        <button
          type="button"
          onClick={handleAddCustomTag}
          disabled={!customTag.trim()}
          className="px-3 py-1.5 bg-gray-700 hover:bg-gray-800 disabled:opacity-40 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Tambah</span>
        </button>
      </div>
    </div>
  );
}
