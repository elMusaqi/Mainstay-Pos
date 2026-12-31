import React, { useState } from 'react';
import {
  AlertTriangle,
  Trash2,
  Download,
  CheckCircle2,
  X,
  ShieldAlert,
  FileText,
  Loader2,
  Check
} from 'lucide-react';
import { Order } from '../../types';
import { deleteRecord } from '../../lib/db';
import { useStore } from '../../store';

export interface ClearCompletedOrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  completedOrders: Order[];
  onSuccess?: () => void;
}

export default function ClearCompletedOrdersModal({
  isOpen,
  onClose,
  completedOrders,
  onSuccess
}: ClearCompletedOrdersModalProps) {
  const { showToast } = useStore();
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const count = completedOrders.length;
  const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
  const totalItems = completedOrders.reduce(
    (sum, o) => sum + o.items.reduce((s, i) => s + (i.quantity || 1), 0),
    0
  );

  // Quick CSV Backup Generator to prevent accidental data loss
  const handleDownloadBackup = () => {
    try {
      if (count === 0) return;

      const headers = [
        'Order ID',
        'Tanggal',
        'Waktu',
        'Tipe Pesanan',
        'Meja',
        'Pelanggan',
        'WhatsApp',
        'Metode Pembayaran',
        'Rincian Menu',
        'Total Item',
        'Total Harga (Rp)'
      ];

      const rows = completedOrders.map(o => {
        const d = new Date(o.createdAt);
        const dateStr = d.toLocaleDateString('id-ID');
        const timeStr = d.toLocaleTimeString('id-ID');
        const itemsDetail = o.items.map(i => `${i.quantity}x ${i.name}`).join('; ');
        const totalQty = o.items.reduce((s, i) => s + i.quantity, 0);
        return [
          o.id,
          dateStr,
          timeStr,
          o.type,
          o.tableNumber || '-',
          o.customerName || '-',
          o.customerWA || '-',
          o.paymentMethod,
          itemsDetail,
          totalQty,
          o.grandTotal || 0
        ];
      });

      const csvContent =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [headers.join(','), ...rows.map(e => e.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))].join('\n');

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `cadangan-pesanan-selesai-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setBackupDownloaded(true);
      showToast('Cadangan data pesanan selesai berhasil diunduh!');
    } catch (err: any) {
      setErrorMessage('Gagal mengunduh cadangan: ' + (err.message || 'Kesalahan sistem'));
    }
  };

  // Perform bulk deletion of all completed orders
  const handleExecuteClear = async () => {
    if (!isConfirmed || count === 0 || isDeleting) return;

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      // Execute deletion for all completed order records
      const deletePromises = completedOrders.map(order => deleteRecord('orders', order.id));
      const results = await Promise.allSettled(deletePromises);

      const failedDeletions = results.filter(r => r.status === 'rejected');

      if (failedDeletions.length > 0) {
        throw new Error(
          `Gagal menghapus ${failedDeletions.length} dari ${count} pesanan. Silakan periksa koneksi internet.`
        );
      }

      showToast(`Berhasil membersihkan ${count} riwayat pesanan selesai.`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error clearing completed orders:', err);
      setErrorMessage(err.message || 'Gagal menghapus pesanan selesai.');
      setIsDeleting(false);
    }
  };

  return (
    <div
      id="clear-completed-orders-modal-backdrop"
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs"
      onClick={e => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div
        id="clear-completed-orders-modal-card"
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden flex flex-col shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-rose-600 text-white flex justify-between items-start gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-lg leading-tight">
                Konfirmasi Pembersihan Riwayat Selesai
              </h2>
              <p className="text-xs text-rose-100 mt-0.5">
                Perlindungan data terhadap penghapusan riwayat transaksi
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-clear-modal-btn"
            onClick={onClose}
            disabled={isDeleting}
            className="p-1.5 rounded-full hover:bg-white/20 transition-colors text-white cursor-pointer disabled:opacity-50"
            title="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Main Warning Notice */}
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-950 space-y-1">
              <p className="font-bold">
                Peringatan: Data yang dihapus tidak dapat dipulihkan!
              </p>
              <p className="text-rose-800/90 leading-relaxed">
                Tindakan ini akan menghapus <strong>{count} pesanan berstatus Selesai (Completed)</strong> secara permanen dari basis data sistem POS.
              </p>
            </div>
          </div>

          {/* Active Orders Safe Guarantee */}
          <div className="p-3 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">
              Pesanan aktif di antrean (<strong>Pending</strong> & <strong>Sedang Dimasak</strong>) <strong>tetap aman</strong> dan tidak akan terhapus.
            </span>
          </div>

          {/* Data Impact Summary Metrics */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-black text-gray-500 uppercase tracking-wider block">
              Ringkasan Data yang Akan Dihapus
            </span>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-center">
                <span className="text-[10px] font-bold text-gray-500 block">Total Pesanan</span>
                <span className="text-base font-black text-gray-900 font-mono mt-0.5 block">
                  {count}
                </span>
                <span className="text-[9px] text-gray-400">Order Selesai</span>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-center">
                <span className="text-[10px] font-bold text-gray-500 block">Total Item</span>
                <span className="text-base font-black text-amber-700 font-mono mt-0.5 block">
                  {totalItems}
                </span>
                <span className="text-[9px] text-gray-400">Cup/Porsi Minuman</span>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-center">
                <span className="text-[10px] font-bold text-gray-500 block">Total Omset</span>
                <span className="text-xs font-black text-emerald-800 font-mono mt-1 block truncate" title={`Rp ${totalRevenue.toLocaleString('id-ID')}`}>
                  Rp {totalRevenue.toLocaleString('id-ID')}
                </span>
                <span className="text-[9px] text-gray-400">Nilai Transaksi</span>
              </div>
            </div>
          </div>

          {/* Accidental Data Loss Safeguard: CSV Backup Action */}
          <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-gray-900">
                    Amankan Cadangan Data (Sangat Disarankan)
                  </h4>
                  <p className="text-[11px] text-gray-600">
                    Unduh file CSV sebelum membersihkan riwayat untuk keperluan pembukuan.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              id="download-backup-before-clear-btn"
              onClick={handleDownloadBackup}
              disabled={count === 0 || isDeleting}
              className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs ${
                backupDownloaded
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300'
              }`}
            >
              {backupDownloaded ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>File Cadangan CSV Berhasil Diunduh!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-amber-600" />
                  <span>Unduh Cadangan CSV Sekarang</span>
                </>
              )}
            </button>
          </div>

          {/* Error notice if any */}
          {errorMessage && (
            <div className="p-3 bg-rose-100 border border-rose-300 rounded-xl text-xs text-rose-950 font-medium">
              {errorMessage}
            </div>
          )}

          {/* Checkbox safety acknowledgment */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-200 hover:bg-gray-50 cursor-pointer select-none transition-colors">
            <input
              type="checkbox"
              id="confirm-clear-completed-checkbox"
              checked={isConfirmed}
              onChange={e => setIsConfirmed(e.target.checked)}
              disabled={isDeleting || count === 0}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
            />
            <span className="text-xs text-gray-700 font-medium leading-relaxed">
              Saya memahami bahwa tindakan ini bersifat <strong>permanen</strong> dan menyetujui penghapusan seluruh <strong>{count} pesanan selesai</strong> dari sistem.
            </span>
          </label>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between gap-3">
          <button
            type="button"
            id="cancel-clear-completed-btn"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>

          <button
            type="button"
            id="execute-clear-completed-btn"
            onClick={handleExecuteClear}
            disabled={!isConfirmed || count === 0 || isDeleting}
            className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs text-white transition-all shadow-xs ${
              !isConfirmed || count === 0 || isDeleting
                ? 'bg-rose-300 cursor-not-allowed opacity-60'
                : 'bg-rose-600 hover:bg-rose-700 active:scale-98 cursor-pointer shadow-rose-200'
            }`}
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menghapus {count} Pesanan...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Ya, Hapus {count} Pesanan Selesai</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
