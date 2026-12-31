import React from 'react';
import {
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  Clock,
  Plus,
  Minus,
  Edit2,
  Trash2,
  ArrowUpDown,
  Sparkles,
  Zap,
  TrendingDown,
  Layers
} from 'lucide-react';
import { InventoryItem } from '../../types';

export type RestockPriority = 'critical' | 'warning' | 'approaching' | 'safe';

export interface EnrichedInventoryItem extends InventoryItem {
  priority: RestockPriority;
  priorityRank: number; // 1: critical, 2: warning, 3: approaching, 4: safe
  deficit: number; // quantity needed to reach threshold + safe buffer
  stockPercent: number;
}

interface KasirInventoryTableProps {
  items: EnrichedInventoryItem[];
  onAdjustQuantity: (item: InventoryItem, delta: number) => Promise<void>;
  onSetExactQuantity: (item: InventoryItem) => void;
  onEditItem: (item: InventoryItem) => void;
  onDeleteItem: (item: InventoryItem) => void;
  onRestockDeficit: (item: InventoryItem, deficit: number) => Promise<void>;
  isOpnameMode: boolean;
  opnameCounts: Record<string, number>;
  onOpnameCountChange: (itemId: string, val: number) => void;
  sortBy: 'priority' | 'name' | 'quantity' | 'deficit';
  onSortChange: (sort: 'priority' | 'name' | 'quantity' | 'deficit') => void;
}

