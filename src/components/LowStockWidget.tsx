import React, { useState } from 'react';
import { Menu, Category } from '../types';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Package,
  Plus,
  ArrowRight,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface LowStockWidgetProps {
  menus: Menu[];
  categories: Category[];
  threshold: number;
  onThresholdChange: (newThreshold: number) => void;
  onNavigateToMenuTab: (filterLowStock?: boolean) => void;
  onRestock: (menuId: string, addQuantity: number) => Promise<void>;
}

export default function LowStockWidget({
  menus,
  categories,
  threshold,
  onThresholdChange,
  onNavigateToMenuTab,
  onRestock,
}: LowStockWidgetProps) {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [restockingId, setRestockingId] = useState<string | null>(null);

  const getEffectiveThreshold = (item: Menu) => item.lowStockThreshold ?? threshold;

  // Filter items that fall below threshold
  const lowStockItems = menus
    .filter((m) => {
      const itemThreshold = getEffectiveThreshold(m);
      const portions = m.portionCount ?? 0;
      return portions <= itemThreshold;
    })
    .sort((a, b) => (a.portionCount ?? 0) - (b.portionCount ?? 0));

  const outOfStockCount = lowStockItems.filter((m) => (m.portionCount ?? 0) === 0).length;
  const criticalCount = lowStockItems.length;

  const handleQuickRestock = async (menuId: string, amount: number) => {
    try {
      setRestockingId(menuId);
      await onRestock(menuId, amount);
    } catch (err) {
      console.error(err);
    } finally {
      setRestockingId(null);
    }
  };

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div
      id="low-stock-alert-card"
      className={`rounded-2xl border transition-all mb-8 overflow-hidden shadow-sm ${
        criticalCount > 0
          ? 'bg-amber-50/40 border-amber-200'
          : 'bg-white border-gray-100'
      }`}
    >
      {/* Top Banner / Bar */}
      <div className="p-5 sm:p-6 border-b border-gray-100/80 bg-white/70 backdrop-blur-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              criticalCount > 0
                ? outOfStockCount > 0
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-amber-100 text-amber-700'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {criticalCount > 0 ? (
              outOfStockCount > 0 ? (
                <AlertCircle className="w-5 h-5 animate-pulse" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">
                {criticalCount > 0 ? 'Peringatan Stok Rendah' : 'Status Stok Menu Aman'}
              </h3>
              {criticalCount > 0 ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {criticalCount} Menu Perlu Restock
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                  Semua di atas ambang batas
                </span>
              )}
              {outOfStockCount > 0 && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
                  {outOfStockCount} Habis (0)
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Ambang batas peringatan aktif:{' '}
              <strong className="text-gray-800 font-semibold">{threshold} porsi</strong>.
              {criticalCount > 0
                ? ' Segera lakukan pengadaan porsi atau tambah stok agar operasional kasir lancar.'
                : ' Seluruh menu memiliki stok porsi yang cukup untuk operasional.'}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <button
            onClick={() => setIsConfigOpen(!isConfigOpen)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 transition-colors shadow-2xs"
            title="Ubah ambang batas stok"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
            <span>Atur Ambang ({threshold})</span>
            {isConfigOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-gray-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            )}
          </button>

          {criticalCount > 0 && (
            <button
              onClick={() => onNavigateToMenuTab(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white transition-colors shadow-xs"
            >
              <span>Kelola di Katalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Threshold Configurator Dropdown Panel */}
      {isConfigOpen && (
        <div className="bg-amber-50/60 border-b border-amber-100 p-4 px-6 transition-all">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-2xl">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-amber-900 block mb-0.5">
                Konfigurasi Ambang Batas Minimum (Threshold)
              </label>
              <p className="text-xs text-amber-700">
                Menu dengan jumlah porsi ≤ batas ini akan memicu tanda peringatan dan sorotan visual.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-gray-600">Preset:</span>
              {[5, 10, 15, 20].map((preset) => (
                <button
                  key={preset}
                  onClick={() => onThresholdChange(preset)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    threshold === preset
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white border border-amber-200 text-amber-900 hover:bg-amber-100/50'
                  }`}
                >
                  {preset}
                </button>
              ))}

              <div className="flex items-center ml-2 border border-gray-200 rounded-lg bg-white overflow-hidden shadow-2xs">
                <button
                  onClick={() => onThresholdChange(Math.max(1, threshold - 1))}
                  className="px-2 py-1 text-gray-600 hover:bg-gray-100 text-xs font-bold"
                >
                  -
                </button>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={threshold}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!isNaN(v) && v >= 0) onThresholdChange(v);
                  }}
                  className="w-14 text-center text-xs font-bold text-gray-800 py-1 focus:outline-none"
                />
                <button
                  onClick={() => onThresholdChange(threshold + 1)}
                  className="px-2 py-1 text-gray-600 hover:bg-gray-100 text-xs font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* List of Low Stock Items */}
      {criticalCount > 0 ? (
        <div className="p-4 sm:p-6 divide-y divide-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {lowStockItems.map((item) => {
              const portion = item.portionCount ?? 0;
              const isOut = portion === 0;
              const itemLimit = getEffectiveThreshold(item);
              const percent = Math.min(100, Math.round((portion / Math.max(1, itemLimit)) * 100));

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                    isOut
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-white border-amber-200/80 shadow-2xs'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div>
                        <h4 className="font-bold text-sm text-gray-900 leading-tight">
                          {item.name}
                        </h4>
                        <span className="text-[11px] text-gray-500 font-medium">
                          {categoryMap.get(item.categoryId) || 'Minuman'}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          isOut
                            ? 'bg-rose-100 text-rose-700 border border-rose-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isOut ? 'Habis' : 'Menipis'}
                      </span>
                    </div>

                    {/* Stock Bar & Counter */}
                    <div className="my-2.5">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-500">Sisa Stok:</span>
                        <span
                          className={`font-bold ${
                            isOut ? 'text-rose-600 font-extrabold' : 'text-amber-700'
                          }`}
                        >
                          {portion} porsi{' '}
                          <span className="text-gray-400 font-normal">/ min {itemLimit}</span>
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isOut ? 'bg-rose-500 w-full' : 'bg-amber-500'
                          }`}
                          style={{ width: isOut ? '100%' : `${Math.max(8, percent)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Restock Buttons */}
                  <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-gray-400">Tambah Porsi:</span>
                    <div className="flex items-center gap-1.5">
                      {[10, 25].map((qty) => (
                        <button
                          key={qty}
                          disabled={restockingId === item.id}
                          onClick={() => handleQuickRestock(item.id, qty)}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 border border-gray-200 transition-colors disabled:opacity-50 flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{qty}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-6 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mb-2">
            <Package className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-gray-800">
            Ketersediaan Semua Menu Terpantau Prima
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            Tidak ada menu yang memiliki stok porsi di bawah batas {threshold} porsi.
          </p>
        </div>
      )}
    </div>
  );
}
