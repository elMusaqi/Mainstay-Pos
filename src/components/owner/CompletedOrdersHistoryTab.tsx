import React, { useState, useMemo, useEffect } from 'react';
import { Order } from '../../types';
import { 
  getFirestoreOrders, 
  subscribeToFirestoreOrders, 
  syncOrdersToFirestore 
} from '../../lib/db';
import { useStore } from '../../store';
import OrderTagBadge from '../kasir/OrderTagBadge';
import {
  Search,
  Calendar,
  ArrowUpDown,
  ShoppingBag,
  DollarSign,
  CheckCircle2,
  Receipt,
  X,
  User,
  CreditCard,
  Layers,
  ChevronDown,
  ChevronUp,
  CupSoda,
  BarChart3,
  QrCode,
  Hash,
  Filter,
  RotateCcw,
  Copy,
  Check,
  Database,
  RefreshCw,
  Eye,
  Printer,
  FileText,
  Send,
  Phone,
  FileSpreadsheet
} from 'lucide-react';
import DailyRevenueSummary from './DailyRevenueSummary';
import OrderHistoryRevenueLineChart from './OrderHistoryRevenueLineChart';
import { downloadOrderHistoryCsv } from '../../utils/exportOrderHistoryCsv';

interface CompletedOrdersHistoryTabProps {
  orders?: Order[];
}

type DateFilter = 'all' | 'today' | '7days' | '30days' | 'custom';
type SortOption = 'newest' | 'oldest' | 'revenue-high' | 'revenue-low';
type SearchFilterMode = 'all' | 'table' | 'orderId';