export default function KasirInventoryTable({
  items,
  onAdjustQuantity,
  onSetExactQuantity,
  onEditItem,
  onDeleteItem,
  onRestockDeficit,
  isOpnameMode,
  opnameCounts,
  onOpnameCountChange,
  sortBy,
  onSortChange
}: KasirInventoryTableProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden">
      {/* Table Container with Horizontal Scrolling for Mobile */}
      <div className="overflow-x-auto">
        <table id="kasir-inventory-table" className="w-full text-left text-xs border-collapse">
          {/* Table Header */}
          <thead>
            <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-600 uppercase font-black tracking-wider text-[11px]">
              {/* Restock Priority Column */}
              <th
                scope="col"
                className="py-3.5 px-3 sm:px-4 cursor-pointer hover:bg-gray-100/80 transition-colors select-none"
                onClick={() => onSortChange('priority')}
                title="Klik untuk mengurutkan berdasarkan tingkat urgensi restock"
              >
                <div className="flex items-center gap-1.5">
                  <span>Prioritas</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortBy === 'priority' ? 'text-amber-600 font-bold' : 'text-gray-400'}`} />
                </div>
              </th>

              {/* Item Name & Category Column */}
              <th
                scope="col"
                className="py-3.5 px-3 sm:px-4 cursor-pointer hover:bg-gray-100/80 transition-colors select-none"
                onClick={() => onSortChange('name')}
                title="Klik untuk mengurutkan berdasarkan nama bahan"
              >
                <div className="flex items-center gap-1.5">
                  <span>Nama Bahan Baku</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortBy === 'name' ? 'text-amber-600 font-bold' : 'text-gray-400'}`} />
                </div>
              </th>

              {/* Status Visual Alert */}
              <th scope="col" className="py-3.5 px-3 sm:px-4 text-center">
                <span>Status Visual Alert</span>
              </th>

              {/* Current Quantity Column */}
              <th
                scope="col"
                className="py-3.5 px-3 sm:px-4 cursor-pointer hover:bg-gray-100/80 transition-colors select-none"
                onClick={() => onSortChange('quantity')}
                title="Klik untuk mengurutkan berdasarkan jumlah stok fisik"
              >
                <div className="flex items-center gap-1.5">
                  <span>Stok Fisik Saat Ini</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortBy === 'quantity' ? 'text-amber-600 font-bold' : 'text-gray-400'}`} />
                </div>
              </th>

              {/* Threshold Column */}
              <th scope="col" className="py-3.5 px-3 sm:px-4 text-center">
                <span>Batas Min (Threshold)</span>
              </th>

              {/* Deficit / Needs Restock */}
              <th
                scope="col"
                className="py-3.5 px-3 sm:px-4 text-center cursor-pointer hover:bg-gray-100/80 transition-colors select-none"
                onClick={() => onSortChange('deficit')}
                title="Klik untuk mengurutkan berdasarkan defisit stok"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Defisit Restock</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortBy === 'deficit' ? 'text-amber-600 font-bold' : 'text-gray-400'}`} />
                </div>
              </th>

              {/* Quick Restock Action Buttons */}
              <th scope="col" className="py-3.5 px-3 sm:px-4 text-center min-w-[210px]">
                <span className="text-amber-800">Aksi Cepat Restock Prioritas</span>
              </th>

              {/* Management Actions */}
              <th scope="col" className="py-3.5 px-3 sm:px-4 text-right">
                <span>Aksi</span>
              </th>
            </tr>
          </thead>

          {/* Table Body with Visual Highlighting for Low Stock */}
          <tbody className="divide-y divide-gray-100 font-medium">
            {items.map((item) => {
              const isCritical = item.priority === 'critical';
              const isWarning = item.priority === 'warning';
              const isApproaching = item.priority === 'approaching';
              const isSafe = item.priority === 'safe';

              // Visual Row Highlight Styles based on Low-Stock Severity
              let rowHighlightClass = '';
              let borderLeftClass = '';

              if (isCritical) {
                // Out of stock - High urgency RED alert
                rowHighlightClass = 'bg-rose-50/90 hover:bg-rose-100/90 text-rose-950 font-semibold';
                borderLeftClass = 'border-l-4 border-l-rose-600';
              } else if (isWarning) {
                // Below threshold - AMBER alert
                rowHighlightClass = 'bg-amber-50/80 hover:bg-amber-100/80 text-amber-950 font-semibold';
                borderLeftClass = 'border-l-4 border-l-amber-500';
              } else if (isApproaching) {
                // Approaching threshold - Subtle YELLOW alert
                rowHighlightClass = 'bg-yellow-50/40 hover:bg-yellow-100/50 text-gray-900';
                borderLeftClass = 'border-l-4 border-l-yellow-400';
              } else {
                // Safe stock - Clean default with soft green border accent
                rowHighlightClass = 'bg-white hover:bg-gray-50 text-gray-900';
                borderLeftClass = 'border-l-4 border-l-emerald-500';
              }

              return (
                <tr
                  key={item.id}
                  id={`inventory-row-${item.id}`}
                  className={`transition-colors duration-150 ${rowHighlightClass} ${borderLeftClass}`}
                >
                  {/* Priority Rank Indicator Badge */}
                  <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                    {isCritical ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black bg-rose-600 text-white shadow-2xs animate-pulse">
                        <AlertOctagon className="w-3.5 h-3.5" />
                        <span>P1 - KRITIS</span>
                      </span>
                    ) : isWarning ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black bg-amber-500 text-white shadow-2xs">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>P2 - MENIPIS</span>
                      </span>
                    ) : isApproaching ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-yellow-100 text-yellow-800 border border-yellow-300">
                        <Clock className="w-3 h-3 text-yellow-700" />
                        <span>P3 - Waspada</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>P4 - Aman</span>
                      </span>
                    )}
                  </td>

                  {/* Item Name & Category */}
                  <td className="py-3 px-3 sm:px-4">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs sm:text-sm text-gray-950 leading-tight">
                          {item.name}
                        </span>
                        {isCritical && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-rose-600 text-white">
                            Habis Total
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                        <span className="font-semibold text-gray-600">
                          {item.category || 'Umum'}
                        </span>
                        {item.costPerUnit && item.costPerUnit > 0 ? (
                          <span>
                            • HPP: Rp {(item.costPerUnit).toLocaleString('id-ID')}/{item.unit}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>

                  {/* Status Visual Alert Badge */}
                  <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                    {isCritical ? (
                      <div className="inline-flex flex-col items-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">
                          <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                          <span>Habis (0 {item.unit})</span>
                        </span>
                        <span className="text-[10px] text-rose-700 font-bold mt-0.5">
                          Restock Sangat Mendesak
                        </span>
                      </div>
                    ) : isWarning ? (
                      <div className="inline-flex flex-col items-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          <span>Di Bawah Batas Min</span>
                        </span>
                        <span className="text-[10px] text-amber-800 font-bold mt-0.5">
                          Tersisa {item.quantity} {item.unit}
                        </span>
                      </div>
                    ) : isApproaching ? (
                      <div className="inline-flex flex-col items-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-yellow-100 text-yellow-800 border border-yellow-200">
                          <span>Mendekati Batas</span>
                        </span>
                        <span className="text-[10px] text-gray-500 mt-0.5">
                          Siapkan Cadangan
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex flex-col items-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Stok Mencukupi</span>
                        </span>
                        <span className="text-[10px] text-gray-400 mt-0.5">
                          Kondisi Baik
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Stock Physical Quantity with Gauge Bar */}
                  <td className="py-3 px-3 sm:px-4">
                    <div className="flex flex-col min-w-[120px]">
                      <div className="flex items-baseline justify-between mb-1">
                        <span
                          className={`text-sm sm:text-base font-black ${
                            isCritical
                              ? 'text-rose-700'
                              : isWarning
                              ? 'text-amber-800'
                              : 'text-gray-900'
                          }`}
                        >
                          {item.quantity}{' '}
                          <span className="text-xs font-semibold text-gray-600">{item.unit}</span>
                        </span>

                        <span className="text-[10px] text-gray-400 font-bold">
                          {item.stockPercent}%
                        </span>
                      </div>

                      {/* Visual stock level gauge */}
                      <div className="w-full h-2 rounded-full bg-gray-200/80 overflow-hidden shadow-inner">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isCritical
                              ? 'bg-rose-600'
                              : isWarning
                              ? 'bg-amber-500'
                              : isApproaching
                              ? 'bg-yellow-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(4, Math.min(100, item.stockPercent))}%` }}
                        />
                      </div>

                      {/* In Opname mode: show physical count input */}
                      {isOpnameMode && (
                        <div className="mt-2 flex items-center gap-1">
                          <span className="text-[10px] font-bold text-purple-900">Opname:</span>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={opnameCounts[item.id] ?? item.quantity}
                            onChange={(e) => onOpnameCountChange(item.id, parseFloat(e.target.value) || 0)}
                            className="w-16 bg-white border border-purple-300 rounded px-1.5 py-0.5 text-xs font-bold text-center text-purple-950 focus:outline-hidden focus:ring-1 focus:ring-purple-500"
                          />
                          <span className="text-[10px] text-purple-700 font-semibold">{item.unit}</span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Threshold Minimum */}
                  <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                    <span className="px-2.5 py-1 rounded-lg bg-gray-100 font-bold text-xs text-gray-800 border border-gray-200">
                      {item.minThreshold || 5} {item.unit}
                    </span>
                  </td>

                  {/* Deficit / Restock Need */}
                  <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                    {item.deficit > 0 ? (
                      <div className="inline-flex flex-col items-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-black ${
                            isCritical
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          <TrendingDown className="w-3.5 h-3.5" />
                          <span>Kurang {item.deficit} {item.unit}</span>
                        </span>
                        <span className="text-[10px] font-semibold text-gray-500 mt-0.5">
                          untuk mencapai aman
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-emerald-700">
                        Surplus +{Math.abs(item.deficit)} {item.unit}
                      </span>
                    )}
                  </td>

                  {/* Quick Restock Prioritization Action Buttons */}
                  <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      {/* One-Click Quick Fill Deficit Button (if item is low) */}
                      {item.deficit > 0 ? (
                        <button
                          type="button"
                          onClick={() => onRestockDeficit(item, item.deficit)}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black shadow-2xs transition-all active:scale-95 cursor-pointer ${
                            isCritical
                              ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                              : 'bg-amber-600 hover:bg-amber-700 text-white'
                          }`}
                          title={`Otomatis tambahkan +${item.deficit} ${item.unit} agar mencapai batas aman`}
                        >
                          <Zap className="w-3 h-3" />
                          <span>Penuhi Defisit (+{item.deficit})</span>
                        </button>
                      ) : null}

                      {/* Quick preset increments */}
                      <button
                        type="button"
                        onClick={() => onAdjustQuantity(item, 5)}
                        className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-800 text-xs font-black rounded-lg border border-emerald-200 transition-all cursor-pointer shadow-2xs active:scale-95"
                        title={`Restock cepat +5 ${item.unit}`}
                      >
                        +5
                      </button>

                      <button
                        type="button"
                        onClick={() => onAdjustQuantity(item, 10)}
                        className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-800 text-xs font-black rounded-lg border border-emerald-200 transition-all cursor-pointer shadow-2xs active:scale-95"
                        title={`Restock cepat +10 ${item.unit}`}
                      >
                        +10
                      </button>

                      <button
                        type="button"
                        onClick={() => onSetExactQuantity(item)}
                        className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg border border-gray-200 transition-all cursor-pointer"
                        title="Atur angka stok fisik tepat secara langsung"
                      >
                        Set
                      </button>
                    </div>
                  </td>

                  {/* Management Actions (Edit, Delete, Minus) */}
                  <td className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      {/* Decrement by 1 */}
                      <button
                        type="button"
                        onClick={() => onAdjustQuantity(item, -1)}
                        className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Kurangi 1 unit pemakaian"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit */}
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="p-1 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                        title="Edit data bahan baku"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item)}
                        className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Hapus bahan dari sistem"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
