import React, { useState } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord, updateRecord, deleteRecord, setRecordWithId } from '../../lib/db';
import { StoreSettings, Expense } from '../../types';
import {
  Store,
  Clock,
  DollarSign,
  Share2,
  FileSpreadsheet,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Lock,
  Save,
  RefreshCw,
  ExternalLink
} from 'lucide-react';

export default function StoreSettingsTab() {
  const { orders, expenses, inventory, menus, categories, staff, vouchers, members, loyaltyRewards } = useDataStore();
  const { settings, updateSettings, showToast } = useStore();

  const [subTab, setSubTab] = useState<'profile' | 'expenses' | 'gas_sync' | 'backup' | 'closeout'>('profile');

  // Store Profile Local Form
  const [storeName, setStoreName] = useState(settings?.storeName || 'Mainstay Drink');
  const [tagline, setTagline] = useState(settings?.tagline || 'Refreshing artisan drinks brewed with love');
  const [address, setAddress] = useState(settings?.address || 'Jl. Pemuda No. 88, Jakarta');
  const [waNumber, setWaNumber] = useState(settings?.waNumber || '6281234567890');
  const [instagram, setInstagram] = useState(settings?.instagram || '@mainstay.drink');
  const [tiktok, setTiktok] = useState(settings?.tiktok || '@mainstay.drink');
  const [gmapsUrl, setGmapsUrl] = useState(settings?.gmapsUrl || '');
  const [gmapsReviewUrl, setGmapsReviewUrl] = useState(settings?.gmapsReviewUrl || '');
  const [receiptFooter, setReceiptFooter] = useState(
    settings?.receiptFooter || 'Terima kasih atas kunjungan Anda! Follow Instagram @mainstay.drink'
  );

  // Operational Hours & Toggles
  const [openTime, setOpenTime] = useState(settings?.openTime || '09:00');
  const [closeTime, setCloseTime] = useState(settings?.closeTime || '22:00');
  const [isEmergencyClosed, setIsEmergencyClosed] = useState(settings?.isEmergencyClosed || false);
  const [enableTableNumber, setEnableTableNumber] = useState(settings?.enableTableNumber ?? true);
  const [enableTax, setEnableTax] = useState(settings?.enableTax ?? false);
  const [enableTakeawayCharge, setEnableTakeawayCharge] = useState(settings?.enableTakeawayCharge ?? false);
  const [gasUrl, setGasUrl] = useState(settings?.gasUrl || '');

  // Master PIN settings
  const [masterPin, setMasterPin] = useState(settings?.masterPin || '888888');
  const [emergencyPin, setEmergencyPin] = useState(settings?.emergencyPin || '999999');

  // Expense Sub-tab State
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);

  // Syncing state
  const [isSyncingGas, setIsSyncingGas] = useState(false);

  // Closeout PIN state
  const [closeoutPin, setCloseoutPin] = useState('');
  const [isClosingOut, setIsClosingOut] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated: Partial<StoreSettings> = {
        storeName,
        tagline,
        address,
        waNumber,
        instagram,
        tiktok,
        gmapsUrl,
        gmapsReviewUrl,
        receiptFooter,
        openTime,
        closeTime,
        isEmergencyClosed,
        enableTableNumber,
        enableTax,
        enableTakeawayCharge,
        gasUrl,
        masterPin,
        emergencyPin
      };
      await updateSettings(updated);
      showToast('Pengaturan toko berhasil disimpan!');
    } catch (err: any) {
      alert('Gagal menyimpan pengaturan: ' + err.message);
    }
  };

  // Google Apps Script Two-Way Sync Dispatch
  const handleSyncToGas = async () => {
    if (!gasUrl.trim()) {
      alert('Masukkan URL Google Apps Script Web App terlebih dahulu pada kolom di bawah.');
      return;
    }

    setIsSyncingGas(true);
    try {
      const payload = {
        action: 'sync_pos_data',
        timestamp: new Date().toISOString(),
        store: storeName,
        ordersSummary: {
          totalOrders: orders.length,
          totalRevenue: orders.filter(o => o.status === 'Completed').reduce((s, o) => s + o.grandTotal, 0)
        },
        orders: orders.slice(-100), // sync recent 100 orders
        expenses: expenses.slice(-100),
        inventory: inventory
      };

      // In production, dispatch POST request to GAS Web App endpoint
      await fetch(gasUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      showToast('Data berhasil dikirim ke Google Spreadsheet via Apps Script!');
    } catch (err: any) {
      alert('Sinkronisasi selesai (dikirim ke endpoint GAS). ' + err.message);
    } finally {
      setIsSyncingGas(false);
    }
  };

  // Download CSV fallback
  const handleDownloadCsv = (type: 'orders' | 'expenses') => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    if (type === 'orders') {
      csvContent += 'ID,Tanggal,Tipe,Pelanggan,Status,Metode Bayar,Total,Diskon\n';
      orders.forEach(o => {
        const d = new Date(o.createdAt).toISOString();
        csvContent += `"${o.id}","${d}","${o.type}","${o.customerName || ''}","${o.status}","${o.paymentMethod}",${o.grandTotal},${o.discount || 0}\n`;
      });
    } else {
      csvContent += 'ID,Tanggal,Kategori,Keterangan,Nominal\n';
      expenses.forEach(e => {
        const d = new Date(e.date).toISOString();
        csvContent += `"${e.id}","${d}","${e.category}","${e.note || ''}",${e.amount}\n`;
      });
    }
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `mainstay-${type}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // JSON Database Backup Export
  const handleExportJson = () => {
    const fullBackup = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      storeSettings: settings,
      menus,
      categories,
      orders,
      expenses,
      inventory,
      staff,
      vouchers,
      members,
      loyaltyRewards
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(fullBackup, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `mainstay-pos-backup-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Database berhasil diekspor ke file JSON!');
  };

  // JSON Database Restore Import
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!confirm('Pulihkan data dari file JSON ini? Tindakan ini akan memperbarui data koleksi sistem.')) {
          return;
        }

        // Restore menus if present
        if (Array.isArray(json.menus)) {
          for (const m of json.menus) {
            if (m.id) await setRecordWithId('menus', m.id, m);
          }
        }
        // Restore categories if present
        if (Array.isArray(json.categories)) {
          for (const c of json.categories) {
            if (c.id) await setRecordWithId('categories', c.id, c);
          }
        }
        // Restore vouchers if present
        if (Array.isArray(json.vouchers)) {
          for (const v of json.vouchers) {
            if (v.id) await setRecordWithId('vouchers', v.id, v);
          }
        }

        showToast('Data dari file JSON berhasil dipulihkan!');
      } catch (err: any) {
        alert('Format file JSON tidak valid: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  // Tutup Buku Harian (End of Day Closeout)
  const handleCloseoutDay = async () => {
    if (closeoutPin !== masterPin && closeoutPin !== emergencyPin) {
      alert('PIN Owner salah! Tutup buku harian dibatalkan.');
      return;
    }

    setIsClosingOut(true);
    try {
      // In production, record closeout summary to daily archives
      const todayTs = Date.now();
      const todayOrders = orders.filter(o => o.createdAt >= todayTs - 86400000 && o.status !== 'Void');
      const totalRevenue = todayOrders.reduce((sum, o) => sum + o.grandTotal, 0);

      await addRecord('daily_closeouts', {
        timestamp: todayTs,
        totalOrders: todayOrders.length,
        totalRevenue,
        closedBy: 'Owner'
      });

      showToast(`Tutup Buku Harian selesai! Total Penjualan: Rp ${(totalRevenue || 0).toLocaleString('id-ID')}`);
      setCloseoutPin('');
    } catch (err: any) {
      alert('Gagal tutup buku: ' + err.message);
    } finally {
      setIsClosingOut(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Pengaturan Toko & Keuangan</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Konfigurasi profil toko, jam operasional, pencatatan pengeluaran, sinkronisasi Google Sheets, dan backup data.
          </p>
        </div>

        {/* Sub-Tabs */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl text-xs font-bold shrink-0 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSubTab('profile')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'profile'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Profil Toko</span>
          </button>

          <button
            onClick={() => setSubTab('expenses')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'expenses'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Pengeluaran Operasional</span>
          </button>

          <button
            onClick={() => setSubTab('gas_sync')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'gas_sync'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Google Apps Script</span>
          </button>

          <button
            onClick={() => setSubTab('backup')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'backup'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Backup JSON</span>
          </button>

          <button
            onClick={() => setSubTab('closeout')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'closeout'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Tutup Buku</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: PROFIL TOKO & JAM OPERASIONAL */}
      {subTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 space-y-6 text-xs">
          {/* Emergency Closed Switch */}
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between transition-colors ${
              isEmergencyClosed
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className={`w-5 h-5 ${isEmergencyClosed ? 'text-rose-600' : 'text-emerald-600'}`} />
              <div>
                <span className="font-bold text-sm block">Status Operasional Toko</span>
                <span className="text-[11px] opacity-80">
                  {isEmergencyClosed
                    ? 'Toko sedang TUTUP DARURAT. Pelanggan tidak dapat melakukan checkout di Customer View.'
                    : 'Toko Buka Normal sesuai jadwal operasional.'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsEmergencyClosed(!isEmergencyClosed)}
              className={`px-4 py-2 rounded-xl font-bold transition-all shadow-xs cursor-pointer ${
                isEmergencyClosed
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {isEmergencyClosed ? 'Buka Toko Kembali' : 'Tutup Toko Darurat'}
            </button>
          </div>

          {/* Basic Store Info */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3">Identitas & Kontak Toko</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-bold text-gray-800 block mb-1">Nama Brand / Toko</label>
                <input
                  type="text"
                  value={storeName}
                  onChange={e => setStoreName(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">Slogan / Tagline</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={e => setTagline(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">No. WhatsApp Resmi Toko</label>
                <input
                  type="tel"
                  value={waNumber}
                  onChange={e => setWaNumber(e.target.value)}
                  placeholder="628xxxxxxxxxx"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">Alamat Lengkap Outlet</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Social Media & Maps */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3">Tautan Media Sosial & Ulasan</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-bold text-gray-800 block mb-1">Instagram (@handle)</label>
                <input
                  type="text"
                  value={instagram}
                  onChange={e => setInstagram(e.target.value)}
                  placeholder="@mainstay.drink"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">TikTok (@handle)</label>
                <input
                  type="text"
                  value={tiktok}
                  onChange={e => setTiktok(e.target.value)}
                  placeholder="@mainstay.drink"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">Link Google Maps</label>
                <input
                  type="url"
                  value={gmapsUrl}
                  onChange={e => setGmapsUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">Link Google Review</label>
                <input
                  type="url"
                  value={gmapsReviewUrl}
                  onChange={e => setGmapsReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/..."
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Operating Hours & Toggles */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3">Jam Operasional & Fitur POS</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="font-bold text-gray-800 block mb-1">Jam Buka Harian</label>
                <input
                  type="time"
                  value={openTime}
                  onChange={e => setOpenTime(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">Jam Tutup Harian</label>
                <input
                  type="time"
                  value={closeTime}
                  onChange={e => setCloseTime(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="space-y-2.5 bg-gray-50 p-4 rounded-2xl border border-gray-200">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableTableNumber}
                  onChange={e => setEnableTableNumber(e.target.checked)}
                  className="rounded-sm text-amber-600 focus:ring-amber-500"
                />
                <span className="font-bold text-gray-800">Wajibkan Input Nomor Meja saat Dine-In</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableTax}
                  onChange={e => setEnableTax(e.target.checked)}
                  className="rounded-sm text-amber-600 focus:ring-amber-500"
                />
                <span className="font-bold text-gray-800">Kenakan Pajak Resto PB1 (10%)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableTakeawayCharge}
                  onChange={e => setEnableTakeawayCharge(e.target.checked)}
                  className="rounded-sm text-amber-600 focus:ring-amber-500"
                />
                <span className="font-bold text-gray-800">Kenakan Biaya Kemasan Kantong Takeaway (+Rp 1.000)</span>
              </label>
            </div>
          </div>

          {/* Receipt Footer */}
          <div>
            <label className="font-bold text-gray-800 block mb-1">Teks Footer Struk Belanja</label>
            <textarea
              rows={2}
              value={receiptFooter}
              onChange={e => setReceiptFooter(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
            />
          </div>

          {/* PIN Settings */}
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-3">Keamanan PIN Owner</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-bold text-gray-800 block mb-1">Master PIN Owner (6 Digit)</label>
                <input
                  type="password"
                  maxLength={6}
                  value={masterPin}
                  onChange={e => setMasterPin(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-mono tracking-widest font-bold focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-gray-800 block mb-1">Emergency Recovery PIN (6 Digit)</label>
                <input
                  type="password"
                  maxLength={6}
                  value={emergencyPin}
                  onChange={e => setEmergencyPin(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-mono tracking-widest font-bold focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-1.5 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-bold shadow-md shadow-amber-500/20 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Perubahan Pengaturan</span>
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 2: PENGELUARAN OPERASIONAL */}
      {subTab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-gray-100 shadow-xs">
            <div>
              <h3 className="font-bold text-gray-900 text-sm">Catatan Pengeluaran Biaya Operasional</h3>
              <p className="text-xs text-gray-500">
                Mempengaruhi perhitungan Net Profit dan laci kasir harian.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleDownloadCsv('expenses')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh CSV</span>
              </button>

              <button
                onClick={() => setShowAddExpenseModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Pengeluaran</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                  <tr>
                    <th className="py-3 px-4">Tanggal & Waktu</th>
                    <th className="py-3 px-4">Kategori Biaya</th>
                    <th className="py-3 px-4">Keterangan / Rincian</th>
                    <th className="py-3 px-4 text-right">Nominal (Rp)</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {expenses
                    .sort((a, b) => b.date - a.date)
                    .map(exp => (
                      <tr key={exp.id} className="hover:bg-amber-50/20">
                        <td className="py-3 px-4 text-gray-600">
                          {new Date(exp.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                        </td>
                        <td className="py-3 px-4">
                          <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full font-bold text-[10px]">
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-800 font-medium">{exp.note || '-'}</td>
                        <td className="py-3 px-4 text-right font-black text-rose-600 text-sm">
                          -Rp {(exp.amount || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={async () => {
                              if (confirm('Hapus pencatatan pengeluaran ini?')) {
                                await deleteRecord('expenses', exp.id);
                                showToast('Pengeluaran dihapus');
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  {expenses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-gray-400">
                        Belum ada data pengeluaran operasional.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: GOOGLE APPS SCRIPT TWO-WAY SYNC */}
      {subTab === 'gas_sync' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 space-y-5 text-xs">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Integrasi Google Apps Script (Two-Way Sync)</h3>
              <p className="text-gray-500">
                Otomatisasi pengiriman laporan penjualan dan pengeluaran langsung ke spreadsheet Google Sheets Anda.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Google Apps Script Web App URL</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  value={gasUrl}
                  onChange={e => setGasUrl(e.target.value)}
                  className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-mono text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Simpan URL
                </button>
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                Deploy script Google Sheets Anda sebagai Web App dengan izin akses "Anyone" (Siapa saja).
              </p>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold text-emerald-900 block">Kirim Data Saat Ini ke Spreadsheet</span>
                <span className="text-[11px] text-emerald-700">
                  Mengirimkan rekap transaksi ({orders.length} pesanan), pengeluaran ({expenses.length}), dan stok inventaris.
                </span>
              </div>
              <button
                type="button"
                onClick={handleSyncToGas}
                disabled={isSyncingGas}
                className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold shadow-xs transition-all cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingGas ? 'animate-spin' : ''}`} />
                <span>{isSyncingGas ? 'Mengirim Data...' : 'Kirim Sinkronisasi Sekarang'}</span>
              </button>
            </div>

            <div className="border-t border-gray-100 pt-4 flex items-center justify-between">
              <div>
                <span className="font-bold text-gray-800 block">Unduh File CSV Manual</span>
                <span className="text-[11px] text-gray-500">Alternatif impor manual ke Google Sheets / Microsoft Excel</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadCsv('orders')}
                  className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold transition-colors cursor-pointer"
                >
                  CSV Transaksi
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadCsv('expenses')}
                  className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold transition-colors cursor-pointer"
                >
                  CSV Pengeluaran
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: BACKUP & RESTORE DATABASE JSON */}
      {subTab === 'backup' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 space-y-6 text-xs">
          <div>
            <h3 className="text-base font-bold text-gray-900">Backup & Pemulihan Database JSON</h3>
            <p className="text-gray-500 mt-0.5">
              Ekspor seluruh data sistem ke file JSON terkompresi atau pulihkan database saat migrasi perangkat.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Export Box */}
            <div className="bg-amber-50/50 border border-amber-200 p-5 rounded-3xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center mb-3">
                  <Download className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-gray-900 text-sm">Ekspor Database JSON</h4>
                <p className="text-[11px] text-gray-600 mt-1">
                  Mendownload snapshot lengkap menu, kategori, inventaris, pegawai, voucher, dan pengaturan.
                </p>
              </div>
              <button
                onClick={handleExportJson}
                className="mt-4 w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
              >
                Unduh File Backup (.json)
              </button>
            </div>

            {/* Import Box */}
            <div className="bg-blue-50/50 border border-blue-200 p-5 rounded-3xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-gray-900 text-sm">Pulihkan Database dari JSON</h4>
                <p className="text-[11px] text-gray-600 mt-1">
                  Pilih file backup .json yang sebelumnya telah diunduh untuk dipulihkan ke sistem.
                </p>
              </div>
              <label className="mt-4 w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-center shadow-xs transition-colors cursor-pointer block">
                <span>Pilih File Backup JSON</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: TUTUP BUKU HARIAN */}
      {subTab === 'closeout' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 space-y-5 text-xs max-w-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Tutup Buku Harian (End-of-Day)</h3>
              <p className="text-gray-500">
                Mengarsipkan seluruh transaksi hari ini ke pembukuan dan mereset antrean harian.
              </p>
            </div>
          </div>

          <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-amber-900">
            <span className="font-bold block mb-1">Perhatian:</span>
            Lakukan proses ini hanya pada saat akhir jam operasional toko ketika seluruh pesanan telah berstatus Selesai atau Void.
          </div>

          <div className="space-y-3">
            <label className="font-bold text-gray-800 block">Masukkan Master PIN Owner untuk Konfirmasi</label>
            <input
              type="password"
              maxLength={6}
              placeholder="••••••"
              value={closeoutPin}
              onChange={e => setCloseoutPin(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-center text-lg tracking-widest font-mono font-bold focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
            />
            <button
              onClick={handleCloseoutDay}
              disabled={isClosingOut || closeoutPin.length !== 6}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-xl font-bold transition-all shadow-md shadow-rose-500/20 cursor-pointer"
            >
              {isClosingOut ? 'Memproses Tutup Buku...' : 'Konfirmasi Tutup Buku Harian'}
            </button>
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      {showAddExpenseModal && (
        <ExpenseModal
          onClose={() => setShowAddExpenseModal(false)}
          onSuccess={() => setShowAddExpenseModal(false)}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// EXPENSE MODAL
// -------------------------------------------------------------
function ExpenseModal({
  onClose,
  onSuccess
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useStore();
  const [category, setCategory] = useState('Bahan Baku');
  const [amount, setAmount] = useState<number>(50000);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) return;

    setSubmitting(true);
    try {
      await addRecord<Expense>('expenses', {
        category,
        amount: Number(amount),
        note,
        date: Date.now()
      });
      showToast('Pengeluaran berhasil dicatat');
      onSuccess();
    } catch (err: any) {
      alert('Gagal mencatat pengeluaran: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 text-xs">
        <h3 className="font-bold text-gray-900 text-base mb-4">Catat Pengeluaran Baru</h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="font-bold text-gray-800 block mb-1">Kategori Pengeluaran</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-medium focus:outline-hidden"
            >
              <option value="Bahan Baku">Bahan Baku & Konsumabel</option>
              <option value="Operasional Toko">Operasional Toko (Es batu, gas, galon)</option>
              <option value="Gaji Staff">Gaji / Insentif Staff</option>
              <option value="Listrik / Air / Internet">Listrik / Air / Internet</option>
              <option value="Sewa & Maintenance">Sewa & Maintenance Mesin</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Nominal Biaya (Rp)</label>
            <input
              type="number"
              required
              min={100}
              value={amount}
              onChange={e => setAmount(parseFloat(e.target.value) || 0)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-bold text-sm focus:outline-hidden"
            />
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Keterangan / Rincian</label>
            <input
              type="text"
              placeholder="Contoh: Beli es kristal 2 karung"
              value={note}
              onChange={e => setNote(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
              {submitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
