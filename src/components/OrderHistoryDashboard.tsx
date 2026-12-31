import React, { useState, useEffect, useMemo } from 'react';
import { Order } from '../types';
import { getFirestoreOrders, subscribeToFirestoreOrders, syncOrdersToFirestore } from '../lib/db';
import { useStore } from '../store';
import { useDataStore } from '../dataStore';
import OrderTagBadge from './kasir/OrderTagBadge';
import {
  Clock,
  Calendar,
  CalendarDays,
  CalendarRange,
  DollarSign,
  Receipt,
  Search,
  RefreshCw,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Database,
  Printer,
  Copy,
  Check,
  X,
  User,
  ShoppingBag,
  CupSoda,
  Send,
  Phone,
  ArrowUpDown,
  Filter,
  MapPin,
  FileText,
  RotateCcw,
  Users,
  Wallet,
  CreditCard,
  Tag,
  ShieldCheck,
  FileSpreadsheet,
  Download,
  ExternalLink,
  CloudUpload,
  TrendingUp
} from 'lucide-react';
import { downloadOrderHistoryCsv } from '../utils/exportOrderHistoryCsv';
import OrderHistoryRevenueLineChart from './owner/OrderHistoryRevenueLineChart';

export interface OrderHistoryDashboardProps {
  orders?: Order[];
  maxHeight?: string;
  className?: string;
  title?: string;
  showSummaryMetrics?: boolean;
  showRevenueTrendsDefault?: boolean;
  onNavigateToFullHistory?: () => void;
}

type DateFilter = 'all' | 'today' | 'yesterday' | '7days' | '30days' | 'specific' | 'range';
type SearchMode = 'all' | 'customer';
type SortFilter = 'newest' | 'oldest' | 'highest-cost' | 'lowest-cost';

// Helper to format Date to YYYY-MM-DD in local timezone
const formatDateToInputStr = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Helper for formatted Indonesian Date
const formatIndonesianDateLabel = (dateStr: string): string => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

