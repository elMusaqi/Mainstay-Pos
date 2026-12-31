import React, { useState } from 'react';
import { useDataStore } from '../dataStore';
import { useStore } from '../store';
import { Order, Expense } from '../types';
import { X, Printer, DollarSign, Wallet, ArrowDownRight, ArrowUpRight, CheckCircle } from 'lucide-react';

interface ShiftClosingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShiftClosed?: () => void;
}

export default function ShiftClosingModal({ isOpen, onClose, onShiftClosed }: ShiftClosingModalProps) {
  const { orders, expenses } = useDataStore();
  const { currentUser, showToast } = useStore();
  const [initialFloat, setInitialFloat] = useState<number>(100000); // Default cash drawer starting float Rp 100.000
  const [isClosing, setIsClosing] = useState(false);

  if (!isOpen) return null;

  // Filter today's completed/cooking orders (not void)
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startOfDayTs = startOfDay.getTime();

  const todayOrders = orders.filter(o => o.createdAt >= startOfDayTs && o.status !== 'Void');
  const todayExpenses = expenses.filter(e => e.date >= startOfDayTs);

  // Financial calculations
  const totalCashOrders = todayOrders
    .filter(o => o.paymentMethod === 'Cash')
    .reduce((sum, o) => sum + o.grandTotal, 0);

  const totalQrisOrders = todayOrders
    .filter(o => o.paymentMethod === 'QRIS')
    .reduce((sum, o) => sum + o.grandTotal, 0);

  const totalOjolOrders = todayOrders
    .filter(o => ['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type))
    .reduce((sum, o) => sum + o.grandTotal, 0);

  const totalDiscounts = todayOrders.reduce((sum, o) => sum + (o.discount || 0), 0);
  const totalGrossSales = todayOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  const totalExpenseAmount = todayExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Physical cash currently in drawer: Initial Float + Cash In - Cash Out
  const physicalCashInDrawer = initialFloat + totalCashOrders - totalExpenseAmount;

  const handlePrintZReport = () => {
    window.print();
  };

  const handleConfirmCloseShift = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      showToast('Shift kasir hari ini telah berhasil ditutup!');
      onClose();
      if (onShiftClosed) onShiftClosed();
    }, 400);
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Tutup Shift & Z-Report Kasir</h2>
              <p className="text-xs text-gray-500">Rekapitulasi Keuangan Kasir Hari Ini</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-amber-100 rounded-full text-gray-500 hover:text-gray-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Physical Cash Highlight Box */}
          <div className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl p-5 text-white shadow-lg shadow-amber-500/20">
            <span className="text-xs font-semibold text-amber-100 uppercase tracking-wider">
              Total Fisik Uang di Laci Kasir
            </span>
            <div className="text-2xl sm:text-3xl font-black mt-1">
              Rp {(physicalCashInDrawer || 0).toLocaleString('id-ID')}
            </div>
            <p className="text-[11px] text-amber-100/90 mt-1">
              Modal Awal (Rp {(initialFloat || 0).toLocaleString('id-ID')}) + Penjualan Tunai - Pengeluaran Kas
            </p>
          </div>

          {/* Initial Float Input */}
          <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-200/80 flex items-center justify-between gap-3">
            <div>
              <label className="text-xs font-bold text-gray-800 block">Modal Awal Laci (Kas Awal)</label>
              <span className="text-[11px] text-gray-500">Uang kembalian awal saat shift dibuka</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white border border-gray-300 rounded-xl px-3 py-1.5">
              <span className="text-xs text-gray-500 font-bold">Rp</span>
              <input
                type="number"
                value={initialFloat}
                onChange={e => setInitialFloat(Math.max(0, parseInt(e.target.value || '0', 10)))}
                className="w-24 text-right font-bold text-sm text-gray-800 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Breakdown Stats */}
          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center p-2.5 bg-white rounded-xl border border-gray-100">
              <span className="text-gray-600 font-medium">Total Pesanan Selesai</span>
              <span className="font-bold text-gray-900">{todayOrders.length} Pesanan</span>
            </div>
            <div className="flex justify-between items-center p-2.5 bg-white rounded-xl border border-gray-100">
              <span className="text-gray-600 font-medium">Total Penjualan Kotor (Gross)</span>
              <span className="font-bold text-gray-900">Rp {(totalGrossSales || 0).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between items-center p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100 text-emerald-800">
              <span className="font-medium flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                Penerimaan Tunai (Cash)
              </span>
              <span className="font-bold">Rp {(totalCashOrders || 0).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between items-center p-2.5 bg-blue-50/50 rounded-xl border border-blue-100 text-blue-800">
              <span className="font-medium flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4 text-blue-600" />
                Penerimaan Digital (QRIS)
              </span>
              <span className="font-bold">Rp {(totalQrisOrders || 0).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between items-center p-2.5 bg-orange-50/50 rounded-xl border border-orange-100 text-orange-800">
              <span className="font-medium flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4 text-orange-600" />
                Penjualan Online (Ojol: Grab/Gojek/Shopee)
              </span>
              <span className="font-bold">Rp {(totalOjolOrders || 0).toLocaleString('id-ID')}</span>
            </div>
            {totalDiscounts > 0 && (
              <div className="flex justify-between items-center p-2.5 bg-rose-50/50 rounded-xl border border-rose-100 text-rose-800">
                <span className="font-medium">Total Diskon / Voucher</span>
                <span className="font-bold">-Rp {(totalDiscounts || 0).toLocaleString('id-ID')}</span>
              </div>
            )}
            {totalExpenseAmount > 0 && (
              <div className="flex justify-between items-center p-2.5 bg-rose-50/50 rounded-xl border border-rose-100 text-rose-800">
                <span className="font-medium flex items-center gap-1.5">
                  <ArrowDownRight className="w-4 h-4 text-rose-600" />
                  Pengeluaran Operasional Shift Ini
                </span>
                <span className="font-bold">-Rp {(totalExpenseAmount || 0).toLocaleString('id-ID')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2.5">
          <button
            onClick={handlePrintZReport}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Z-Report</span>
          </button>
          
          <button
            onClick={handleConfirmCloseShift}
            disabled={isClosing}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-md shadow-amber-500/20 cursor-pointer"
          >
            <CheckCircle className="w-4 h-4" />
            <span>{isClosing ? 'Menutup Shift...' : 'Konfirmasi Tutup Shift'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