export default function CompletedOrdersHistoryTab({ orders: propOrders = [] }: CompletedOrdersHistoryTabProps) {
  const { showToast, settings } = useStore();

  // Firestore orders state & synchronization
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [isLoadingFirestore, setIsLoadingFirestore] = useState(true);
  const [isPulling, setIsPulling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [lastPulledAt, setLastPulledAt] = useState<Date | null>(null);

  // Review Order Detail Modal
  const [reviewedOrder, setReviewedOrder] = useState<Order | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilterMode, setSearchFilterMode] = useState<SearchFilterMode>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [customDate, setCustomDate] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [showTrendsChart, setShowTrendsChart] = useState(true);

  // Pull past transactions directly from Firestore
  const handlePullFromFirestore = async (showNotification = false) => {
    try {
      setIsPulling(true);
      setFirestoreError(null);
      const data = await getFirestoreOrders();
      setFirestoreOrders(data);
      setLastPulledAt(new Date());
      if (showNotification) {
        showToast(`Berhasil menarik ${data.length} transaksi dari Firestore`);
      }
    } catch (err: any) {
      console.warn('Gagal memuat dari Firestore:', err);
      setFirestoreError(err?.message || 'Gagal tersambung ke Firestore');
    } finally {
      setIsLoadingFirestore(false);
      setIsPulling(false);
    }
  };

  // Initial load and subscription to Firestore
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
        setFirestoreError('Koneksi Firestore dialihkan ke cache');
        setIsLoadingFirestore(false);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Merge Firestore orders with prop orders (prioritize Firestore, ensure uniqueness by ID)
  const mergedAllOrders = useMemo(() => {
    const map = new Map<string, Order>();

    // Add prop orders first as baseline
    if (Array.isArray(propOrders)) {
      propOrders.forEach((o) => {
        if (o && o.id) map.set(o.id, o);
      });
    }

    // Overlay Firestore orders
    if (Array.isArray(firestoreOrders)) {
      firestoreOrders.forEach((o) => {
        if (o && o.id) map.set(o.id, o);
      });
    }

    return Array.from(map.values());
  }, [propOrders, firestoreOrders]);

  // 1. Filter ONLY completed orders
  const completedOrders = useMemo(() => {
    return mergedAllOrders.filter(order => order.status === 'Completed');
  }, [mergedAllOrders]);

  // Unsynced count
  const unSyncedCount = useMemo(() => {
    const firestoreIds = new Set(firestoreOrders.map(o => o.id));
    return completedOrders.filter(o => !firestoreIds.has(o.id)).length;
  }, [completedOrders, firestoreOrders]);

  // Sync to Firestore
  const handleSyncToFirestore = async () => {
    try {
      setIsSyncing(true);
      const count = await syncOrdersToFirestore(completedOrders);
      showToast(`Berhasil menyinkronkan ${count} pesanan ke Firestore`);
      handlePullFromFirestore(false);
    } catch (err: any) {
      console.error('Sync error:', err);
      showToast('Gagal melakukan sinkronisasi ke Firestore');
    } finally {
      setIsSyncing(false);
    }
  };

  // Extract all distinct table numbers available in completed orders for quick filter pills
  const availableTableNumbers = useMemo(() => {
    const set = new Set<string>();
    completedOrders.forEach(o => {
      if (o.tableNumber && o.tableNumber.trim()) {
        set.add(o.tableNumber.trim());
      }
    });
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a, 10);
      const numB = parseInt(b, 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [completedOrders]);

  // 2. Apply Date Filter
  const dateFilteredOrders = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = todayStart - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = todayStart - 30 * 24 * 60 * 60 * 1000;

    return completedOrders.filter(order => {
      const orderTime = order.createdAt;

      if (dateFilter === 'today') {
        return orderTime >= todayStart;
      }
      if (dateFilter === '7days') {
        return orderTime >= sevenDaysAgo;
      }
      if (dateFilter === '30days') {
        return orderTime >= thirtyDaysAgo;
      }
      if (dateFilter === 'custom' && customDate) {
        const orderDateStr = new Date(orderTime).toISOString().slice(0, 10);
        return orderDateStr === customDate;
      }
      return true;
    });
  }, [completedOrders, dateFilter, customDate]);

  // 3. Apply Search Query (Table Number, Order ID, Customer Name, or Items Sold name)
  const searchedOrders = useMemo(() => {
    if (!searchQuery.trim()) return dateFilteredOrders;
    const query = searchQuery.toLowerCase().trim();
    // Digits or alphanumeric without common prefixes like "meja", "table", "#"
    const queryStripped = query.replace(/(meja|table|#|\s)/gi, '');

    return dateFilteredOrders.filter(order => {
      const orderIdLower = (order.id || '').toLowerCase();
      const tableNumberLower = (order.tableNumber || '').toLowerCase().trim();
      const customerNameLower = (order.customerName || '').toLowerCase();

      // 1. Table number match
      let matchesTable = false;
      if (tableNumberLower) {
        const tableStripped = tableNumberLower.replace(/(meja|table|#|\s)/gi, '');
        matchesTable =
          tableNumberLower === query ||
          tableNumberLower.includes(query) ||
          `meja ${tableNumberLower}`.includes(query) ||
          `meja #${tableNumberLower}`.includes(query) ||
          `table ${tableNumberLower}`.includes(query) ||
          (queryStripped !== '' && (tableStripped === queryStripped || tableNumberLower === queryStripped));
      }

      // 2. Order ID match
      const matchesOrderId =
        orderIdLower.includes(query) ||
        orderIdLower.includes(query.replace(/\s+/g, ''));

      // 3. Customer name match
      const matchesCustomer = customerNameLower.includes(query);

      // 4. Items match
      const matchesItems = order.items.some(item =>
        item.name.toLowerCase().includes(query)
      );

      if (searchFilterMode === 'table') {
        return matchesTable;
      }
      if (searchFilterMode === 'orderId') {
        return matchesOrderId;
      }

      return matchesTable || matchesOrderId || matchesCustomer || matchesItems;
    });
  }, [dateFilteredOrders, searchQuery, searchFilterMode]);

  // 4. Apply Sorting
  const sortedOrders = useMemo(() => {
    return [...searchedOrders].sort((a, b) => {
      if (sortOption === 'newest') return b.createdAt - a.createdAt;
      if (sortOption === 'oldest') return a.createdAt - b.createdAt;
      if (sortOption === 'revenue-high') return (b.grandTotal || 0) - (a.grandTotal || 0);
      if (sortOption === 'revenue-low') return (a.grandTotal || 0) - (b.grandTotal || 0);
      return 0;
    });
  }, [searchedOrders, sortOption]);

  // Summary Metrics calculation for completed orders
  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let totalItemsSold = 0;

    dateFilteredOrders.forEach(order => {
      totalRevenue += order.grandTotal || 0;
      order.items.forEach(item => {
        totalItemsSold += item.quantity || 1;
      });
    });

    const averageOrderRevenue =
      dateFilteredOrders.length > 0 ? Math.round(totalRevenue / dateFilteredOrders.length) : 0;

    return {
      totalOrders: dateFilteredOrders.length,
      totalRevenue,
      totalItemsSold,
      averageOrderRevenue
    };
  }, [dateFilteredOrders]);

  const toggleExpand = (orderId: string) => {
    setExpandedOrderId(prev => (prev === orderId ? null : orderId));
  };

  // Export CSV handler for displayed completed orders
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  const handleExportCsv = () => {
    if (sortedOrders.length === 0) {
      showToast('Tidak ada data pesanan yang ditampilkan untuk diekspor.');
      return;
    }

    setIsExportingCsv(true);
    try {
      const dateLabel =
        dateFilter === 'today'
          ? 'Hari Ini'
          : dateFilter === '7days'
          ? '7 Hari Terakhir'
          : dateFilter === '30days'
          ? '30 Hari Terakhir'
          : dateFilter === 'custom' && customDate
          ? `Tanggal ${customDate}`
          : 'Semua Waktu';

      const success = downloadOrderHistoryCsv({
        orders: sortedOrders,
        filterLabel: dateLabel,
        searchQuery: searchQuery ? `Pencarian: "${searchQuery}"` : '',
        storeName: settings?.name || 'Mainstay Drink POS',
        filenamePrefix: 'Laporan_History_Pesanan_Selesai_Accounting'
      });

      if (success) {
        showToast(`Berhasil mengekspor ${sortedOrders.length} data riwayat pesanan ke CSV untuk akuntansi!`);
      } else {
        showToast('Gagal memproses ekspor file CSV.');
      }
    } catch (err) {
      console.error('Export CSV error:', err);
      showToast('Terjadi kesalahan saat mengekspor data ke CSV.');
    } finally {
      setTimeout(() => setIsExportingCsv(false), 500);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-gray-200">
        <div>
          <h1 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            <span>Order History — Pesanan Selesai</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Daftar rekapitulasi transaksi pesanan selesai yang tersinkronisasi dengan Firebase Firestore & Realtime Database.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Export Displayed Order History CSV Button for Accounting */}
          <button
            type="button"
            id="owner-history-export-csv-btn"
            onClick={handleExportCsv}
            disabled={isExportingCsv || sortedOrders.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95 disabled:cursor-not-allowed"
            title="Ekspor seluruh data riwayat pesanan yang ditampilkan saat ini ke file CSV untuk kebutuhan akuntansi & pembukuan"
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${isExportingCsv ? 'animate-bounce' : ''}`} />
            <span>{isExportingCsv ? 'Mengekspor...' : `Ekspor CSV (${sortedOrders.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTrendsChart(prev => !prev)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
              showTrendsChart
                ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-200 shadow-2xs'
            }`}
            title="Tampilkan / Sembunyikan visualisasi grafik pendapatan harian"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{showTrendsChart ? 'Sembunyikan Grafik Tren' : 'Grafik Tren Pendapatan'}</span>
          </button>
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 bg-white border border-gray-200 px-3 py-1.5 rounded-xl shadow-2xs">
            <span>Total Database:</span>
            <span className="font-bold text-gray-900">{completedOrders.length} Pesanan Selesai</span>
          </div>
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
              {unSyncedCount > 0 && (
                <span className="ml-2 text-amber-700 font-semibold">• {unSyncedCount} pesanan belum tersinkron ke Cloud</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:shrink-0">
          {unSyncedCount > 0 && (
            <button
              type="button"
              onClick={handleSyncToFirestore}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
              title="Unggah pesanan lokal yang belum ada di Firestore"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : `Sync ${unSyncedCount} ke Firestore`}</span>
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Revenue */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-gray-500 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Total Pendapatan</span>
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight">
            Rp {metrics.totalRevenue.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Dari {metrics.totalOrders} pesanan selesai
          </div>
        </div>

        {/* Total Items Sold */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-gray-500 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Total Item Terjual</span>
            <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight">
            {metrics.totalItemsSold.toLocaleString('id-ID')}{' '}
            <span className="text-xs font-semibold text-gray-500">item</span>
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Volume minuman & makanan
          </div>
        </div>

        {/* Completed Orders Count */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-gray-500 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Pesanan Selesai</span>
            <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight">
            {metrics.totalOrders.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Status pesanan rampung
          </div>
        </div>

        {/* Average Order Value */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-gray-500 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Rata-rata Order</span>
            <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight">
            Rp {metrics.averageOrderRevenue.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Nilai transaksi rata-rata
          </div>
        </div>
      </div>

      {/* Daily Revenue Trends Line Chart (Recharts) */}
      {showTrendsChart && (
        <div className="transition-all animate-in fade-in duration-300">
          <OrderHistoryRevenueLineChart
            orders={sortedOrders}
            isFiltered={Boolean(searchQuery || dateFilter !== 'all')}
            onFilterReset={() => {
              setSearchQuery('');
              setDateFilter('all');
            }}
          />
        </div>
      )}

      {/* Filter and Search Controls */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 shadow-2xs space-y-3">
        {/* Search Bar & Scope Selector */}
        <div className="space-y-2">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="owner-history-search-input"
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={
                  searchFilterMode === 'table'
                    ? 'Ketik nomor meja (contoh: 4, Meja 4, TBL-04)...'
                    : searchFilterMode === 'orderId'
                    ? 'Ketik ID pesanan (contoh: KSR-1109001, CSH-...)...'
                    : 'Cari nomor meja (cth: Meja 4), ID pesanan, atau pelanggan...'
                }
                className="w-full pl-9 pr-9 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-amber-500 focus:bg-white transition-all shadow-2xs placeholder:text-gray-400 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-md hover:bg-gray-200/60 transition-colors"
                  title="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Scope Mode Pills */}
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200 shrink-0 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSearchFilterMode('all')}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  searchFilterMode === 'all'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
                title="Cari di semua field (Nomor Meja, Order ID, Pelanggan, Menu)"
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setSearchFilterMode('table')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  searchFilterMode === 'table'
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-gray-500 hover:text-purple-700'
                }`}
                title="Filter khusus nomor meja"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Nomor Meja</span>
              </button>
              <button
                type="button"
                onClick={() => setSearchFilterMode('orderId')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  searchFilterMode === 'orderId'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-gray-500 hover:text-amber-700'
                }`}
                title="Filter khusus Order ID"
              >
                <Hash className="w-3.5 h-3.5" />
                <span>Order ID</span>
              </button>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center gap-2 shrink-0">
              <ArrowUpDown className="w-4 h-4 text-gray-400 shrink-0" />
              <select
                value={sortOption}
                onChange={e => setSortOption(e.target.value as SortOption)}
                className="text-xs bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-semibold text-gray-700 focus:outline-none focus:border-amber-500 cursor-pointer shadow-2xs"
              >
                <option value="newest">Terbaru Lebih Dulu</option>
                <option value="oldest">Terlama Lebih Dulu</option>
                <option value="revenue-high">Pendapatan Tertinggi</option>
                <option value="revenue-low">Pendapatan Terendah</option>
              </select>
            </div>
          </div>

          {/* Quick Table Number Filter Chips if tables exist */}
          {availableTableNumbers.length > 0 && (
            <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar text-xs">
              <span className="text-gray-400 font-bold shrink-0 flex items-center gap-1 text-[11px] uppercase tracking-wider">
                <QrCode className="w-3 h-3 text-purple-500" /> Meja Cepat:
              </span>
              {availableTableNumbers.map(tblNum => {
                const isSelected =
                  searchQuery.trim().toLowerCase() === tblNum.toLowerCase() ||
                  searchQuery.trim().toLowerCase() === `meja ${tblNum}`.toLowerCase();

                return (
                  <button
                    key={tblNum}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setSearchQuery('');
                      } else {
                        setSearchQuery(tblNum);
                        setSearchFilterMode('table');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] shrink-0 transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-purple-600 text-white border-purple-700 shadow-2xs'
                        : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                    }`}
                  >
                    Meja #{tblNum}
                  </button>
                );
              })}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors shrink-0 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Date Filter Badges */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-100 text-xs">
          <span className="text-gray-400 font-semibold mr-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> Periode:
          </span>
          <button
            type="button"
            onClick={() => setDateFilter('all')}
            className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
              dateFilter === 'all'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('today')}
            className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
              dateFilter === 'today'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('7days')}
            className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
              dateFilter === '7days'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            7 Hari Terakhir
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('30days')}
            className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
              dateFilter === '30days'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            30 Hari Terakhir
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('custom')}
            className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
              dateFilter === 'custom'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Pilih Tanggal
          </button>

          {dateFilter === 'custom' && (
            <input
              type="date"
              value={customDate}
              onChange={e => setCustomDate(e.target.value)}
              className="ml-1 text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white focus:outline-none focus:border-amber-500"
            />
          )}
        </div>
      </div>

      {/* Orders List View */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">
            Menampilkan {sortedOrders.length} dari {completedOrders.length} Pesanan Selesai
          </span>
          {searchQuery && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-amber-800 bg-amber-100/80 border border-amber-200 px-2.5 py-0.5 rounded-lg font-bold flex items-center gap-1">
                <Search className="w-3 h-3 text-amber-600" />
                <span>
                  {searchFilterMode === 'table' ? 'Meja: ' : searchFilterMode === 'orderId' ? 'ID: ' : ''}
                  "{searchQuery}"
                </span>
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[11px] font-bold text-gray-500 hover:text-gray-800 underline cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          )}
        </div>

        {sortedOrders.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <ShoppingBag className="w-12 h-12 mx-auto text-gray-300 mb-2" />
            <p className="text-sm font-bold text-gray-700">
              {searchQuery
                ? `Tidak ada pesanan selesai dengan ${
                    searchFilterMode === 'table'
                      ? 'nomor meja'
                      : searchFilterMode === 'orderId'
                      ? 'ID pesanan'
                      : 'nomor meja atau ID'
                  } "${searchQuery}"`
                : 'Tidak ada pesanan selesai yang cocok.'}
            </p>
            <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
              Coba sesuaikan kata kunci pencarian atau ubah rentang tanggal periode filter Anda.
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchFilterMode('all');
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Hapus Pencarian & Tampilkan Semua</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {sortedOrders.map(order => {
              const totalItemsInOrder = order.items.reduce(
                (sum, item) => sum + (item.quantity || 1),
                0
              );
              const orderDate = new Date(order.createdAt);
              const formattedDate = orderDate.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric'
              });
              const formattedTime = orderDate.toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit'
              });
              const isExpanded = expandedOrderId === order.id;

              // Check if order matches active search for visual highlighting
              const matchesTableSearch =
                searchQuery &&
                order.tableNumber &&
                (order.tableNumber.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
                  `meja ${order.tableNumber}`.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
                  searchQuery.trim() === order.tableNumber.trim());

              const matchesIdSearch =
                searchQuery &&
                order.id.toLowerCase().includes(searchQuery.toLowerCase().trim());

              return (
                <div
                  key={order.id}
                  id={`history-order-${order.id}`}
                  className={`p-4 hover:bg-gray-50/70 transition-colors ${
                    matchesTableSearch || matchesIdSearch ? 'bg-amber-50/30' : ''
                  }`}
                >
                  {/* Top Row: Date, ID, Customer, Payment, Total Revenue */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Left: Metadata & Date */}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Order ID with Copy Capability */}
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(order.id);
                              setCopiedOrderId(order.id);
                              setTimeout(() => setCopiedOrderId(null), 1500);
                            }}
                            className={`font-mono font-bold text-xs px-2 py-0.5 rounded-md border transition-all flex items-center gap-1 cursor-pointer ${
                              matchesIdSearch
                                ? 'bg-amber-100 text-amber-900 border-amber-300 ring-2 ring-amber-400/50'
                                : 'bg-gray-100 text-gray-900 border-gray-200 hover:bg-gray-200'
                            }`}
                            title="Klik untuk salin ID Pesanan"
                          >
                            <span>{order.id}</span>
                            {copiedOrderId === order.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-2.5 h-2.5 text-gray-400" />
                            )}
                          </button>
                        </div>

                        {/* Table Number Badge (Prominent) */}
                        {order.tableNumber && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 shadow-2xs transition-all ${
                              matchesTableSearch
                                ? 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-400/50 font-black'
                                : 'bg-purple-100 text-purple-800 border-purple-200'
                            }`}
                          >
                            <QrCode className="w-3 h-3 text-purple-600" />
                            <span>Meja #{order.tableNumber}</span>
                          </span>
                        )}

                        {/* Order Type */}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            order.type === 'GrabFood'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : order.type === 'GoFood'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : order.type === 'ShopeeFood'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : order.type === 'Pre-Order'
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {order.type}
                        </span>

                        {/* Payment Method */}
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200 flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-gray-500" />
                          <span>{order.paymentMethod}</span>
                        </span>

                        {/* Status Completed Badge */}
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Selesai</span>
                        </span>
                      </div>

                      {/* Date and Customer Info */}
                      <div className="flex flex-wrap items-center gap-x-3 text-xs text-gray-500">
                        <span className="font-medium text-gray-700 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>
                            {formattedDate}, {formattedTime} WIB
                          </span>
                        </span>

                        {order.customerName && (
                          <span className="flex items-center gap-1 text-gray-600">
                            <User className="w-3.5 h-3.5 text-gray-400" />
                            <span>{order.customerName}</span>
                          </span>
                        )}

                        {order.tableNumber && (
                          <span className="text-purple-700 font-semibold flex items-center gap-1">
                            <QrCode className="w-3 h-3 text-purple-600" />
                            <span>Meja #{order.tableNumber}</span>
                          </span>
                        )}

                        {/* Order Tags */}
                        {order.tags && order.tags.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {order.tags.map((tag, idx) => (
                              <OrderTagBadge key={idx} tag={tag} size="xs" />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: Total Revenue and Total Items Sold count */}
                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                      <div className="text-left sm:text-right">
                        <div className="text-xs text-gray-400 font-medium">Total Revenue</div>
                        <div className="text-base sm:text-lg font-black text-gray-900">
                          Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewedOrder(order)}
                          className="flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer shadow-2xs"
                          title="Review Detail Pesanan Lengkap"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-600" />
                          <span>Review</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleExpand(order.id)}
                          className="flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{totalItemsInOrder} Item</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 ml-0.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Items Sold Simple List (Always scannable summary + expandable detail) */}
                  <div className="mt-3 pt-2.5 border-t border-gray-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <CupSoda className="w-3.5 h-3.5 text-amber-600" />
                        <span>Item Terjual ({order.items.length} ragam menu, {totalItemsInOrder} total qty)</span>
                      </span>
                    </div>

                    {/* Item list */}
                    <div className="space-y-1.5">
                      {order.items.map((item, idx) => {
                        const itemTotal = (item.price || 0) * (item.quantity || 1);
                        return (
                          <div
                            key={idx}
                            className="flex items-start justify-between text-xs py-1 px-2.5 rounded-lg bg-gray-50 border border-gray-100/80"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-amber-800 bg-amber-100/70 px-1.5 py-0.2 rounded text-[11px]">
                                  {item.quantity}x
                                </span>
                                <span className="font-semibold text-gray-900">{item.name}</span>
                              </div>

                              {/* Customization Details (shown or when expanded) */}
                              {(item.size || item.iceLevel || item.sugarLevel || item.selectedToppings?.length || item.notes) && (
                                <div className="text-[10px] text-gray-500 pl-6 flex flex-wrap gap-x-2">
                                  {item.size && <span>Size: {item.size.name}</span>}
                                  {item.iceLevel && <span>Ice: {item.iceLevel.name}</span>}
                                  {item.sugarLevel && <span>Gula: {item.sugarLevel.name}</span>}
                                  {item.selectedToppings && item.selectedToppings.length > 0 && (
                                    <span>
                                      Topping: {item.selectedToppings.map(t => t.name).join(', ')}
                                    </span>
                                  )}
                                  {item.notes && (
                                    <span className="italic text-amber-800">"{item.notes}"</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Item Price and Line Total */}
                            <div className="text-right shrink-0 text-gray-700 font-medium pl-2">
                              <div>Rp {itemTotal.toLocaleString('id-ID')}</div>
                              {item.quantity > 1 && (
                                <div className="text-[10px] text-gray-400">
                                  @ Rp {(item.price || 0).toLocaleString('id-ID')}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Financial summary breakdown (discount/tax) if any */}
                    {(order.discount > 0 || order.tax > 0) && (
                      <div className="mt-2 text-[11px] text-gray-500 flex justify-end gap-4 px-2">
                        {order.subtotal && (
                          <span>Subtotal: Rp {order.subtotal.toLocaleString('id-ID')}</span>
                        )}
                        {order.discount > 0 && (
                          <span className="text-rose-600">
                            Diskon: -Rp {order.discount.toLocaleString('id-ID')}
                          </span>
                        )}
                        {order.tax > 0 && (
                          <span>Pajak: +Rp {order.tax.toLocaleString('id-ID')}</span>
                        )}
                        <span className="font-bold text-gray-800">
                          Total: Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Review Order Detail Modal for Owner */}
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
                        setCopiedOrderId(reviewedOrder.id);
                        setTimeout(() => setCopiedOrderId(null), 1500);
                      }}
                      className="text-gray-400 hover:text-gray-700 p-1 rounded-md hover:bg-gray-200/60 transition-colors"
                      title="Salin ID Pesanan"
                    >
                      {copiedOrderId === reviewedOrder.id ? (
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
                        `Halo ${reviewedOrder.customerName || 'Kak'}! Berikut rincian pesanan #${reviewedOrder.id} di ${settings?.storeName || 'Mainstay Coffee & Tea'}. Total: Rp ${(reviewedOrder.grandTotal || 0).toLocaleString('id-ID')}. Terima kasih!`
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

              {/* Order Tags in Review Modal */}
              {reviewedOrder.tags && reviewedOrder.tags.length > 0 && (
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-500">Tag Pesanan:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {reviewedOrder.tags.map((tag, idx) => (
                      <OrderTagBadge key={idx} tag={tag} size="sm" />
                    ))}
                  </div>
                </div>
              )}

              {/* Items List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider pb-1 border-b border-gray-100">
                  <span>Rincian Item Menu ({reviewedOrder.items.reduce((s, i) => s + (i.quantity || 1), 0)} Total)</span>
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
                    window.print();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Rincian</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
