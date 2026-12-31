import React, { useState, useMemo, useEffect } from 'react';
import { useDataStore } from '../../dataStore';
import { Order } from '../../types';
import { 
  getFirestoreOrders, 
  subscribeToFirestoreOrders, 
  syncOrdersToFirestore 
} from '../../lib/db';
import { useStore } from '../../store';
import {
  Clock,
  Calendar,
  Search,
  Printer,
  FileText,
  CreditCard,
  Banknote,
  Sparkles,
  Layers,
  MapPin,
  CheckCircle2,
  Filter,
  ArrowUpDown,
  Download,
  X,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Info,
  Trash2,
  Database,
  RefreshCw,
  Eye,
  Copy,
  Check,
  Send,
  AlertCircle,
  ExternalLink,
  Receipt,
  User,
  Phone,
  Tag
} from 'lucide-react';
import TimeSinceOrderBadge from './TimeSinceOrderBadge';
import ClearCompletedOrdersModal from './ClearCompletedOrdersModal';
import OrderTagBadge from './OrderTagBadge';

interface KasirOrderHistoryTabProps {
  onPrint: (order: Order, mode: 'customer' | 'kitchen') => void;
}

export default function KasirOrderHistoryTab({ onPrint }: KasirOrderHistoryTabProps) {
  const { orders: localOrders } = useDataStore();
  const { showToast, settings } = useStore();

  // Firestore orders state & synchronization
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [isLoadingFirestore, setIsLoadingFirestore] = useState(true);
  const [isPulling, setIsPulling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [lastPulledAt, setLastPulledAt] = useState<Date | null>(null);

  // Search, Filter, and Sort states
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7days' | 'month' | 'custom'>('all');
  const [customDate, setCustomDate] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);

  // Review Order Detail Modal State
  const [reviewedOrder, setReviewedOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Pull past transactions from Firestore
  const handlePullFromFirestore = async (showNotification = false) => {
    try {
      setIsPulling(true);
      setFirestoreError(null);
      const data = await getFirestoreOrders();
      setFirestoreOrders(data);
      setLastPulledAt(new Date());
      if (showNotification) {
        showToast(`Berhasil memuat ${data.length} transaksi dari Firestore`);
      }
    } catch (err: any) {
      console.warn('Gagal menarik pesanan dari Firestore:', err);
      setFirestoreError(err?.message || 'Gagal tersambung ke Firestore');
    } finally {
      setIsLoadingFirestore(false);
      setIsPulling(false);
    }
  };

  // Subscribe to Firestore updates
  useEffect(() => {
    handlePullFromFirestore();

    const unsubscribe = subscribeToFirestoreOrders(
      (data) => {
        setFirestoreOrders(data);
        setIsLoadingFirestore(false);
        setFirestoreError(null);
        if (!lastPulledAt) setLastPulledAt(new Date());
      },
      (err) => {
        console.warn('Firestore subscription warning:', err);
        setFirestoreError('Koneksi Firestore dialihkan ke cache lokal');
        setIsLoadingFirestore(false);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Merge Firestore past orders with local orders (deduplicate by id)
  const mergedOrders = useMemo(() => {
    const map = new Map<string, Order>();

    // 1. Add local orders as base
    if (Array.isArray(localOrders)) {
      localOrders.forEach((o) => {
        if (o && o.id) map.set(o.id, o);
      });
    }

    // 2. Overlay Firestore orders
    if (Array.isArray(firestoreOrders)) {
      firestoreOrders.forEach((o) => {
        if (o && o.id) map.set(o.id, o);
      });
    }

    return Array.from(map.values());
  }, [localOrders, firestoreOrders]);

  // Filter ONLY completed orders
  const completedOrders = useMemo(() => {
    return mergedOrders.filter(o => o.status === 'Completed');
  }, [mergedOrders]);

  // Check if any local completed orders are missing in Firestore
  const unSyncedOrdersCount = useMemo(() => {
    const firestoreIds = new Set(firestoreOrders.map(o => o.id));
    return completedOrders.filter(o => !firestoreIds.has(o.id)).length;
  }, [completedOrders, firestoreOrders]);

  // Sync missing completed orders to Firestore
  const handleSyncToFirestore = async () => {
    try {
      setIsSyncing(true);
      const count = await syncOrdersToFirestore(completedOrders);
      showToast(`Sinkronisasi selesai: ${count} disimpan ke Firestore`);
      handlePullFromFirestore(false);
    } catch (err: any) {
      console.error('Sync error:', err);
      showToast('Gagal melakukan sinkronisasi ke Firestore');
    } finally {
      setIsSyncing(false);
    }
  };

  // Calculations for summary stats
  const stats = useMemo(() => {
    const totalCount = completedOrders.length;
    const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    const avgOrderValue = totalCount > 0 ? Math.round(totalRevenue / totalCount) : 0;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayOrders = completedOrders.filter(o => o.createdAt >= startOfToday.getTime());
    const todayRevenue = todayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    return {
      totalCount,
      totalRevenue,
      avgOrderValue,
      todayCount: todayOrders.length,
      todayRevenue
    };
  }, [completedOrders]);

  // Filtered & Sorted orders
  const filteredOrders = useMemo(() => {
    let result = [...completedOrders];

    // Search query filter (Order ID, customer name, WA, table, item name)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(o => {
        const matchId = o.id.toLowerCase().includes(q);
        const matchCustomer = o.customerName?.toLowerCase().includes(q);
        const matchWa = o.customerWA?.toLowerCase().includes(q);
        const matchTable = o.tableNumber?.toLowerCase().includes(q);
        const matchStaff = o.staffName?.toLowerCase().includes(q);
        const matchItems = o.items.some(i => i.name.toLowerCase().includes(q));
        return matchId || matchCustomer || matchWa || matchTable || matchStaff || matchItems;
      });
    }

    // Date filter
    const now = new Date();
    if (dateFilter === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      result = result.filter(o => o.createdAt >= startOfDay);
    } else if (dateFilter === '7days') {
      const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
      result = result.filter(o => o.createdAt >= sevenDaysAgo);
    } else if (dateFilter === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      result = result.filter(o => o.createdAt >= startOfMonth);
    } else if (dateFilter === 'custom' && customDate) {
      const [year, month, day] = customDate.split('-').map(Number);
      const startOfCustom = new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
      const endOfCustom = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
      result = result.filter(o => o.createdAt >= startOfCustom && o.createdAt <= endOfCustom);
    }

    // Channel / Type filter
    if (channelFilter !== 'all') {
      result = result.filter(o => o.type === channelFilter);
    }

    // Payment filter
    if (paymentFilter !== 'all') {
      result = result.filter(o => o.paymentMethod === paymentFilter);
    }

    // Sort order
    result.sort((a, b) => {
      if (sortOption === 'newest') return b.createdAt - a.createdAt;
      if (sortOption === 'oldest') return a.createdAt - b.createdAt;
      if (sortOption === 'highest') return (b.grandTotal || 0) - (a.grandTotal || 0);
      if (sortOption === 'lowest') return (a.grandTotal || 0) - (b.grandTotal || 0);
      return b.createdAt - a.createdAt;
    });

    return result;
  }, [completedOrders, searchQuery, dateFilter, customDate, channelFilter, paymentFilter, sortOption]);

  // Relative time helper
  const getRelativeTime = (timestamp: number) => {
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 60) return 'Baru saja';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} hari lalu`;
  };

  // Export filtered orders to CSV
  const handleExportCSV = () => {
    if (filteredOrders.length === 0) {
      alert('Tidak ada data pesanan untuk diekspor.');
      return;
    }

    const headers = ['Order ID', 'Tanggal', 'Waktu', 'Tipe', 'Meja', 'Pelanggan', 'WhatsApp', 'Metode Pembayaran', 'Total Item', 'Total Harga (Rp)'];
    const rows = filteredOrders.map(o => {
      const d = new Date(o.createdAt);
      const dateStr = d.toLocaleDateString('id-ID');
      const timeStr = d.toLocaleTimeString('id-ID');
      const totalItems = o.items.reduce((s, i) => s + i.quantity, 0);
      return [
        o.id,
        dateStr,
        timeStr,
        o.type,
        o.tableNumber || '-',
        o.customerName || '-',
        o.customerWA || '-',
        o.paymentMethod,
        totalItems,
        o.grandTotal
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.map(cell => `"${cell}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `order-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Top Banner / Section Header */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black shadow-xs">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight">Order History</h2>
                <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{stats.totalCount} Selesai</span>
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Arsip transaksi pesanan selesai dengan catatan waktu (timestamp) dan total harga transaksi dari Firestore.
              </p>
            </div>
          </div>
        </div>

        {/* Quick CSV Export & View Mode Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex bg-gray-100 p-1 rounded-2xl border border-gray-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-gray-900 shadow-2xs font-black'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Kartu
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-gray-900 shadow-2xs font-black'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Tabel
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
            title="Ekspor Laporan CSV"
          >
            <Download className="w-3.5 h-3.5 text-amber-600" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            id="clear-completed-orders-btn"
            onClick={() => setShowClearModal(true)}
            disabled={stats.totalCount === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed text-rose-900 border border-rose-200 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
            title={
              stats.totalCount === 0
                ? 'Tidak ada pesanan selesai untuk dibersihkan'
                : 'Buka dialog konfirmasi untuk membersihkan riwayat pesanan selesai'
            }
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>Bersihkan Riwayat ({stats.totalCount})</span>
          </button>
        </div>
      </div>

      {/* Firestore Cloud Database Status & Pull Actions Bar */}
      <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-emerald-50/60 rounded-2xl p-3.5 sm:p-4 border border-blue-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-gray-900">Firestore Cloud Database</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Tersambung ({firestoreOrders.length} transaksi di Cloud)</span>
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {lastPulledAt ? (
                <>Terakhir ditarik: <span className="font-semibold text-gray-700">{lastPulledAt.toLocaleTimeString('id-ID')}</span></>
              ) : (
                'Memuat riwayat transaksi dari Cloud...'
              )}
              {unSyncedOrdersCount > 0 && (
                <span className="ml-2 text-amber-700 font-semibold">• {unSyncedOrdersCount} pesanan belum tersinkron ke Cloud</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:shrink-0">
          {unSyncedOrdersCount > 0 && (
            <button
              type="button"
              onClick={handleSyncToFirestore}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
              title="Unggah pesanan lokal yang belum ada di Firestore"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : `Sync ${unSyncedOrdersCount} ke Firestore`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handlePullFromFirestore(true)}
            disabled={isPulling}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-gray-50 disabled:opacity-50 text-blue-700 border border-blue-200 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
            title="Tarik transaksi masa lalu terbaru langsung dari database Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isPulling ? 'animate-spin' : ''}`} />
            <span>{isPulling ? 'Menarik Data...' : 'Tarik dari Firestore'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Total Omset Selesai</div>
          <div className="text-lg sm:text-xl font-black text-gray-900 mt-1">
            Rp {(stats.totalRevenue || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">Dari seluruh {stats.totalCount || 0} pesanan</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Omset Hari Ini</div>
          <div className="text-lg sm:text-xl font-black text-emerald-600 mt-1">
            Rp {(stats.todayRevenue || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-emerald-800/70 mt-0.5">{stats.todayCount || 0} transaksi hari ini</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Rata-Rata Order (AOV)</div>
          <div className="text-lg sm:text-xl font-black text-amber-600 mt-1">
            Rp {(stats.avgOrderValue || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">Nilai keranjang rata-rata</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Hasil Filter</div>
          <div className="text-lg sm:text-xl font-black text-purple-700 mt-1">
            {filteredOrders.length} Pesanan
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">
            Total Rp {filteredOrders.reduce((s, o) => s + (o.grandTotal || 0), 0).toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs space-y-3">
        {/* Search Row */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari ID Pesanan (#KAS-..., #CUS-...), Nama Pelanggan, Meja, atau Menu..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Date Range Pills */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            {(['all', 'today', '7days', 'month', 'custom'] as const).map(df => {
              const labels = {
                all: 'Semua',
                today: 'Hari Ini',
                '7days': '7 Hari',
                month: 'Bulan Ini',
                custom: 'Tanggal'
              };
              return (
                <button
                  key={df}
                  type="button"
                  onClick={() => setDateFilter(df)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    dateFilter === df
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
                  }`}
                >
                  {labels[df]}
                </button>
              );
            })}
          </div>

          {/* Custom Date Input (when 'custom' is active) */}
          {dateFilter === 'custom' && (
            <input
              type="date"
              value={customDate}
              onChange={e => setCustomDate(e.target.value)}
              className="px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          )}
        </div>

        {/* Secondary Filters: Channel, Payment, Sort */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 text-xs">
          <div className="flex items-center gap-1.5 text-gray-500 font-bold">
            <Filter className="w-3.5 h-3.5 text-amber-600" />
            <span>Filter:</span>
          </div>

          {/* Channel Filter */}
          <select
            value={channelFilter}
            onChange={e => setChannelFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-700 focus:outline-none"
          >
            <option value="all">Semua Channel</option>
            <option value="Walk-in">Walk-in</option>
            <option value="Pre-Order">Pre-Order</option>
            <option value="GrabFood">GrabFood</option>
            <option value="GoFood">GoFood</option>
            <option value="ShopeeFood">ShopeeFood</option>
          </select>

          {/* Payment Method Filter */}
          <select
            value={paymentFilter}
            onChange={e => setPaymentFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-700 focus:outline-none"
          >
            <option value="all">Semua Pembayaran</option>
            <option value="Cash">Cash / Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Split">Split Payment</option>
            <option value="Ojol-Pay">Ojol-Pay</option>
          </select>

          {/* Sort Option */}
          <div className="ml-auto flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={sortOption}
              onChange={e => setSortOption(e.target.value as any)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-700 focus:outline-none"
            >
              <option value="newest">Waktu Terbaru</option>
              <option value="oldest">Waktu Terlama</option>
              <option value="highest">Total Tertinggi</option>
              <option value="lowest">Total Terendah</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Orders Display: Cards View */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOrders.map(order => {
            const orderDate = new Date(order.createdAt);
            const dateFormatted = orderDate.toLocaleDateString('id-ID', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            });
            const timeFormatted = orderDate.toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            });
            const isExpanded = expandedOrderId === order.id;

            return (
              <div
                key={order.id}
                className="bg-white rounded-3xl border border-gray-200/90 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
              >
                <div className="p-4 sm:p-5">
                  {/* Top Order Badge & ID */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-gray-900 text-sm tracking-tight">{order.id}</span>
                        {order.tableNumber && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-100 text-purple-800 border border-purple-200">
                            <MapPin className="w-3 h-3 text-purple-600" /> {order.tableNumber}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Selesai
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                        {order.type} • {order.paymentMethod}
                      </div>
                      {order.tags && order.tags.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap mt-1.5">
                          {order.tags.map(t => (
                            <OrderTagBadge key={t} tag={t} size="xs" />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Prominent Timestamp & Time Since Order Badge */}
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <TimeSinceOrderBadge
                        id={`history-time-since-${order.id}`}
                        createdAt={order.createdAt}
                        status={order.status}
                        compact
                      />
                      <div className="flex items-center justify-end gap-1 text-[11px] font-semibold text-gray-500 bg-gray-50 px-2 py-0.5 rounded-lg border border-gray-100">
                        <Clock className="w-3 h-3 text-gray-400" />
                        <span>{timeFormatted}</span>
                      </div>
                    </div>
                  </div>

                  {/* Date Banner */}
                  <div className="bg-gray-50 border border-gray-100 rounded-xl px-3 py-1.5 mb-3 flex items-center justify-between text-xs text-gray-600">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-gray-400" />
                      <span className="font-medium">{dateFormatted}</span>
                    </div>
                    {order.staffName && (
                      <span className="text-[10px] text-gray-400 font-medium">Kasir: {order.staffName}</span>
                    )}
                  </div>

                  {/* Customer Info (if available) */}
                  {order.customerName && (
                    <div className="mb-3 text-xs font-semibold text-gray-800 bg-amber-50/60 p-2.5 rounded-xl border border-amber-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold">{order.customerName}</span>
                        {order.isMember && (
                          <span className="text-[9px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded font-black">
                            Member
                          </span>
                        )}
                      </div>
                      {order.customerWA && <span className="text-gray-500 text-[11px]">{order.customerWA}</span>}
                    </div>
                  )}

                  {/* Items List Summary / Dropdown */}
                  <div className="my-3">
                    <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase tracking-wider pb-1.5 border-b border-gray-100">
                      <span>Menu Minuman ({order.items.reduce((s, i) => s + i.quantity, 0)} Item)</span>
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                        className="text-amber-800 hover:text-amber-900 font-bold flex items-center gap-1 cursor-pointer normal-case text-xs"
                      >
                        {isExpanded ? (
                          <>Ciutkan <ChevronUp className="w-3.5 h-3.5" /></>
                        ) : (
                          <>Buka Detail ({order.items.length}) <ChevronDown className="w-3.5 h-3.5" /></>
                        )}
                      </button>
                    </div>

                    <div className="space-y-2 mt-2">
                      {(isExpanded ? order.items : order.items.slice(0, 2)).map((item, idx) => (
                        <div key={idx} className="bg-gray-50/80 rounded-xl p-2.5 border border-gray-200/70 text-xs space-y-1">
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center min-w-[24px] h-5 px-1 bg-amber-500 text-white font-black text-[11px] rounded-md shadow-2xs shrink-0">
                                {item.quantity}x
                              </span>
                              <span className="font-bold text-gray-900 leading-tight">{item.name}</span>
                            </div>
                            <span className="text-gray-600 font-semibold shrink-0 text-xs">
                              Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                            </span>
                          </div>
                          {(item.size || item.iceLevel || item.sugarLevel || item.selectedToppings?.length || item.notes) && (
                            <div className="flex flex-wrap gap-1 pt-0.5 pl-7">
                              {item.size && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200/60">
                                  Ukuran: {item.size.name}
                                </span>
                              )}
                              {item.iceLevel && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-cyan-50 text-cyan-800 border border-cyan-200/60">
                                  ❄️ {item.iceLevel.name}
                                </span>
                              )}
                              {item.sugarLevel && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200/60">
                                  🍬 {item.sugarLevel.name}
                                </span>
                              )}
                              {item.selectedToppings?.map((t, i) => (
                                <span key={i} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200/60">
                                  🧋 {t.name}
                                </span>
                              ))}
                              {item.notes && (
                                <div className="w-full text-[10px] font-bold text-amber-950 italic bg-amber-100/70 p-1.5 rounded-lg border border-amber-200/80">
                                  Catatan: "{item.notes}"
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {!isExpanded && order.items.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(order.id)}
                        className="w-full mt-2 py-1.5 text-center text-xs font-bold text-amber-800 hover:text-amber-900 bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200/70 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Buka +{order.items.length - 2} Item Lainnya</span>
                      </button>
                    )}
                  </div>

                  {/* Total Price Bar */}
                  <div className="mt-3 pt-3 border-t-2 border-dashed border-gray-200 bg-amber-50/40 -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 p-4 sm:p-5 flex flex-col gap-1.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-xs font-bold text-gray-600">Total Transaksi</span>
                      <span className="text-base sm:text-lg font-black text-amber-600 tracking-tight">
                        Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                      </span>
                    </div>

                    {/* Payment breakdown */}
                    <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-amber-200/50">
                      <div className="flex items-center gap-1 font-semibold text-gray-700">
                        {order.paymentMethod === 'Cash' ? (
                          <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                        )}
                        <span>{order.paymentMethod}</span>
                      </div>

                      {order.cashTendered != null && Number(order.cashTendered) > 0 && (
                        <span>
                          Bayar: Rp {(order.cashTendered || 0).toLocaleString('id-ID')}{' '}
                          {order.change != null ? `(Kembali Rp ${(order.change || 0).toLocaleString('id-ID')})` : ''}
                        </span>
                      )}

                      {order.splitCashAmount != null && order.splitQrisAmount != null && (
                        <span>
                          Tunai: Rp {(order.splitCashAmount || 0).toLocaleString('id-ID')} • QRIS: Rp {(order.splitQrisAmount || 0).toLocaleString('id-ID')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions: Review Detail, Print Receipt & Kitchen Ticket */}
                <div className="px-4 py-3 bg-gray-50/80 border-t border-gray-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewedOrder(order)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition-colors cursor-pointer border border-blue-200 shadow-2xs"
                    title="Review Detail Pesanan Lengkap"
                  >
                    <Eye className="w-3.5 h-3.5 text-blue-600" />
                    <span>Review</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPrint(order, 'kitchen')}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                      title="Cetak Tiket Dapur"
                    >
                      <FileText className="w-3.5 h-3.5 text-gray-500" />
                      <span>Tiket Dapur</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPrint(order, 'customer')}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
                      title="Cetak Struk Kasir Thermal"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak Struk</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Orders Display: Table View */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 font-bold uppercase tracking-wider border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4">No. Pesanan</th>
                  <th className="py-3 px-4">Timestamp (Waktu)</th>
                  <th className="py-3 px-4">Tipe / Meja</th>
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4">Ringkasan Menu</th>
                  <th className="py-3 px-4">Metode Bayar</th>
                  <th className="py-3 px-4 text-right">Total Harga</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800 font-medium">
                {filteredOrders.map(order => {
                  const d = new Date(order.createdAt);
                  const dateStr = d.toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  });
                  const timeStr = d.toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit'
                  });
                  const totalItems = order.items.reduce((s, i) => s + i.quantity, 0);

                  return (
                    <tr key={order.id} className="hover:bg-amber-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-black text-gray-900">{order.id}</div>
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700 font-bold">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Selesai
                        </span>
                        {order.tags && order.tags.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap mt-1">
                            {order.tags.map(t => (
                              <OrderTagBadge key={t} tag={t} size="xs" />
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{timeStr}</span>
                          <TimeSinceOrderBadge
                            id={`history-table-time-${order.id}`}
                            createdAt={order.createdAt}
                            status={order.status}
                            compact
                            className="text-[10px] px-2 py-0.2"
                          />
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{dateStr}</div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-gray-800">{order.type}</div>
                        {order.tableNumber ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded mt-0.5">
                            <MapPin className="w-2.5 h-2.5" /> {order.tableNumber}
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-400">-</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {order.customerName ? (
                          <div>
                            <div className="font-bold text-gray-900">{order.customerName}</div>
                            {order.customerWA && (
                              <div className="text-[10px] text-gray-500">{order.customerWA}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 text-xs">-</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="max-w-xs truncate" title={order.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}>
                          <span className="font-bold text-gray-900">{totalItems} Minuman</span>
                          <span className="text-gray-500 text-[11px] block truncate">
                            {order.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-bold text-gray-800 bg-gray-100 px-2 py-1 rounded-lg text-[11px]">
                          {order.paymentMethod}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-black text-sm text-amber-600">
                          Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReviewedOrder(order)}
                            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors cursor-pointer border border-blue-200"
                            title="Review Detail Pesanan Lengkap"
                          >
                            <Eye className="w-4 h-4 text-blue-600" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrint(order, 'customer')}
                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 transition-colors cursor-pointer"
                            title="Cetak Struk"
                          >
                            <Printer className="w-4 h-4 text-amber-600" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrint(order, 'kitchen')}
                            className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors cursor-pointer"
                            title="Tiket Dapur"
                          >
                            <FileText className="w-4 h-4 text-gray-600" />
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
      )}

      {/* Empty State */}
      {filteredOrders.length === 0 && (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200/80 shadow-xs space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-gray-900 text-base">Tidak Ada Pesanan Selesai Ditemukan</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            {searchQuery || dateFilter !== 'all' || channelFilter !== 'all' || paymentFilter !== 'all'
              ? 'Tidak ada pesanan yang cocok dengan kriteria pencarian atau filter yang Anda pilih.'
              : 'Belum ada pesanan yang berstatus selesai. Pesanan yang diselesaikan di Tab 2 (Dimasak) atau ditarik dari Firestore akan otomatis masuk ke arsip Order History ini.'}
          </p>
          {(searchQuery || dateFilter !== 'all' || channelFilter !== 'all' || paymentFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDateFilter('all');
                setChannelFilter('all');
                setPaymentFilter('all');
              }}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
            >
              Reset Semua Filter
            </button>
          )}
        </div>
      )}

      {/* Modal Review Detail Pesanan Selesai */}
      {reviewedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-100 bg-gray-50/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-gray-900 text-base sm:text-lg tracking-tight">
                      Review Pesanan: {reviewedOrder.id}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(reviewedOrder.id);
                        setCopiedId(reviewedOrder.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="text-gray-400 hover:text-gray-700 p-1 rounded-md hover:bg-gray-200/60 transition-colors"
                      title="Salin ID Pesanan"
                    >
                      {copiedId === reviewedOrder.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                    <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.2 rounded-md">
                      Selesai (Completed)
                    </span>
                    <span>•</span>
                    <span>{new Date(reviewedOrder.createdAt).toLocaleString('id-ID')}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReviewedOrder(null)}
                className="w-8 h-8 rounded-full bg-white hover:bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-colors cursor-pointer shadow-2xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {/* Order Meta Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Tipe Layanan</span>
                  <span className="text-xs font-black text-gray-900 mt-0.5 block">{reviewedOrder.type}</span>
                </div>
                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Meja</span>
                  <span className="text-xs font-black text-gray-900 mt-0.5 block">
                    {reviewedOrder.tableNumber ? `Meja #${reviewedOrder.tableNumber}` : 'Tanpa Meja (Takeaway)'}
                  </span>
                </div>
                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Metode Pembayaran</span>
                  <span className="text-xs font-black text-amber-600 mt-0.5 block">{reviewedOrder.paymentMethod}</span>
                </div>
                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Kasir / Staff</span>
                  <span className="text-xs font-black text-gray-900 mt-0.5 block">{reviewedOrder.staffName || 'Kasir'}</span>
                </div>
              </div>

              {/* Order Tags Display */}
              {reviewedOrder.tags && reviewedOrder.tags.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-600" />
                    <span>Tag Pesanan:</span>
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {reviewedOrder.tags.map(t => (
                      <OrderTagBadge key={t} tag={t} size="sm" />
                    ))}
                  </div>
                </div>
              )}

              {/* Customer Info (if available) */}
              {(reviewedOrder.customerName || reviewedOrder.customerWA) && (
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-900">
                        {reviewedOrder.customerName || 'Pelanggan'}
                        {reviewedOrder.isMember && (
                          <span className="ml-1.5 text-[9px] bg-amber-300 text-amber-900 px-1.5 py-0.2 rounded font-black">
                            MEMBER
                          </span>
                        )}
                      </div>
                      {reviewedOrder.customerWA && (
                        <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{reviewedOrder.customerWA}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {reviewedOrder.customerWA && (
                    <a
                      href={`https://wa.me/${reviewedOrder.customerWA.replace(/\D/g, '').startsWith('0') ? '62' + reviewedOrder.customerWA.replace(/\D/g, '').slice(1) : reviewedOrder.customerWA.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Halo ${reviewedOrder.customerName || 'Kak'}! Berikut struk pesanan #${reviewedOrder.id} di ${settings?.storeName || 'Mainstay Coffee & Tea'}. Total: Rp ${(reviewedOrder.grandTotal || 0).toLocaleString('id-ID')}. Terima kasih!`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs self-start sm:self-auto"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim Struk WA</span>
                    </a>
                  )}
                </div>
              )}

              {/* Items List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider pb-1 border-b border-gray-100">
                  <span>Rincian Item Menu Terjual ({reviewedOrder.items.reduce((s, i) => s + (i.quantity || 1), 0)} Total)</span>
                  <span>Subtotal</span>
                </div>

                <div className="divide-y divide-gray-100">
                  {reviewedOrder.items.map((item, idx) => (
                    <div key={idx} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-md bg-amber-500 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                            {item.quantity}x
                          </span>
                          <span className="font-bold text-gray-900 text-xs sm:text-sm">{item.name}</span>
                          <span className="text-gray-400 text-xs">@ Rp {(item.price || 0).toLocaleString('id-ID')}</span>
                        </div>

                        {/* Modifiers */}
                        {(item.size || item.iceLevel || item.sugarLevel || item.selectedToppings?.length || item.notes) && (
                          <div className="flex flex-wrap gap-1 pl-7">
                            {item.size && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                                {item.size.name}
                              </span>
                            )}
                            {item.iceLevel && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-cyan-50 text-cyan-700 border border-cyan-100">
                                ❄️ {item.iceLevel.name}
                              </span>
                            )}
                            {item.sugarLevel && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-100">
                                🍬 {item.sugarLevel.name}
                              </span>
                            )}
                            {item.selectedToppings?.map((top, tIdx) => (
                              <span key={tIdx} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100">
                                +{top.name}
                              </span>
                            ))}
                            {item.notes && (
                              <div className="w-full text-[10px] font-bold text-amber-900 italic bg-amber-100/60 p-1 rounded-md border border-amber-200">
                                Catatan: "{item.notes}"
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <span className="font-bold text-gray-900 text-xs sm:text-sm shrink-0">
                        Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2 text-xs">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal Item</span>
                  <span className="font-semibold text-gray-900">
                    Rp {(reviewedOrder.subtotal || reviewedOrder.grandTotal || 0).toLocaleString('id-ID')}
                  </span>
                </div>

                {reviewedOrder.discount != null && reviewedOrder.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Diskon / Potongan Promo</span>
                    <span className="font-semibold">-Rp {reviewedOrder.discount.toLocaleString('id-ID')}</span>
                  </div>
                )}

                {reviewedOrder.tax != null && reviewedOrder.tax > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Pajak (PB1)</span>
                    <span className="font-semibold text-gray-900">Rp {reviewedOrder.tax.toLocaleString('id-ID')}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-gray-200 flex justify-between items-baseline text-sm font-black text-gray-900">
                  <span>Grand Total</span>
                  <span className="text-base font-black text-amber-600">
                    Rp {(reviewedOrder.grandTotal || 0).toLocaleString('id-ID')}
                  </span>
                </div>

                {/* Cash/Split Details */}
                {reviewedOrder.cashTendered != null && Number(reviewedOrder.cashTendered) > 0 && (
                  <div className="pt-2 border-t border-dashed border-gray-200 text-[11px] space-y-1 text-gray-500">
                    <div className="flex justify-between">
                      <span>Uang Diterima (Tunai)</span>
                      <span className="font-bold text-gray-800">
                        Rp {Number(reviewedOrder.cashTendered).toLocaleString('id-ID')}
                      </span>
                    </div>
                    {reviewedOrder.change != null && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Kembalian</span>
                        <span>Rp {Number(reviewedOrder.change).toLocaleString('id-ID')}</span>
                      </div>
                    )}
                  </div>
                )}

                {reviewedOrder.splitCashAmount != null && reviewedOrder.splitQrisAmount != null && (
                  <div className="pt-2 border-t border-dashed border-gray-200 text-[11px] space-y-1 text-gray-500">
                    <div className="flex justify-between">
                      <span>Split Tunai</span>
                      <span className="font-bold text-gray-800">
                        Rp {Number(reviewedOrder.splitCashAmount).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Split QRIS</span>
                      <span className="font-bold text-gray-800">
                        Rp {Number(reviewedOrder.splitQrisAmount).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 bg-gray-50/90 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setReviewedOrder(null)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs border border-gray-200 transition-colors cursor-pointer shadow-2xs"
              >
                Tutup
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onPrint(reviewedOrder, 'kitchen');
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs border border-gray-200 transition-colors cursor-pointer shadow-2xs"
                >
                  <FileText className="w-3.5 h-3.5 text-gray-500" />
                  <span>Cetak Tiket Dapur</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onPrint(reviewedOrder, 'customer');
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Struk Kasir</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog to Clear Completed Orders (Prevents accidental data loss) */}
      <ClearCompletedOrdersModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        completedOrders={completedOrders}
      />
    </div>
  );
}