export default function OrderHistoryDashboard({
  orders: propOrders,
  maxHeight = '480px',
  className = '',
  title = 'Order History',
  showSummaryMetrics = true,
  showRevenueTrendsDefault = true,
  onNavigateToFullHistory,
}: OrderHistoryDashboardProps) {
  const { showToast, settings } = useStore();
  const rtdbOrders = useDataStore((s) => s.orders);

  // Revenue Trends Line Chart state
  const [showRevenueChart, setShowRevenueChart] = useState<boolean>(showRevenueTrendsDefault);

  // Firestore state
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchMode, setSearchMode] = useState<SearchMode>('all');
  const [selectedCustomerFilter, setSelectedCustomerFilter] = useState<string | null>(null);

  // Date Filtering state
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const todayStr = useMemo(() => formatDateToInputStr(new Date()), []);
  const defaultPastWeekStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return formatDateToInputStr(d);
  }, []);

  const [specificDate, setSpecificDate] = useState<string>(todayStr);
  const [startDate, setStartDate] = useState<string>(defaultPastWeekStr);
  const [endDate, setEndDate] = useState<string>(todayStr);

  // Sort state
  const [sortFilter, setSortFilter] = useState<SortFilter>('newest');

  // Interactive UI state
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [selectedOrderForModal, setSelectedOrderForModal] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Fetch completed orders from Firestore
  const fetchCompletedOrders = async (showNotification = false) => {
    try {
      setIsRefreshing(true);
      setFirestoreError(null);
      const data = await getFirestoreOrders();
      // Filter strictly for completed orders
      const completedList = data.filter((o) => o.status === 'Completed');
      setFirestoreOrders(completedList);
      setLastSyncedAt(new Date());
      if (showNotification) {
        showToast(`Berhasil memuat ${completedList.length} pesanan selesai dari Firestore`);
      }
    } catch (err: any) {
      console.warn('Gagal memuat pesanan selesai dari Firestore:', err);
      setFirestoreError(err?.message || 'Gagal tersambung ke database Firestore');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  // Initialize and subscribe to Firestore updates
  useEffect(() => {
    fetchCompletedOrders();

    const unsubscribe = subscribeToFirestoreOrders(
      (allOrders) => {
        const completedOnly = allOrders.filter((o) => o.status === 'Completed');
        setFirestoreOrders(completedOnly);
        setIsLoading(false);
        setFirestoreError(null);
        if (!lastSyncedAt) setLastSyncedAt(new Date());
      },
      (err) => {
        console.warn('Firestore subscription error:', err);
        setFirestoreError('Koneksi Firestore dialihkan ke offline cache');
        setIsLoading(false);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Merge historical completed orders from Firebase RTDB (dataStore) and Cloud Firestore
  const orders = useMemo(() => {
    const map = new Map<string, Order>();

    // 1. Add baseline orders from Firebase RTDB (dataStore)
    const baseOrders = propOrders !== undefined ? propOrders : rtdbOrders;
    if (Array.isArray(baseOrders)) {
      baseOrders.forEach((o) => {
        if (o && o.id && o.status === 'Completed') {
          map.set(o.id, o);
        }
      });
    }

    // 2. Overlay orders directly pulled from Firestore
    if (Array.isArray(firestoreOrders)) {
      firestoreOrders.forEach((o) => {
        if (o && o.id && o.status === 'Completed') {
          map.set(o.id, o);
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [propOrders, rtdbOrders, firestoreOrders]);

  // Check how many orders in RTDB aren't in Firestore yet
  const unSyncedToCloudCount = useMemo(() => {
    const firestoreIds = new Set(firestoreOrders.map((o) => o.id));
    return orders.filter((o) => !firestoreIds.has(o.id)).length;
  }, [orders, firestoreOrders]);

  const handleSyncToFirestore = async () => {
    try {
      setIsSyncing(true);
      const count = await syncOrdersToFirestore(orders);
      showToast(`Berhasil menyinkronkan ${count} pesanan ke Cloud Firestore!`);
      await fetchCompletedOrders(false);
    } catch (e: any) {
      console.error(e);
      showToast('Gagal melakukan sinkronisasi ke Firestore.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Extract unique customer names with order counts from completed orders
  const topCustomerNames = useMemo(() => {
    const counts = new Map<string, number>();
    orders.forEach((o) => {
      const name = (o.customerName || '').trim();
      if (name && name.toLowerCase() !== 'walk-in' && name.toLowerCase() !== 'pelanggan') {
        counts.set(name, (counts.get(name) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [orders]);

  // Stepper for Specific Day filter (-1 day or +1 day)
  const handleStepDay = (delta: number) => {
    const [y, m, d] = (specificDate || todayStr).split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + delta);
    setSpecificDate(formatDateToInputStr(dateObj));
  };

  // Quick range helper: Month to date
  const handleSetThisMonth = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    setStartDate(formatDateToInputStr(firstDay));
    setEndDate(formatDateToInputStr(now));
    setDateFilter('range');
  };

  // Quick range helper: Past 7 days
  const handleSetPast7Days = () => {
    const now = new Date();
    const sevenAgo = new Date();
    sevenAgo.setDate(sevenAgo.getDate() - 7);
    setStartDate(formatDateToInputStr(sevenAgo));
    setEndDate(formatDateToInputStr(now));
    setDateFilter('range');
  };

  // 1. Filter orders by Date
  const dateFilteredOrders = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

    return orders.filter((order) => {
      const orderTime = order.createdAt || 0;

      if (dateFilter === 'today') {
        return orderTime >= todayStart && orderTime <= todayEnd;
      }

      if (dateFilter === 'yesterday') {
        const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
        const yesterdayEnd = todayStart - 1;
        return orderTime >= yesterdayStart && orderTime <= yesterdayEnd;
      }

      if (dateFilter === '7days') {
        const sevenDaysAgo = todayStart - 6 * 24 * 60 * 60 * 1000;
        return orderTime >= sevenDaysAgo && orderTime <= todayEnd;
      }

      if (dateFilter === '30days') {
        const thirtyDaysAgo = todayStart - 29 * 24 * 60 * 60 * 1000;
        return orderTime >= thirtyDaysAgo && orderTime <= todayEnd;
      }

      if (dateFilter === 'specific') {
        if (!specificDate) return true;
        const [y, m, d] = specificDate.split('-').map(Number);
        const dayStart = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
        const dayEnd = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
        return orderTime >= dayStart && orderTime <= dayEnd;
      }

      if (dateFilter === 'range') {
        if (!startDate && !endDate) return true;
        let rangeStartTime = 0;
        let rangeEndTime = Infinity;

        if (startDate) {
          const [sy, sm, sd] = startDate.split('-').map(Number);
          rangeStartTime = new Date(sy, sm - 1, sd, 0, 0, 0, 0).getTime();
        }
        if (endDate) {
          const [ey, em, ed] = endDate.split('-').map(Number);
          rangeEndTime = new Date(ey, em - 1, ed, 23, 59, 59, 999).getTime();
        }
        return orderTime >= rangeStartTime && orderTime <= rangeEndTime;
      }

      return true; // 'all'
    });
  }, [orders, dateFilter, specificDate, startDate, endDate]);

  // 2. Filter orders by Search Query (Customer Name or General Search)
  const searchedOrders = useMemo(() => {
    // If a customer chip was clicked, filter strictly by that customer name
    if (selectedCustomerFilter) {
      const targetCustomer = selectedCustomerFilter.toLowerCase().trim();
      return dateFilteredOrders.filter((order) =>
        (order.customerName || '').toLowerCase().trim() === targetCustomer
      );
    }

    if (!searchQuery.trim()) return dateFilteredOrders;
    const query = searchQuery.toLowerCase().trim();

    return dateFilteredOrders.filter((order) => {
      const customerName = (order.customerName || '').toLowerCase();
      const customerMatch = customerName.includes(query);

      // If user specifically toggled 'customer' search mode
      if (searchMode === 'customer') {
        return customerMatch;
      }

      // Default 'all' mode: search customer name, order ID, table number, payment method, channel, and item names
      const idMatch = (order.id || '').toLowerCase().includes(query);
      const tableMatch = (order.tableNumber || '').toLowerCase().includes(query);
      const methodMatch = (order.paymentMethod || '').toLowerCase().includes(query);
      const typeMatch = (order.type || '').toLowerCase().includes(query);
      const itemsMatch = order.items.some((i) => (i.name || '').toLowerCase().includes(query));

      return customerMatch || idMatch || tableMatch || methodMatch || typeMatch || itemsMatch;
    });
  }, [dateFilteredOrders, searchQuery, searchMode, selectedCustomerFilter]);

  // 3. Sort orders
  const sortedOrders = useMemo(() => {
    return [...searchedOrders].sort((a, b) => {
      if (sortFilter === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
      if (sortFilter === 'oldest') return (a.createdAt || 0) - (b.createdAt || 0);
      if (sortFilter === 'highest-cost') return (b.grandTotal || 0) - (a.grandTotal || 0);
      if (sortFilter === 'lowest-cost') return (a.grandTotal || 0) - (b.grandTotal || 0);
      return 0;
    });
  }, [searchedOrders, sortFilter]);

  // Aggregate Metrics based on active filtered dataset
  const metrics = useMemo(() => {
    const totalCount = searchedOrders.length;
    const totalCost = searchedOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    const averageCost = totalCount > 0 ? Math.round(totalCost / totalCount) : 0;
    const totalItemsSold = searchedOrders.reduce(
      (sum, o) => sum + o.items.reduce((iSum, item) => iSum + (item.quantity || 1), 0),
      0
    );

    return { totalCount, totalCost, averageCost, totalItemsSold };
  }, [searchedOrders]);

  // Copy order id handler
  const handleCopyId = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    showToast(`ID #${id} disalin`);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Toggle quick customer chip filter
  const handleToggleCustomerChip = (customerName: string) => {
    if (selectedCustomerFilter === customerName) {
      setSelectedCustomerFilter(null);
    } else {
      setSelectedCustomerFilter(customerName);
      setSearchQuery('');
    }
  };

  // Clear all search and date filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCustomerFilter(null);
    setDateFilter('all');
    setSearchMode('all');
  };

  // Helper for relative time badge
  const getRelativeTimeBadge = (timestamp: number) => {
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Baru saja';
    if (diffMin < 60) return `${diffMin}m lalu`;
    if (diffHour < 24) return `${diffHour}j lalu`;
    if (diffDay === 1) return 'Kemarin';
    return `${diffDay} hari lalu`;
  };

  // Determine active date filter description
  const activeDateLabel = useMemo(() => {
    if (dateFilter === 'today') return 'Hari Ini';
    if (dateFilter === 'yesterday') return 'Kemarin';
    if (dateFilter === '7days') return '7 Hari Terakhir';
    if (dateFilter === '30days') return '30 Hari Terakhir';
    if (dateFilter === 'specific') {
      return specificDate ? `Hari: ${formatIndonesianDateLabel(specificDate)}` : 'Pilih Hari Spesifik';
    }
    if (dateFilter === 'range') {
      return startDate && endDate
        ? `Rentang: ${formatIndonesianDateLabel(startDate)} - ${formatIndonesianDateLabel(endDate)}`
        : 'Pilih Rentang Tanggal';
    }
    return 'Semua Waktu';
  }, [dateFilter, specificDate, startDate, endDate]);

  const hasActiveFilters = Boolean(
    searchQuery || selectedCustomerFilter || dateFilter !== 'all' || searchMode === 'customer'
  );

  // Export CSV handler for displayed order history (for accounting & auditing)
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  const handleExportOrderHistoryCsv = () => {
    if (sortedOrders.length === 0) {
      showToast('Tidak ada data pesanan yang ditampilkan untuk diekspor.');
      return;
    }

    setIsExportingCsv(true);
    try {
      let searchContext = '';
      if (searchQuery) searchContext += `Pencarian: "${searchQuery}" `;
      if (selectedCustomerFilter) searchContext += `Pelanggan: "${selectedCustomerFilter}"`;

      const success = downloadOrderHistoryCsv({
        orders: sortedOrders,
        filterLabel: activeDateLabel,
        searchQuery: searchContext.trim(),
        storeName: settings?.name || 'Mainstay Drink POS',
        filenamePrefix: 'Laporan_Order_History_Accounting'
      });

      if (success) {
        showToast(`Berhasil mengekspor ${sortedOrders.length} riwayat transaksi ke CSV untuk pembukuan akuntansi!`);
      } else {
        showToast('Gagal memproses ekspor file CSV riwayat pesanan.');
      }
    } catch (err) {
      console.error('Export order history CSV error:', err);
      showToast('Terjadi kesalahan saat mengekspor CSV.');
    } finally {
      setTimeout(() => setIsExportingCsv(false), 600);
    }
  };

  return (
    <div className={`bg-white rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col ${className}`}>
      {/* Widget Header */}
      <div className="p-4 sm:p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50/80 via-white to-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black shadow-xs shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-black text-gray-900 text-base sm:text-lg tracking-tight">
                {title}
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>{orders.length} Transaksi Selesai</span>
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5 flex-wrap">
              <span className="flex items-center gap-1 font-semibold text-gray-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
                <Database className="w-3 h-3 text-blue-600" />
                <span>Firebase Connected</span>
              </span>
              <span>•</span>
              <span>
                {lastSyncedAt
                  ? `Sinkron: ${lastSyncedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                  : 'Sinkronisasi aktif'}
              </span>
              {unSyncedToCloudCount > 0 && (
                <span className="text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded text-[10px] font-bold">
                  {unSyncedToCloudCount} belum di Cloud
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {/* Sync to Cloud Firestore Button if there are unsynced completed orders */}
          {unSyncedToCloudCount > 0 && (
            <button
              type="button"
              onClick={handleSyncToFirestore}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
              title="Sinkronkan pesanan lokal ke Firebase Firestore Cloud"
            >
              <CloudUpload className={`w-3.5 h-3.5 ${isSyncing ? 'animate-bounce' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : `Simpan ke Cloud (${unSyncedToCloudCount})`}</span>
            </button>
          )}

          {/* Export Displayed Order History CSV Button for Accounting */}
          <button
            type="button"
            id="export-order-history-csv-btn"
            onClick={handleExportOrderHistoryCsv}
            disabled={isExportingCsv || sortedOrders.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95 disabled:cursor-not-allowed"
            title="Ekspor seluruh data riwayat pesanan yang ditampilkan saat ini ke file CSV untuk kebutuhan akuntansi & pembukuan"
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${isExportingCsv ? 'animate-bounce' : ''}`} />
            <span>{isExportingCsv ? 'Mengekspor...' : `Ekspor CSV (${sortedOrders.length})`}</span>
          </button>

          {/* Open Full History Tab Button */}
          {onNavigateToFullHistory && (
            <button
              type="button"
              onClick={onNavigateToFullHistory}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs border border-amber-200 transition-colors cursor-pointer shadow-2xs"
              title="Buka tab Order History halaman penuh"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-700" />
              <span>Halaman Penuh</span>
            </button>
          )}

          {/* Toggle Revenue Trends Line Chart Button */}
          <button
            type="button"
            onClick={() => setShowRevenueChart((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs border transition-all cursor-pointer shadow-2xs ${
              showRevenueChart
                ? 'bg-amber-500 text-white border-amber-600 shadow-amber-500/20'
                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
            }`}
            title="Tampilkan atau sembunyikan grafik garis tren pendapatan pesanan selesai (Recharts)"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{showRevenueChart ? 'Tutup Grafik' : 'Grafik Tren'}</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
              title="Reset semua filter pencarian dan tanggal"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gray-500" />
              <span>Reset Filter</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fetchCompletedOrders(true)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 disabled:opacity-50 text-gray-700 font-bold text-xs border border-gray-200 transition-colors cursor-pointer shadow-2xs"
            title="Tarik data transaksi selesai terbaru langsung dari Firebase Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Menarik...' : 'Tarik Data'}</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Cards (Reflects Filtered Dataset) */}
      {showSummaryMetrics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-4 sm:p-5 bg-gray-50/50 border-b border-gray-100">
          <div className="bg-white p-3.5 rounded-2xl border border-gray-200/80 shadow-2xs">
            <div className="flex items-center justify-between text-gray-500 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Total Biaya / Nilai</span>
              <div className="p-1 rounded-lg bg-emerald-50 text-emerald-600">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-xl font-black text-gray-900 tracking-tight">
              Rp {metrics.totalCost.toLocaleString('id-ID')}
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">
              {hasActiveFilters ? 'Sesuai filter terpilih' : 'Akumulasi seluruh transaksi'}
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200/80 shadow-2xs">
            <div className="flex items-center justify-between text-gray-500 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Pesanan Selesai</span>
              <div className="p-1 rounded-lg bg-blue-50 text-blue-600">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-xl font-black text-gray-900 tracking-tight">
              {metrics.totalCount} Transaksi
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">{metrics.totalItemsSold} total cup terjual</div>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200/80 shadow-2xs col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-gray-500 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Rata-Rata / Pesanan</span>
              <div className="p-1 rounded-lg bg-amber-50 text-amber-600">
                <ShoppingBag className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-xl font-black text-amber-700 tracking-tight">
              Rp {metrics.averageCost.toLocaleString('id-ID')}
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">Pengeluaran rata-rata pelanggan</div>
          </div>
        </div>
      )}

      {/* Revenue Trends Line Chart (Recharts) */}
      {showRevenueChart && (
        <div className="p-3.5 sm:p-5 bg-gray-50/40 border-b border-gray-100">
          <OrderHistoryRevenueLineChart
            orders={sortedOrders}
            isFiltered={hasActiveFilters}
            onFilterReset={handleResetFilters}
          />
        </div>
      )}

      {/* FILTER CONTROLS SECTION */}
      <div className="p-3.5 sm:p-4 border-b border-gray-100 bg-white space-y-3">
        {/* ROW 1: Search Bar with Mode Toggle & Sort */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (selectedCustomerFilter) setSelectedCustomerFilter(null);
              }}
              placeholder={
                searchMode === 'customer'
                  ? 'Ketik nama pelanggan (contoh: Budi, Siti, Dimas)...'
                  : 'Cari nama pelanggan, ID pesanan, meja, atau menu...'
              }
              className={`w-full pl-9 pr-24 py-2 rounded-xl border text-xs text-gray-900 placeholder:text-gray-400 focus:outline-hidden focus:ring-2 transition-all ${
                searchMode === 'customer'
                  ? 'border-amber-300 focus:ring-amber-500/30 focus:border-amber-500 bg-amber-50/20'
                  : 'border-gray-200 focus:ring-amber-500/20 focus:border-amber-500'
              }`}
            />

            {/* In-bar Controls: Clear button and Search Mode Switch */}
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"
                  title="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Mode Toggle Chip: All vs Customer */}
              <button
                type="button"
                onClick={() => setSearchMode(searchMode === 'all' ? 'customer' : 'all')}
                className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                  searchMode === 'customer'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                    : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                }`}
                title={
                  searchMode === 'customer'
                    ? 'Mode aktif: Menyaring khusus Nama Pelanggan'
                    : 'Klik untuk mengkhususkan pencarian ke Nama Pelanggan'
                }
              >
                <User className="w-3 h-3" />
                <span>{searchMode === 'customer' ? 'Pelanggan' : 'Semua'}</span>
              </button>
            </div>
          </div>

          {/* Sort dropdown */}
          <div className="flex items-center gap-1 shrink-0 self-end sm:self-auto">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400 hidden sm:block" />
            <select
              value={sortFilter}
              onChange={(e) => setSortFilter(e.target.value as SortFilter)}
              aria-label="Urutan Pesanan"
              className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-semibold rounded-xl px-2.5 py-2 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 cursor-pointer w-full sm:w-auto"
            >
              <option value="newest">Waktu: Terbaru</option>
              <option value="oldest">Waktu: Terlama</option>
              <option value="highest-cost">Biaya: Tertinggi</option>
              <option value="lowest-cost">Biaya: Terendah</option>
            </select>
          </div>
        </div>

        {/* Quick Customer Name Filter Pills (extracted from orders) */}
        {topCustomerNames.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-[11px] font-bold text-gray-400 flex items-center gap-1 mr-1">
              <Users className="w-3 h-3 text-gray-400" />
              <span>Pelanggan:</span>
            </span>

            {topCustomerNames.map(([custName, count]) => {
              const isSelected = selectedCustomerFilter === custName;
              return (
                <button
                  key={custName}
                  type="button"
                  onClick={() => handleToggleCustomerChip(custName)}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-white border-amber-600 shadow-2xs font-bold'
                      : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200'
                  }`}
                >
                  <User className="w-3 h-3 opacity-70" />
                  <span>{custName}</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-amber-600 text-amber-100' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {count}
                  </span>
                  {isSelected && <X className="w-3 h-3 ml-0.5" />}
                </button>
              );
            })}
          </div>
        )}

        {/* ROW 2: Date Range Picker & Specific Day Selection Bar */}
        <div className="pt-2 border-t border-gray-100 flex flex-col gap-2.5">
          {/* Preset Buttons Bar */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200/80 text-[11px] font-bold overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'Semua Waktu', icon: Clock },
                  { id: 'today', label: 'Hari Ini', icon: Calendar },
                  { id: 'yesterday', label: 'Kemarin', icon: Calendar },
                  { id: '7days', label: '7 Hari', icon: CalendarDays },
                  { id: '30days', label: '30 Hari', icon: CalendarDays },
                  { id: 'specific', label: 'Pilih Hari Spesifik', icon: Calendar },
                  { id: 'range', label: 'Rentang Tanggal', icon: CalendarRange },
                ] as const
              ).map((tab) => {
                const IconComponent = tab.icon;
                const isSelected = dateFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDateFilter(tab.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-white text-gray-900 shadow-2xs font-black'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <IconComponent className="w-3 h-3" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Current Active Date Badge */}
            <div className="text-xs font-bold text-gray-500 flex items-center gap-1">
              <span className="text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                {activeDateLabel}
              </span>
            </div>
          </div>

          {/* Sub-Panel: Specific Day Picker controls */}
          {dateFilter === 'specific' && (
            <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-700" />
                  <span>Pilih Tanggal:</span>
                </span>

                {/* Stepper: Previous Day */}
                <button
                  type="button"
                  onClick={() => handleStepDay(-1)}
                  className="p-1.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-200 shadow-2xs cursor-pointer transition-colors"
                  title="Mundur 1 hari"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Specific Date input */}
                <input
                  type="date"
                  value={specificDate}
                  onChange={(e) => setSpecificDate(e.target.value)}
                  className="bg-white border border-amber-300 text-gray-900 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-2xs cursor-pointer"
                />

                {/* Stepper: Next Day */}
                <button
                  type="button"
                  onClick={() => handleStepDay(1)}
                  className="p-1.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-200 shadow-2xs cursor-pointer transition-colors"
                  title="Maju 1 hari"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Jump to Today button */}
                <button
                  type="button"
                  onClick={() => setSpecificDate(todayStr)}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-100 text-amber-900 text-xs font-bold border border-amber-200 shadow-2xs cursor-pointer transition-colors"
                >
                  Hari Ini
                </button>
              </div>

              <div className="text-xs font-bold text-amber-800">
                📅 {formatIndonesianDateLabel(specificDate)}
              </div>
            </div>
          )}

          {/* Sub-Panel: Date Range Picker controls */}
          {dateFilter === 'range' && (
            <div className="p-3 rounded-2xl bg-blue-50/60 border border-blue-200/80 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                  <CalendarRange className="w-4 h-4 text-blue-700" />
                  <span>Rentang:</span>
                </span>

                {/* Start Date */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-gray-500">Dari:</span>
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-white border border-blue-300 text-gray-900 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
                  />
                </div>

                {/* Arrow indicator */}
                <span className="text-gray-400 font-bold">s/d</span>

                {/* End Date */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-gray-500">Sampai:</span>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-white border border-blue-300 text-gray-900 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
                  />
                </div>

                {/* Range Shortcuts */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSetPast7Days}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-100 text-blue-900 text-xs font-bold border border-blue-200 shadow-2xs cursor-pointer"
                  >
                    7 Hari Terakhir
                  </button>
                  <button
                    type="button"
                    onClick={handleSetThisMonth}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-100 text-blue-900 text-xs font-bold border border-blue-200 shadow-2xs cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                </div>
              </div>

              <div className="text-xs font-bold text-blue-800">
                {startDate && endDate
                  ? `${formatIndonesianDateLabel(startDate)} - ${formatIndonesianDateLabel(endDate)}`
                  : 'Tentukan rentang tanggal'}
              </div>
            </div>
          )}

          {/* Active filter pills summary */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between gap-2 pt-1 text-xs text-gray-500">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>Filter aktif:</span>
                {dateFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold text-[11px]">
                    <Calendar className="w-3 h-3" />
                    <span>{activeDateLabel}</span>
                    <button
                      type="button"
                      onClick={() => setDateFilter('all')}
                      className="hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-semibold text-[11px]">
                    <Search className="w-3 h-3" />
                    <span>
                      {searchMode === 'customer' ? 'Pelanggan: ' : 'Kata kunci: '} "{searchQuery}"
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedCustomerFilter && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 font-semibold text-[11px]">
                    <User className="w-3 h-3" />
                    <span>Pelanggan: "{selectedCustomerFilter}"</span>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerFilter(null)}
                      className="hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>

              <span className="font-bold text-gray-700 shrink-0">
                Menampilkan {sortedOrders.length} dari {orders.length} pesanan
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Scrollable List of Completed Orders */}
      <div
        className="overflow-y-auto p-3.5 sm:p-4 space-y-2.5 divide-y divide-gray-100/60"
        style={{ maxHeight }}
      >
        {/* Loading State */}
        {isLoading && (
          <div className="py-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-gray-500 font-medium">Memuat riwayat transaksi dari Firestore...</p>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && sortedOrders.length === 0 && (
          <div className="py-12 text-center space-y-2.5 bg-gray-50/60 rounded-2xl border border-dashed border-gray-200 p-6">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-gray-900 text-sm">Tidak Ada Riwayat Pesanan</h4>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              {hasActiveFilters
                ? 'Tidak ada pesanan selesai yang cocok dengan kriteria filter tanggal atau nama pelanggan yang ditentukan.'
                : 'Belum ada transaksi pesanan yang berstatus selesai di Firestore.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs border border-gray-200 transition-colors cursor-pointer shadow-2xs"
              >
                Reset Semua Filter
              </button>
            )}
          </div>
        )}

        {/* Scrollable Order Item Cards */}
        {!isLoading &&
          sortedOrders.map((order) => {
            const isExpanded = expandedOrderId === order.id;
            const dateObj = new Date(order.createdAt || Date.now());
            const formattedDate = dateObj.toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
            const formattedTime = dateObj.toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            });
            const totalItemsCount = order.items.reduce((acc, i) => acc + (i.quantity || 1), 0);

            // Highlight customer if it matches the active search
            const isCustomerMatch =
              (searchQuery &&
                (order.customerName || '').toLowerCase().includes(searchQuery.toLowerCase().trim())) ||
              selectedCustomerFilter === order.customerName;

            return (
              <div
                key={order.id}
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
                onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setExpandedOrderId(isExpanded ? null : order.id);
                  }
                }}
                className={`group transition-all rounded-2xl cursor-pointer text-left outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500 border ${
                  isExpanded
                    ? 'bg-gradient-to-b from-amber-50/70 via-amber-50/30 to-white p-3.5 sm:p-4 border-amber-300 ring-2 ring-amber-500/15 shadow-sm'
                    : 'bg-white hover:bg-amber-50/20 p-3 sm:p-3.5 border-gray-100 hover:border-amber-200 shadow-2xs hover:shadow-xs'
                }`}
              >
                {/* Primary Card Row: Date, ID, Customer, and Total Cost */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  {/* Left: Date, Time, Order ID, Customer, and Badges */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Date & Time display */}
                      <span className="inline-flex items-center gap-1 font-black text-xs text-gray-900">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>{formattedDate}</span>
                        <span className="text-gray-400 font-normal">•</span>
                        <Clock className="w-3 h-3 text-gray-400" />
                        <span className="text-gray-600 font-medium">{formattedTime} WIB</span>
                      </span>

                      {/* Relative time pill */}
                      <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                        {getRelativeTimeBadge(order.createdAt)}
                      </span>

                      {/* Completed Status Badge */}
                      <span className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                        <span>Selesai</span>
                      </span>
                    </div>

                    {/* Meta line: ID, Customer Name, Table, Channel, Payment */}
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      {/* Order ID with Copy */}
                      <div className="flex items-center gap-1 font-mono font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md">
                        <span>#{order.id}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyId(order.id, e);
                          }}
                          className="text-gray-400 hover:text-gray-700 ml-0.5 cursor-pointer p-0.5 rounded hover:bg-gray-200/60"
                          title="Salin ID Pesanan"
                        >
                          {copiedId === order.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>

                      {/* Customer Name Badge (Highlighted if matched or filtered) */}
                      {order.customerName ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold transition-colors ${
                            isCustomerMatch
                              ? 'bg-amber-100 text-amber-900 border border-amber-300 ring-2 ring-amber-500/20'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          <User className="w-3 h-3 text-amber-700" />
                          <span>{order.customerName}</span>
                          {order.isMember && (
                            <span className="text-[9px] bg-amber-400 text-amber-950 font-black px-1 rounded ml-0.5">
                              VIP
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-[11px] flex items-center gap-1">
                          <User className="w-3 h-3 text-gray-300" />
                          <span>Walk-in</span>
                        </span>
                      )}

                      {order.tableNumber && (
                        <span className="inline-flex items-center gap-1 font-bold text-purple-800 bg-purple-100 px-1.5 py-0.5 rounded text-[10px]">
                          <MapPin className="w-2.5 h-2.5 text-purple-600" />
                          <span>Meja #{order.tableNumber}</span>
                        </span>
                      )}

                      <span className="text-gray-500 text-[11px] font-semibold">
                        {order.type}
                      </span>

                      <span className="text-gray-400">•</span>

                      <span className="text-gray-600 text-[11px] font-medium inline-flex items-center gap-1">
                        {order.paymentMethod === 'Cash' ? (
                          <Wallet className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <CreditCard className="w-3 h-3 text-blue-600" />
                        )}
                        <span>{order.paymentMethod}</span>
                      </span>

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

                  {/* Right: Total Cost (Prominent) & Action Buttons */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                        Total Biaya
                      </span>
                      <span className="text-base sm:text-lg font-black text-amber-600">
                        Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrderForModal(order);
                        }}
                        className="p-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer shadow-2xs"
                        title="Lihat Detail Lengkap Struk"
                      >
                        <Receipt className="w-3.5 h-3.5 text-blue-600" />
                      </button>

                      <div
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold text-xs transition-colors ${
                          isExpanded
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-gray-100 group-hover:bg-amber-100 text-gray-700 group-hover:text-amber-900'
                        }`}
                        title="Klik baris untuk membuka / menutup rincian item & status pembayaran"
                      >
                        <span>{isExpanded ? 'Tutup' : `${totalItemsCount} Item`}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Items Summary Line (always scannable when collapsed) */}
                <div className="mt-2 text-xs text-gray-500 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 truncate">
                    <CupSoda className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="truncate font-medium text-gray-700">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </span>
                  </div>

                  {!isExpanded && (
                    <span className="text-[10px] text-amber-600 group-hover:text-amber-700 font-semibold shrink-0 hidden sm:inline-flex items-center gap-0.5">
                      <span>Klik baris untuk rincian & pembayaran</span>
                      <ChevronDown className="w-3 h-3" />
                    </span>
                  )}
                </div>

                {/* Expandable itemized view & payment status */}
                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-3.5 pt-3.5 border-t border-amber-200/80 space-y-3 cursor-default"
                  >
                    {/* SECTION 1: ITEMS PURCHASED (RINCIAN ITEM YANG DIBELI) */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-gray-700 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <CupSoda className="w-3.5 h-3.5 text-amber-600" />
                          <span>Daftar Menu yang Dibeli ({order.items.length} Menu, {totalItemsCount} Cup)</span>
                        </span>
                        <span>Subtotal Item</span>
                      </div>

                      <div className="space-y-1.5">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between text-xs py-2 px-3 rounded-xl bg-white border border-gray-100 shadow-2xs"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-md bg-amber-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                  {item.quantity}x
                                </span>
                                <span className="font-bold text-gray-900">{item.name}</span>
                                <span className="text-gray-400 text-[11px]">
                                  @ Rp {(item.price || 0).toLocaleString('id-ID')}
                                </span>
                                {item.isReward && (
                                  <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                                    Reward Member
                                  </span>
                                )}
                              </div>

                              {/* Modifiers */}
                              {(item.size || item.iceLevel || item.sugarLevel || item.selectedToppings?.length || item.notes) && (
                                <div className="flex flex-wrap gap-1 pl-7 text-[10px]">
                                  {item.size && (
                                    <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded-md border border-blue-100 font-medium">
                                      Ukuran: {item.size.name}
                                    </span>
                                  )}
                                  {item.iceLevel && (
                                    <span className="px-1.5 py-0.5 bg-cyan-50 text-cyan-700 rounded-md border border-cyan-100 font-medium">
                                      ❄️ {item.iceLevel.name}
                                    </span>
                                  )}
                                  {item.sugarLevel && (
                                    <span className="px-1.5 py-0.5 bg-amber-50 text-amber-800 rounded-md border border-amber-100 font-medium">
                                      🍬 {item.sugarLevel.name}
                                    </span>
                                  )}
                                  {item.selectedToppings?.map((t, tIdx) => (
                                    <span key={tIdx} className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded-md border border-purple-100 font-medium">
                                      +{t.name}
                                    </span>
                                  ))}
                                  {item.notes && (
                                    <span className="w-full text-amber-900 italic bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100/60">
                                      Catatan: "{item.notes}"
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <span className="font-bold text-gray-900 text-xs shrink-0 pl-2">
                              Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* SECTION 2: PAYMENT STATUS & TRANSACTION BREAKDOWN (STATUS PEMBAYARAN) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                      {/* Sub-Card A: Payment Status Badge & Method */}
                      <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            Status Pembayaran
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>LUNAS (PAID)</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                            {order.paymentMethod === 'Cash' ? (
                              <Wallet className="w-4 h-4" />
                            ) : (
                              <CreditCard className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-black text-gray-900">
                              {order.paymentMethod === 'Cash'
                                ? 'Tunai (Cash)'
                                : order.paymentMethod === 'QRIS'
                                ? 'QRIS Digital'
                                : order.paymentMethod === 'Split'
                                ? 'Split Payment'
                                : 'Ojol-Pay Digital'}
                            </div>
                            <div className="text-[10px] text-gray-400">
                              Tervalidasi di Firestore
                            </div>
                          </div>
                        </div>

                        {/* Tendered & Change if Cash */}
                        {order.paymentMethod === 'Cash' && (
                          <div className="pt-1.5 border-t border-gray-100 text-[11px] space-y-0.5">
                            <div className="flex justify-between text-gray-500">
                              <span>Uang Diterima:</span>
                              <span className="font-semibold text-gray-900">
                                Rp {(order.cashTendered || order.grandTotal || 0).toLocaleString('id-ID')}
                              </span>
                            </div>
                            <div className="flex justify-between text-gray-500">
                              <span>Kembalian:</span>
                              <span className="font-bold text-emerald-700">
                                Rp {(order.change || 0).toLocaleString('id-ID')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Split Amounts if Split */}
                        {order.paymentMethod === 'Split' && (
                          <div className="pt-1.5 border-t border-gray-100 text-[11px] space-y-0.5">
                            <div className="flex justify-between text-gray-500">
                              <span>Tunai:</span>
                              <span className="font-semibold text-gray-900">
                                Rp {(order.splitCashAmount || 0).toLocaleString('id-ID')}
                              </span>
                            </div>
                            <div className="flex justify-between text-gray-500">
                              <span>QRIS:</span>
                              <span className="font-semibold text-gray-900">
                                Rp {(order.splitQrisAmount || 0).toLocaleString('id-ID')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Voucher Info if present */}
                        {(order.voucherCode || (order.discount || 0) > 0) && (
                          <div className="pt-1.5 border-t border-gray-100 text-[11px] flex items-center justify-between text-amber-800">
                            <span className="flex items-center gap-1 font-medium">
                              <Tag className="w-3 h-3 text-amber-600" />
                              <span>Voucher:</span>
                            </span>
                            <span className="font-bold">
                              {order.voucherCode || 'Promo Diskon'}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Sub-Card B: Order Metadata & Staff */}
                      <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-2xs space-y-1.5 text-[11px]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                          Detail Operasional
                        </span>

                        <div className="flex justify-between">
                          <span className="text-gray-500">Kasir / Petugas:</span>
                          <span className="font-semibold text-gray-900">
                            {order.staffName || 'Self-Order'}
                          </span>
                        </div>

                        <div className="flex justify-between">
                          <span className="text-gray-500">Saluran Pesanan:</span>
                          <span className="font-semibold text-gray-900">{order.type}</span>
                        </div>

                        <div className="flex justify-between">
                          <span className="text-gray-500">Nomor Meja:</span>
                          <span className="font-semibold text-purple-700">
                            {order.tableNumber ? `Meja #${order.tableNumber}` : 'Takeaway / Non-Meja'}
                          </span>
                        </div>

                        <div className="flex justify-between">
                          <span className="text-gray-500">Pelanggan:</span>
                          <span className="font-semibold text-gray-900 truncate max-w-[130px]">
                            {order.customerName || 'Tamu Walk-in'}
                          </span>
                        </div>

                        {order.customerWA && (
                          <div className="flex justify-between">
                            <span className="text-gray-500">WhatsApp:</span>
                            <span className="font-mono text-gray-700">{order.customerWA}</span>
                          </div>
                        )}
                      </div>

                      {/* Sub-Card C: Financial Calculation Summary */}
                      <div className="bg-white rounded-xl p-3 border border-amber-200 shadow-2xs space-y-1.5 text-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                          Ringkasan Biaya
                        </span>

                        <div className="flex justify-between text-gray-600 text-[11px]">
                          <span>Subtotal Item:</span>
                          <span className="font-semibold text-gray-900">
                            Rp {(order.subtotal || order.grandTotal || 0).toLocaleString('id-ID')}
                          </span>
                        </div>

                        {(order.discount || 0) > 0 && (
                          <div className="flex justify-between text-rose-600 text-[11px]">
                            <span>Diskon / Potongan:</span>
                            <span className="font-semibold">-Rp {order.discount.toLocaleString('id-ID')}</span>
                          </div>
                        )}

                        {(order.tax || 0) > 0 && (
                          <div className="flex justify-between text-gray-600 text-[11px]">
                            <span>Pajak (PB1):</span>
                            <span className="font-semibold text-gray-900">Rp {order.tax.toLocaleString('id-ID')}</span>
                          </div>
                        )}

                        <div className="pt-1.5 border-t border-gray-100 flex justify-between items-baseline font-black text-gray-900">
                          <span className="text-xs">Total Pembayaran:</span>
                          <span className="text-sm sm:text-base text-amber-600 font-black">
                            Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Bar inside Expanded Row */}
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrderForModal(order);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold border border-blue-200 transition-colors cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Buka Struk / Cetak Thermal</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedOrderId(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-colors cursor-pointer"
                      >
                        <span>Tutup Rincian</span>
                        <ChevronUp className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      {/* Footer summary & export action bar for accounting */}
      <div className="p-3 sm:p-4 bg-gray-50 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="text-gray-500 font-medium text-center sm:text-left">
          <span>Menampilkan <strong>{sortedOrders.length}</strong> pesanan ({metrics.totalItemsSold} cup) • Akumulasi: </span>
          <strong className="text-gray-900 font-bold">Rp {metrics.totalCost.toLocaleString('id-ID')}</strong>
        </div>
        <button
          type="button"
          id="export-order-history-csv-footer-btn"
          onClick={handleExportOrderHistoryCsv}
          disabled={isExportingCsv || sortedOrders.length === 0}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95 disabled:cursor-not-allowed"
          title="Ekspor data riwayat pesanan yang ditampilkan saat ini ke file CSV untuk pelaporan akuntansi"
        >
          <FileSpreadsheet className={`w-3.5 h-3.5 ${isExportingCsv ? 'animate-bounce' : ''}`} />
          <span>{isExportingCsv ? 'Mengekspor CSV...' : `Ekspor CSV Riwayat Pesanan (${sortedOrders.length})`}</span>
        </button>
      </div>

      {/* Review Modal for Selected Order */}
      {selectedOrderForModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-100 bg-gray-50/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-gray-900 text-base">
                      Detail Pesanan: #{selectedOrderForModal.id}
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleCopyId(selectedOrderForModal.id)}
                      className="text-gray-400 hover:text-gray-700 p-1 rounded hover:bg-gray-200/60 cursor-pointer"
                      title="Salin ID Pesanan"
                    >
                      {copiedId === selectedOrderForModal.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {new Date(selectedOrderForModal.createdAt).toLocaleString('id-ID')}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrderForModal(null)}
                className="w-8 h-8 rounded-full bg-white hover:bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-colors cursor-pointer shadow-2xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              {/* Meta details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Layanan</span>
                  <span className="font-bold text-gray-900 mt-0.5 block">{selectedOrderForModal.type}</span>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Meja</span>
                  <span className="font-bold text-gray-900 mt-0.5 block">
                    {selectedOrderForModal.tableNumber ? `Meja #${selectedOrderForModal.tableNumber}` : 'Takeaway'}
                  </span>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Metode Bayar</span>
                  <span className="font-bold text-amber-600 mt-0.5 block">{selectedOrderForModal.paymentMethod}</span>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Kasir / Staff</span>
                  <span className="font-bold text-gray-900 mt-0.5 block">{selectedOrderForModal.staffName || 'Kasir'}</span>
                </div>
              </div>

              {/* Customer line */}
              {(selectedOrderForModal.customerName || selectedOrderForModal.customerWA) && (
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-amber-700" />
                    <div>
                      <div className="text-xs font-bold text-gray-900">
                        {selectedOrderForModal.customerName || 'Pelanggan'}
                      </div>
                      {selectedOrderForModal.customerWA && (
                        <div className="text-[11px] text-gray-500">{selectedOrderForModal.customerWA}</div>
                      )}
                    </div>
                  </div>

                  {selectedOrderForModal.customerWA && (
                    <a
                      href={`https://wa.me/${selectedOrderForModal.customerWA.replace(/\D/g, '').startsWith('0') ? '62' + selectedOrderForModal.customerWA.replace(/\D/g, '').slice(1) : selectedOrderForModal.customerWA.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Halo ${selectedOrderForModal.customerName || 'Kak'}! Berikut rincian pesanan #${selectedOrderForModal.id} di ${settings?.storeName || 'Mainstay Coffee & Tea'}. Total: Rp ${(selectedOrderForModal.grandTotal || 0).toLocaleString('id-ID')}. Terima kasih!`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shadow-2xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim WA</span>
                    </a>
                  )}
                </div>
              )}

              {/* Order Tags in Modal */}
              {selectedOrderForModal.tags && selectedOrderForModal.tags.length > 0 && (
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-500">Tag Pesanan:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedOrderForModal.tags.map((tag, idx) => (
                      <OrderTagBadge key={idx} tag={tag} size="sm" />
                    ))}
                  </div>
                </div>
              )}

              {/* Itemized list */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider pb-1 border-b border-gray-100 flex justify-between">
                  <span>Daftar Menu Terjual</span>
                  <span>Total</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {selectedOrderForModal.items.map((item, idx) => (
                    <div key={idx} className="py-2 flex items-start justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-gray-900">
                          {item.quantity}x {item.name}
                          <span className="text-gray-400 font-normal ml-1">
                            @ Rp {(item.price || 0).toLocaleString('id-ID')}
                          </span>
                        </div>
                        {item.notes && (
                          <div className="text-[11px] text-amber-800 italic mt-0.5">
                            "{item.notes}"
                          </div>
                        )}
                      </div>
                      <div className="font-bold text-gray-900">
                        Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial summary */}
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-xs space-y-1.5">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>Rp {(selectedOrderForModal.subtotal || selectedOrderForModal.grandTotal || 0).toLocaleString('id-ID')}</span>
                </div>
                {selectedOrderForModal.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Diskon</span>
                    <span>-Rp {selectedOrderForModal.discount.toLocaleString('id-ID')}</span>
                  </div>
                )}
                {selectedOrderForModal.tax > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Pajak</span>
                    <span>Rp {selectedOrderForModal.tax.toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-gray-200 flex justify-between font-black text-sm text-gray-900">
                  <span>Total Biaya</span>
                  <span className="text-amber-600">
                    Rp {(selectedOrderForModal.grandTotal || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50/90 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedOrderForModal(null)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs border border-gray-200 transition-colors cursor-pointer shadow-2xs"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Rincian</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
