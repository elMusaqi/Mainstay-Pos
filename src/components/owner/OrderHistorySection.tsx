import React, { useState, useMemo, useEffect } from 'react';
import { Order, StoreSettings } from '../../types';
import { 
  updateRecord, 
  getFirestoreOrders, 
  subscribeToFirestoreOrders, 
  syncOrdersToFirestore 
} from '../../lib/db';
import { useStore } from '../../store';
import {
  Search,
  Calendar,
  Filter,
  ArrowUpDown,
  Printer,
  Eye,
  Download,
  CheckCircle2,
  Clock,
  ChefHat,
  XCircle,
  CreditCard,
  Wallet,
  ShoppingBag,
  User,
  ChevronDown,
  ChevronUp,
  X,
  FileSpreadsheet,
  AlertTriangle,
  Receipt,
  Copy,
  Check,
  RefreshCw,
  Database,
  Layers,
  BarChart3,
  TrendingUp,
  Percent,
  CupSoda,
  Tag,
  BellRing
} from 'lucide-react';
import ThermalReceiptModal from '../ThermalReceiptModal';

interface OrderHistorySectionProps {
  orders?: Order[];
  settings?: StoreSettings | null;
  onOpenReceipt?: (order: Order) => void;
}

type StatusFilter = 'all' | 'Completed' | 'Cooking' | 'Ready' | 'Pending' | 'Void';
type TypeFilter = 'all' | 'Walk-in' | 'GrabFood' | 'GoFood' | 'ShopeeFood' | 'Pre-Order';
type PaymentFilter = 'all' | 'Cash' | 'QRIS' | 'Split' | 'Ojol-Pay';
type DatePreset = 'all' | 'today' | '7days' | '30days' | 'custom';
type SortBy = 'newest' | 'oldest' | 'amount-high' | 'amount-low';
type ViewTab = 'transactions' | 'item-breakdown';
type ItemSortBy = 'revenue' | 'quantity' | 'name';

export default function OrderHistorySection({
  orders: propOrders = [],
  settings,
  onOpenReceipt
}: OrderHistorySectionProps) {
  const { showToast } = useStore();

  // Firestore orders state & syncing
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [isLoadingFirestore, setIsLoadingFirestore] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  // Active view tab (Transactions vs Item Breakdown)
  const [viewTab, setViewTab] = useState<ViewTab>('transactions');

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('newest');

  // Item Breakdown specific states
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [itemSortBy, setItemSortBy] = useState<ItemSortBy>('revenue');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Modals & Expandable rows
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Fetch & Subscribe to Firestore orders
  const loadOrdersFromFirestore = async (showNotification = false) => {
    try {
      setIsRefreshing(true);
      setFirestoreError(null);
      const data = await getFirestoreOrders();
      setFirestoreOrders(data);
      if (showNotification) {
        showToast(`Berhasil memuat ${data.length} pesanan dari Firestore`);
      }
    } catch (err: any) {
      console.warn('Firestore direct fetch error:', err);
      setFirestoreError(err?.message || 'Gagal memuat dari Firestore');
    } finally {
      setIsLoadingFirestore(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    // Initial fetch from Firestore
    loadOrdersFromFirestore();

    // Subscribe to Firestore updates
    const unsubscribe = subscribeToFirestoreOrders(
      (data) => {
        setFirestoreOrders(data);
        setIsLoadingFirestore(false);
        setFirestoreError(null);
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

  // Merge Firestore orders with prop orders (prioritize Firestore, ensure uniqueness by ID)
  const allOrders = useMemo(() => {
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

    return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [firestoreOrders, propOrders]);

  // Sync to Firestore manually if user wants
  const handleSyncToFirestore = async () => {
    if (allOrders.length === 0) {
      showToast('Tidak ada data pesanan untuk disinkronkan.');
      return;
    }
    try {
      setIsSyncing(true);
      const count = await syncOrdersToFirestore(allOrders);
      showToast(`Berhasil sinkronisasi ${count} pesanan ke Firestore!`);
      await loadOrdersFromFirestore();
    } catch (err: any) {
      alert('Gagal sinkronisasi ke Firestore: ' + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Date boundary calculation
  const { startTimestamp, endTimestamp } = useMemo(() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

    if (datePreset === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
      return { startTimestamp: start, endTimestamp: end };
    }
    if (datePreset === '7days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
      return { startTimestamp: start, endTimestamp: end };
    }
    if (datePreset === '30days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
      return { startTimestamp: start, endTimestamp: end };
    }
    if (datePreset === 'custom') {
      const start = customStartDate ? new Date(customStartDate).getTime() : 0;
      const customEnd = customEndDate ? new Date(customEndDate).getTime() + 86399999 : end;
      return { startTimestamp: start, endTimestamp: customEnd };
    }

    return { startTimestamp: 0, endTimestamp: Infinity };
  }, [datePreset, customStartDate, customEndDate]);

  // Filtered & Sorted orders
  const filteredOrders = useMemo(() => {
    return allOrders
      .filter((order) => {
        const q = searchQuery.toLowerCase().trim();
        const qNumeric = q.replace(/(meja|table|#|\s)/gi, '');
        const tableLower = (order.tableNumber || '').toLowerCase().trim();
        const tableNumeric = tableLower.replace(/(meja|table|#|\s)/gi, '');

        const matchesTable = Boolean(
          tableLower && (
            tableLower === q ||
            tableLower.includes(q) ||
            `meja ${tableLower}`.includes(q) ||
            `meja #${tableLower}`.includes(q) ||
            `table ${tableLower}`.includes(q) ||
            (qNumeric !== '' && (tableNumeric === qNumeric || tableLower === qNumeric))
          )
        );

        const matchesSearch =
          !q ||
          order.id.toLowerCase().includes(q) ||
          matchesTable ||
          (order.customerName && order.customerName.toLowerCase().includes(q)) ||
          (order.staffName && order.staffName.toLowerCase().includes(q)) ||
          (order.items || []).some((item) => (item.name || '').toLowerCase().includes(q));

        const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
        const matchesType = typeFilter === 'all' || order.type === typeFilter;
        const matchesPayment = paymentFilter === 'all' || order.paymentMethod === paymentFilter;
        const matchesDate = order.createdAt >= startTimestamp && order.createdAt <= endTimestamp;

        return matchesSearch && matchesStatus && matchesType && matchesPayment && matchesDate;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return b.createdAt - a.createdAt;
        if (sortBy === 'oldest') return a.createdAt - b.createdAt;
        if (sortBy === 'amount-high') return (b.grandTotal || 0) - (a.grandTotal || 0);
        if (sortBy === 'amount-low') return (a.grandTotal || 0) - (b.grandTotal || 0);
        return 0;
      });
  }, [allOrders, searchQuery, statusFilter, typeFilter, paymentFilter, startTimestamp, endTimestamp, sortBy]);

  // Comprehensive Revenue & Order Metrics
  const metrics = useMemo(() => {
    const validOrders = filteredOrders.filter((o) => o.status !== 'Void');
    const totalCount = filteredOrders.length;
    const completedCount = filteredOrders.filter((o) => o.status === 'Completed').length;
    const voidCount = filteredOrders.filter((o) => o.status === 'Void').length;
    const inProgressCount = filteredOrders.filter((o) => o.status === 'Pending' || o.status === 'Cooking').length;

    const totalRevenue = validOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    const grossRevenue = validOrders.reduce((sum, o) => sum + (o.subtotal || o.grandTotal || 0), 0);
    const totalDiscount = validOrders.reduce((sum, o) => sum + (o.discount || 0), 0);
    const totalTax = validOrders.reduce((sum, o) => sum + (o.tax || 0), 0);

    const averageOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const totalVoidAmount = filteredOrders
      .filter((o) => o.status === 'Void')
      .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    const totalItemsSold = validOrders.reduce(
      (sum, o) => sum + (o.items || []).reduce((iSum, it) => iSum + (it.quantity || 1), 0),
      0
    );

    // Channel revenue breakdown
    const channelBreakdown = {
      'Walk-in': 0,
      'GrabFood': 0,
      'GoFood': 0,
      'ShopeeFood': 0,
      'Pre-Order': 0
    };
    validOrders.forEach((o) => {
      if (channelBreakdown[o.type] !== undefined) {
        channelBreakdown[o.type] += o.grandTotal || 0;
      }
    });

    // Payment method revenue breakdown
    const paymentBreakdown = {
      'Cash': 0,
      'QRIS': 0,
      'Split': 0,
      'Ojol-Pay': 0
    };
    validOrders.forEach((o) => {
      if (paymentBreakdown[o.paymentMethod] !== undefined) {
        paymentBreakdown[o.paymentMethod] += o.grandTotal || 0;
      }
    });

    return {
      totalCount,
      completedCount,
      voidCount,
      inProgressCount,
      totalRevenue,
      grossRevenue,
      totalDiscount,
      totalTax,
      averageOrderValue,
      totalVoidAmount,
      totalItemsSold,
      channelBreakdown,
      paymentBreakdown
    };
  }, [filteredOrders]);

  // Aggregated Item Breakdown calculation across valid (non-void) orders
  const itemBreakdown = useMemo(() => {
    const validOrders = filteredOrders.filter((o) => o.status !== 'Void');
    const itemsMap: Record<
      string,
      {
        name: string;
        totalQty: number;
        totalRevenue: number;
        orderCount: number;
        sizes: Record<string, number>;
        sugarLevels: Record<string, number>;
        iceLevels: Record<string, number>;
        toppings: Record<string, number>;
        avgPrice: number;
      }
    > = {};

    validOrders.forEach((order) => {
      const seenInOrder = new Set<string>();

      (order.items || []).forEach((item) => {
        const key = item.name.trim();
        const qty = item.quantity || 1;
        const lineTotal = (item.price || 0) * qty;

        if (!itemsMap[key]) {
          itemsMap[key] = {
            name: item.name,
            totalQty: 0,
            totalRevenue: 0,
            orderCount: 0,
            sizes: {},
            sugarLevels: {},
            iceLevels: {},
            toppings: {},
            avgPrice: item.price || 0
          };
        }

        itemsMap[key].totalQty += qty;
        itemsMap[key].totalRevenue += lineTotal;

        if (!seenInOrder.has(key)) {
          itemsMap[key].orderCount += 1;
          seenInOrder.add(key);
        }

        // Modifiers: Size
        if (item.size?.name) {
          itemsMap[key].sizes[item.size.name] = (itemsMap[key].sizes[item.size.name] || 0) + qty;
        }

        // Modifiers: Sugar
        if (item.sugarLevel?.name) {
          itemsMap[key].sugarLevels[item.sugarLevel.name] =
            (itemsMap[key].sugarLevels[item.sugarLevel.name] || 0) + qty;
        }

        // Modifiers: Ice
        if (item.iceLevel?.name) {
          itemsMap[key].iceLevels[item.iceLevel.name] =
            (itemsMap[key].iceLevels[item.iceLevel.name] || 0) + qty;
        }

        // Modifiers: Toppings
        if (Array.isArray(item.selectedToppings)) {
          item.selectedToppings.forEach((top) => {
            if (top.name) {
              itemsMap[key].toppings[top.name] = (itemsMap[key].toppings[top.name] || 0) + qty;
            }
          });
        }
      });
    });

    const list = Object.values(itemsMap).map((entry) => ({
      ...entry,
      avgPrice: entry.totalQty > 0 ? Math.round(entry.totalRevenue / entry.totalQty) : 0,
      percentOfRevenue:
        metrics.totalRevenue > 0 ? ((entry.totalRevenue / metrics.totalRevenue) * 100).toFixed(1) : '0'
    }));

    // Filter by item search query
    const filtered = list.filter((item) =>
      item.name.toLowerCase().includes(itemSearchQuery.toLowerCase().trim())
    );

    // Sort items
    return filtered.sort((a, b) => {
      if (itemSortBy === 'revenue') return b.totalRevenue - a.totalRevenue;
      if (itemSortBy === 'quantity') return b.totalQty - a.totalQty;
      if (itemSortBy === 'name') return a.name.localeCompare(b.name);
      return 0;
    });
  }, [filteredOrders, metrics.totalRevenue, itemSearchQuery, itemSortBy]);

  // Pagination slicing for orders table
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
  const paginatedOrders = useMemo(() => {
    const startIdx = (currentPage - 1) * itemsPerPage;
    return filteredOrders.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredOrders, currentPage, itemsPerPage]);

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    showToast(`Order ID #${id} disalin!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportCSV = () => {
    if (filteredOrders.length === 0) {
      alert('Tidak ada data pesanan untuk diekspor.');
      return;
    }

    const headers = [
      'Order ID',
      'Tanggal & Waktu',
      'Pelanggan',
      'Saluran Penjualan',
      'Metode Bayar',
      'Item Terjual (Breakdown)',
      'Subtotal',
      'Diskon',
      'Pajak',
      'Grand Total',
      'Status',
      'Kasir/Staff',
      'Alasan Void'
    ];

    const rows = filteredOrders.map((o) => {
      const dateStr = new Date(o.createdAt).toLocaleString('id-ID');
      const itemSummary = o.items
        .map(
          (it) =>
            `${it.quantity}x ${it.name} (${it.size?.name || '-'}, Ice: ${it.iceLevel?.name || '-'}, Gula: ${it.sugarLevel?.name || '-'})`
        )
        .join('; ');

      return [
        `"${o.id}"`,
        `"${dateStr}"`,
        `"${(o.customerName || 'Tamu').replace(/"/g, '""')}"`,
        `"${o.type}"`,
        `"${o.paymentMethod}"`,
        `"${itemSummary.replace(/"/g, '""')}"`,
        o.subtotal || o.grandTotal,
        o.discount || 0,
        o.tax || 0,
        o.grandTotal,
        `"${o.status}"`,
        `"${(o.staffName || '-').replace(/"/g, '""')}"`,
        `"${(o.voidReason || '-').replace(/"/g, '""')}"`
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Riwayat_Pesanan_Firestore_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Data riwayat pesanan berhasil diunduh ke CSV!');
  };

  const handleExportItemBreakdownCSV = () => {
    if (itemBreakdown.length === 0) {
      alert('Tidak ada data rincian item untuk diekspor.');
      return;
    }

    const headers = [
      'Nama Menu',
      'Kuantitas Terjual (Cup)',
      'Total Omset (Rp)',
      '% Kontribusi Omset',
      'Rata-rata Harga Satuan',
      'Frekuensi Pesanan (Order Count)',
      'Varian Ukuran',
      'Pilihan Level Gula',
      'Pilihan Level Es',
      'Topping Tambahan'
    ];

    const rows = itemBreakdown.map((it) => {
      const sizeStr = Object.entries(it.sizes)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');
      const sugarStr = Object.entries(it.sugarLevels)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');
      const iceStr = Object.entries(it.iceLevels)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');
      const topStr = Object.entries(it.toppings)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');

      return [
        `"${it.name.replace(/"/g, '""')}"`,
        it.totalQty,
        it.totalRevenue,
        `"${it.percentOfRevenue}%"`,
        it.avgPrice,
        it.orderCount,
        `"${sizeStr.replace(/"/g, '""')}"`,
        `"${sugarStr.replace(/"/g, '""')}"`,
        `"${iceStr.replace(/"/g, '""')}"`,
        `"${topStr.replace(/"/g, '""')}"`
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Breakdown_Item_Terjual_Firestore_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Rincian breakdown item berhasil diunduh ke CSV!');
  };

  const handleVoidOrder = async (order: Order) => {
    if (order.status === 'Void') return;
    const reason = prompt(`Alasan pembatalan (Void) untuk pesanan #${order.id}:`);
    if (reason === null) return;
    if (!reason.trim()) {
      alert('Mohon masukkan alasan pembatalan.');
      return;
    }

    try {
      await updateRecord<Order>('orders', order.id, {
        status: 'Void',
        voidReason: reason.trim()
      });
      showToast(`Pesanan #${order.id} berhasil di-void`);
      if (selectedOrder?.id === order.id) {
        setSelectedOrder({ ...selectedOrder, status: 'Void', voidReason: reason.trim() });
      }
    } catch (err: any) {
      alert('Gagal membatalkan pesanan: ' + err.message);
    }
  };

  const getStatusBadge = (status: Order['status']) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Selesai</span>
          </span>
        );
      case 'Ready':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
            <BellRing className="w-3.5 h-3.5 text-teal-600" />
            <span>Siap Saji</span>
          </span>
        );
      case 'Cooking':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <ChefHat className="w-3.5 h-3.5 text-blue-600" />
            <span>Dimasak</span>
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Menunggu</span>
          </span>
        );
      case 'Void':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 line-through">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>Void</span>
          </span>
        );
    }
  };

  const getTypeBadge = (type: Order['type']) => {
    switch (type) {
      case 'Walk-in':
        return (
          <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-gray-100 text-gray-700">
            Walk-in
          </span>
        );
      case 'GrabFood':
        return (
          <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-emerald-100 text-emerald-800">
            GrabFood
          </span>
        );
      case 'GoFood':
        return (
          <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-rose-100 text-rose-800">
            GoFood
          </span>
        );
      case 'ShopeeFood':
        return (
          <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-orange-100 text-orange-800">
            ShopeeFood
          </span>
        );
      case 'Pre-Order':
        return (
          <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-purple-100 text-purple-800">
            Pre-Order
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Section Header with Firestore Status & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs">
              <Receipt className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              Riwayat Pesanan (Order History)
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Database className="w-3 h-3 text-amber-600" />
              <span>Firestore</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Data transaksi tersimpan di Google Firestore, menyajikan omset total, rincian pembayaran, dan breakdown item terjual secara akurat.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadOrdersFromFirestore(true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            title="Muat ulang data terkini dari Cloud Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-600' : ''}`} />
            <span>{isRefreshing ? 'Memuat...' : 'Refresh Firestore'}</span>
          </button>

          {propOrders.length > 0 && firestoreOrders.length === 0 && (
            <button
              onClick={handleSyncToFirestore}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              title="Sinkronkan data pesanan lokal ke koleksi Firestore"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{isSyncing ? 'Sinkronisasi...' : 'Sinkronkan ke Firestore'}</span>
            </button>
          )}

          {viewTab === 'transactions' ? (
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV ({filteredOrders.length})</span>
            </button>
          ) : (
            <button
              onClick={handleExportItemBreakdownCSV}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor Breakdown ({itemBreakdown.length} Item)</span>
            </button>
          )}
        </div>
      </div>

      {/* Firestore Alert if error */}
      {firestoreError && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{firestoreError}. Menggunakan salinan data lokal yang tersimpan.</span>
          </div>
          <button
            onClick={() => loadOrdersFromFirestore(true)}
            className="px-2.5 py-1 bg-amber-600 text-white font-bold rounded-lg text-[11px]"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Primary KPI Cards: TOTAL REVENUE & TRANSACTION SUMMARY */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Revenue */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Total Revenue (Omset Bersih)
            </span>
            <div className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-600 truncate">
            Rp {(metrics.totalRevenue || 0).toLocaleString('id-ID')}
          </div>
          <p className="text-[11px] text-gray-500 mt-2 flex items-center gap-1">
            <span>Dari {metrics.completedCount} pesanan selesai</span>
            {metrics.voidCount > 0 && (
              <span className="text-rose-500">({metrics.voidCount} dibatalkan)</span>
            )}
          </p>
        </div>

        {/* Total Orders Volume */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Total Transaksi
            </span>
            <div className="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-black text-gray-900">
              {metrics.totalCount}
            </span>
            <span className="text-xs text-gray-500">pesanan</span>
          </div>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-gray-500">
            <span className="text-emerald-600 font-bold">{metrics.completedCount} Selesai</span>
            <span>•</span>
            <span className="text-rose-600 font-bold">{metrics.voidCount} Void</span>
            {metrics.inProgressCount > 0 && (
              <>
                <span>•</span>
                <span className="text-amber-600 font-bold">{metrics.inProgressCount} Proses</span>
              </>
            )}
          </div>
        </div>

        {/* Average Order Value (AOV) */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Rata-rata Order (AOV)
            </span>
            <div className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-gray-900 truncate">
            Rp {(metrics.averageOrderValue || 0).toLocaleString('id-ID')}
          </div>
          <p className="text-[11px] text-gray-400 mt-2">
            Rata-rata per transaksi valid
          </p>
        </div>

        {/* Total Items & Cups Sold */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Total Item & Cup Terjual
            </span>
            <div className="w-7 h-7 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <CupSoda className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-black text-purple-700">
              {metrics.totalItemsSold}
            </span>
            <span className="text-xs text-gray-500">cup / produk</span>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">
            {itemBreakdown.length} varian menu dipesan
          </p>
        </div>
      </div>

      {/* Revenue Breakdown Pills (Payment Method & Sales Channel) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Payment Methods Revenue */}
        <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-2.5">
            Revenue per Metode Pembayaran
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 bg-emerald-50/60 border border-emerald-100 rounded-2xl">
              <div className="flex items-center gap-1 text-emerald-800 font-bold mb-1">
                <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Cash</span>
              </div>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.paymentBreakdown['Cash'] || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="p-2.5 bg-blue-50/60 border border-blue-100 rounded-2xl">
              <div className="flex items-center gap-1 text-blue-800 font-bold mb-1">
                <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                <span>QRIS</span>
              </div>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.paymentBreakdown['QRIS'] || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="p-2.5 bg-purple-50/60 border border-purple-100 rounded-2xl">
              <div className="flex items-center gap-1 text-purple-800 font-bold mb-1">
                <Layers className="w-3.5 h-3.5 text-purple-600" />
                <span>Split</span>
              </div>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.paymentBreakdown['Split'] || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="p-2.5 bg-orange-50/60 border border-orange-100 rounded-2xl">
              <div className="flex items-center gap-1 text-orange-800 font-bold mb-1">
                <ShoppingBag className="w-3.5 h-3.5 text-orange-600" />
                <span>Ojol</span>
              </div>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.paymentBreakdown['Ojol-Pay'] || 0).toLocaleString('id-ID')}
              </div>
            </div>
          </div>
        </div>

        {/* Channel Revenue Summary */}
        <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-2.5">
            Revenue per Saluran Penjualan
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-2xl">
              <span className="text-gray-600 font-bold block mb-1">Walk-in</span>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.channelBreakdown['Walk-in'] || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl">
              <span className="text-emerald-800 font-bold block mb-1">GrabFood</span>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.channelBreakdown['GrabFood'] || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-2xl">
              <span className="text-rose-800 font-bold block mb-1">GoFood</span>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.channelBreakdown['GoFood'] || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="p-2.5 bg-orange-50 border border-orange-200 rounded-2xl">
              <span className="text-orange-800 font-bold block mb-1">ShopeeFood</span>
              <div className="font-black text-gray-900 text-sm">
                Rp {(metrics.channelBreakdown['ShopeeFood'] || 0).toLocaleString('id-ID')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* View Switcher Tabs: TRANSACTIONS LIST vs ITEM BREAKDOWN */}
      <div className="flex items-center gap-2 p-1.5 bg-gray-200/70 rounded-2xl w-fit">
        <button
          onClick={() => setViewTab('transactions')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            viewTab === 'transactions'
              ? 'bg-white text-gray-900 shadow-xs'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Receipt className="w-3.5 h-3.5 text-amber-600" />
          <span>Daftar Transaksi ({filteredOrders.length})</span>
        </button>

        <button
          onClick={() => setViewTab('item-breakdown')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            viewTab === 'item-breakdown'
              ? 'bg-white text-gray-900 shadow-xs'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
          <span>Breakdown Item Terjual ({itemBreakdown.length} Menu)</span>
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                viewTab === 'transactions'
                  ? 'Cari nomor meja (cth: Meja 4), ID pesanan, pelanggan, kasir, atau menu...'
                  : 'Cari nama menu dalam breakdown item...'
              }
              value={viewTab === 'transactions' ? searchQuery : itemSearchQuery}
              onChange={(e) => {
                if (viewTab === 'transactions') {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                } else {
                  setItemSearchQuery(e.target.value);
                }
              }}
              className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-2xl focus:outline-hidden focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-2xs"
            />
            {(viewTab === 'transactions' ? searchQuery : itemSearchQuery) && (
              <button
                onClick={() => {
                  if (viewTab === 'transactions') setSearchQuery('');
                  else setItemSearchQuery('');
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Date Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {[
              { id: 'all', label: 'Semua Waktu' },
              { id: 'today', label: 'Hari Ini' },
              { id: '7days', label: '7 Hari' },
              { id: '30days', label: '30 Hari' },
              { id: 'custom', label: 'Kustom' }
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setDatePreset(p.id as DatePreset);
                  setCurrentPage(1);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  datePreset === p.id
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Date Range */}
        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3 bg-amber-50/50 border border-amber-200 rounded-2xl text-xs">
            <span className="font-bold text-amber-900">Rentang Tanggal:</span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => {
                  setCustomStartDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-gray-500">s/d</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => {
                  setCustomEndDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
        )}

        {/* Sub-Filters for Transactions Tab */}
        {viewTab === 'transactions' && (
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-gray-100 text-xs">
            {/* Status Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-gray-400 font-medium">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StatusFilter);
                  setCurrentPage(1);
                }}
                className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500 cursor-pointer"
              >
                <option value="all">Semua Status</option>
                <option value="Completed">Selesai (Completed)</option>
                <option value="Ready">Siap Saji (Ready)</option>
                <option value="Cooking">Dimasak (Cooking)</option>
                <option value="Pending">Menunggu (Pending)</option>
                <option value="Void">Dibatalkan (Void)</option>
              </select>
            </div>

            {/* Channel Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-gray-400 font-medium">Saluran:</span>
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as TypeFilter);
                  setCurrentPage(1);
                }}
                className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500 cursor-pointer"
              >
                <option value="all">Semua Saluran</option>
                <option value="Walk-in">Walk-in / Dine-in</option>
                <option value="GrabFood">GrabFood</option>
                <option value="GoFood">GoFood</option>
                <option value="ShopeeFood">ShopeeFood</option>
                <option value="Pre-Order">Pre-Order</option>
              </select>
            </div>

            {/* Payment Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-gray-400 font-medium">Bayar:</span>
              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value as PaymentFilter);
                  setCurrentPage(1);
                }}
                className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500 cursor-pointer"
              >
                <option value="all">Semua Metode</option>
                <option value="Cash">Tunai (Cash)</option>
                <option value="QRIS">QRIS Digital</option>
                <option value="Split">Split Pay</option>
                <option value="Ojol-Pay">Ojol-Pay</option>
              </select>
            </div>

            {/* Sort Sorter */}
            <div className="flex items-center gap-1.5 ml-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-gray-400 font-medium">Urutkan:</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SortBy);
                  setCurrentPage(1);
                }}
                className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500 cursor-pointer"
              >
                <option value="newest">Terbaru</option>
                <option value="oldest">Terlama</option>
                <option value="amount-high">Nominal Tertinggi</option>
                <option value="amount-low">Nominal Terendah</option>
              </select>
            </div>
          </div>
        )}

        {/* Sub-Filters for Item Breakdown Tab */}
        {viewTab === 'item-breakdown' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-gray-100 text-xs">
            <div className="text-gray-500">
              Menampilkan rincian performa dan opsi kustomisasi untuk <span className="font-bold text-gray-900">{itemBreakdown.length}</span> jenis menu.
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-gray-400 font-medium">Urutkan Item:</span>
              <select
                value={itemSortBy}
                onChange={(e) => setItemSortBy(e.target.value as ItemSortBy)}
                className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500 cursor-pointer"
              >
                <option value="revenue">Total Omset (Tertinggi)</option>
                <option value="quantity">Kuantitas Terjual (Terlaris)</option>
                <option value="name">Nama Menu (A-Z)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: TRANSACTIONS LIST VIEW */}
      {viewTab === 'transactions' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4 w-10"></th>
                  <th className="py-3.5 px-4">Order ID & Saluran</th>
                  <th className="py-3.5 px-4">Waktu Transaksi</th>
                  <th className="py-3.5 px-4">Pelanggan / Kasir</th>
                  <th className="py-3.5 px-4">Item Dipesan</th>
                  <th className="py-3.5 px-4">Metode Bayar</th>
                  <th className="py-3.5 px-4 text-right">Total Revenue</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedOrders.map((order) => {
                  const dateObj = new Date(order.createdAt);
                  const dateText = dateObj.toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  });
                  const timeText = dateObj.toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit'
                  });

                  const totalItemsCount = order.items.reduce((sum, it) => sum + (it.quantity || 1), 0);
                  const isExpanded = expandedOrderId === order.id;

                  return (
                    <React.Fragment key={order.id}>
                      <tr
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                        className={`hover:bg-amber-50/40 transition-colors cursor-pointer ${
                          isExpanded ? 'bg-amber-50/30 font-medium' : ''
                        } ${
                          order.status === 'Void' ? 'opacity-60 bg-gray-50/50' : ''
                        }`}
                      >
                        {/* Expand Button for Item Breakdown */}
                        <td className="py-3.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedOrderId(isExpanded ? null : order.id);
                            }}
                            title="Buka / Tutup Rincian Item & Status Pembayaran"
                            className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>

                        {/* Order ID & Type */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-gray-900">{order.id}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyId(order.id);
                              }}
                              title="Salin ID Pesanan"
                              className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                            >
                              {copiedId === order.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <div className="mt-1">{getTypeBadge(order.type)}</div>
                        </td>

                        {/* Timestamp */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-800">{timeText}</div>
                          <div className="text-[11px] text-gray-400">{dateText}</div>
                        </td>

                        {/* Customer & Staff */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-900 truncate max-w-[140px]">
                            {order.customerName || 'Tamu Pelanggan'}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {order.staffName ? `Kasir: ${order.staffName}` : 'Self-Order'}
                          </div>
                        </td>

                        {/* Items summary */}
                        <td className="py-3.5 px-4">
                          <div
                            className="text-gray-700 font-medium truncate max-w-[200px]"
                            title={order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                          >
                            {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            Total {totalItemsCount} cup/item
                          </div>
                        </td>

                        {/* Payment Method */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-800 flex items-center gap-1">
                            {order.paymentMethod === 'Cash' && (
                              <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                            {order.paymentMethod === 'QRIS' && (
                              <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                            )}
                            <span>{order.paymentMethod}</span>
                          </div>
                          {order.discount > 0 && (
                            <div className="text-[10px] text-rose-600 font-medium">
                              Disc: -Rp {(order.discount || 0).toLocaleString('id-ID')}
                            </div>
                          )}
                        </td>

                        {/* Grand Total Revenue */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="font-black text-gray-900 text-sm">
                            Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-4 text-center">
                          {getStatusBadge(order.status)}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedOrder(order);
                              }}
                              title="Lihat Rincian Pesanan & Item Breakdown"
                              className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setReceiptOrder(order);
                              }}
                              title="Cetak Struk Thermal"
                              className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable In-Line Item Breakdown & Payment Status */}
                      {isExpanded && (
                        <tr className="bg-amber-50/20">
                          <td colSpan={9} className="p-4 pl-12">
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-2xs space-y-3 cursor-default"
                            >
                              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                <span className="font-bold text-gray-900 text-xs flex items-center gap-1.5">
                                  <CupSoda className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Rincian Item Dipesan & Status Pembayaran - #{order.id}</span>
                                </span>
                                <span className="text-[11px] text-gray-400">
                                  {order.items.length} jenis item ({totalItemsCount} total cup)
                                </span>
                              </div>

                              <div className="divide-y divide-gray-100">
                                {order.items.map((item, itIdx) => (
                                  <div
                                    key={itIdx}
                                    className="py-2.5 flex items-start justify-between text-xs"
                                  >
                                    <div>
                                      <div className="font-bold text-gray-900">
                                        {item.quantity}x {item.name}
                                      </div>
                                      <div className="flex flex-wrap gap-1 text-[10px] text-gray-500 mt-1">
                                        {item.size && (
                                          <span className="bg-gray-100 px-1.5 py-0.5 rounded-md font-medium">
                                            Size: {item.size.name}
                                          </span>
                                        )}
                                        {item.iceLevel && (
                                          <span className="bg-gray-100 px-1.5 py-0.5 rounded-md font-medium">
                                            Es: {item.iceLevel.name}
                                          </span>
                                        )}
                                        {item.sugarLevel && (
                                          <span className="bg-gray-100 px-1.5 py-0.5 rounded-md font-medium">
                                            Gula: {item.sugarLevel.name}
                                          </span>
                                        )}
                                        {item.selectedToppings?.map((t, tIdx) => (
                                          <span
                                            key={tIdx}
                                            className="bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded-md font-medium"
                                          >
                                            +{t.name}
                                          </span>
                                        ))}
                                      </div>
                                      {item.notes && (
                                        <div className="text-[11px] text-amber-700 italic mt-1 bg-amber-50/60 px-2 py-0.5 rounded-md w-fit">
                                          Catatan: "{item.notes}"
                                        </div>
                                      )}
                                    </div>

                                    <div className="text-right whitespace-nowrap font-bold text-gray-800">
                                      <div>
                                        Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                                      </div>
                                      <div className="text-[10px] text-gray-400 font-normal">
                                        @ Rp {(item.price || 0).toLocaleString('id-ID')}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>

                              {/* Payment Status & Financial Breakdown */}
                              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-gray-700">Status Pembayaran:</span>
                                    <span className="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md text-[11px]">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Lunas ({order.paymentMethod})</span>
                                    </span>
                                  </div>
                                  {order.paymentMethod === 'Cash' && (
                                    <div className="text-[11px] text-gray-500">
                                      Uang Diterima: Rp {(order.cashTendered || order.grandTotal || 0).toLocaleString('id-ID')} • Kembalian: Rp {(order.change || 0).toLocaleString('id-ID')}
                                    </div>
                                  )}
                                  <div className="text-[11px] text-gray-400">
                                    Subtotal: Rp {(order.subtotal || order.grandTotal || 0).toLocaleString('id-ID')}
                                    {order.discount > 0 && ` • Diskon: -Rp ${order.discount.toLocaleString('id-ID')}`}
                                    {order.tax > 0 && ` • PB1: Rp ${order.tax.toLocaleString('id-ID')}`}
                                  </div>
                                </div>

                                <div className="text-right sm:border-l sm:border-gray-200 sm:pl-4">
                                  <span className="text-[10px] text-gray-400 uppercase font-bold block">Total Transaksi</span>
                                  <span className="text-base font-black text-amber-600">
                                    Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden divide-y divide-gray-100">
            {paginatedOrders.map((order) => {
              const dateObj = new Date(order.createdAt);
              const dateText = dateObj.toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short'
              });
              const timeText = dateObj.toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit'
              });
              const isExpanded = expandedOrderId === order.id;

              return (
                <div
                  key={order.id}
                  onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                  className={`p-4 space-y-3 cursor-pointer transition-all ${
                    isExpanded ? 'bg-amber-50/30 ring-1 ring-amber-200' : 'bg-white hover:bg-amber-50/15'
                  } ${
                    order.status === 'Void' ? 'opacity-60 bg-gray-50/60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-gray-900 text-xs">#{order.id}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyId(order.id);
                          }}
                          className="text-gray-400 hover:text-gray-600 cursor-pointer p-0.5"
                          title="Salin ID Pesanan"
                        >
                          {copiedId === order.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {dateText}, {timeText}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {getTypeBadge(order.type)}
                      {getStatusBadge(order.status)}
                    </div>
                  </div>

                  <div className="text-xs">
                    <div className="font-bold text-gray-900">
                      {order.customerName || 'Tamu Pelanggan'}
                    </div>
                    <div className="text-gray-500 text-[11px] mt-0.5 truncate">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </div>
                  </div>

                  {/* Mobile Expandable Item Breakdown & Payment Status */}
                  {isExpanded && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="p-3 bg-white rounded-2xl space-y-3 border border-amber-200/80 shadow-2xs text-xs cursor-default"
                    >
                      <div className="font-bold text-gray-800 text-[11px] uppercase tracking-wider flex items-center justify-between">
                        <span>Rincian Item Dipesan:</span>
                        <span className="text-gray-400 font-normal">{order.items.length} Menu</span>
                      </div>
                      <div className="space-y-2 divide-y divide-gray-100">
                        {order.items.map((item, iIdx) => (
                          <div key={iIdx} className="pt-1.5 first:pt-0 flex justify-between items-start text-[11px]">
                            <div>
                              <span className="font-bold text-gray-900">{item.quantity}x {item.name}</span>
                              <div className="text-[10px] text-gray-500 mt-0.5">
                                {item.size?.name && `${item.size.name}`}
                                {item.iceLevel?.name && ` • Ice: ${item.iceLevel.name}`}
                                {item.sugarLevel?.name && ` • Gula: ${item.sugarLevel.name}`}
                              </div>
                            </div>
                            <span className="font-bold text-gray-800 shrink-0 pl-2">
                              Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Payment Status in Mobile Breakdown */}
                      <div className="pt-2 border-t border-gray-100 space-y-1 text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500">Status Pembayaran:</span>
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Lunas ({order.paymentMethod})
                          </span>
                        </div>
                        {order.paymentMethod === 'Cash' && (
                          <div className="flex justify-between text-gray-500">
                            <span>Uang Diterima / Kembali:</span>
                            <span className="font-medium text-gray-800">
                              Rp {(order.cashTendered || order.grandTotal || 0).toLocaleString('id-ID')} / Rp {(order.change || 0).toLocaleString('id-ID')}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-gray-500">
                          <span>Subtotal:</span>
                          <span className="font-medium text-gray-800">
                            Rp {(order.subtotal || order.grandTotal || 0).toLocaleString('id-ID')}
                          </span>
                        </div>
                        {order.discount > 0 && (
                          <div className="flex justify-between text-rose-600">
                            <span>Diskon:</span>
                            <span className="font-medium">-Rp {order.discount.toLocaleString('id-ID')}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                    <div>
                      <span className="text-gray-400 text-[10px] uppercase block">Total Bayar</span>
                      <span className="font-black text-gray-900 text-sm">
                        Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                      </span>
                      <span className="text-[10px] text-gray-500 ml-1">({order.paymentMethod})</span>
                    </div>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>Item</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detail</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setReceiptOrder(order)}
                        className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Empty State */}
          {filteredOrders.length === 0 && (
            <div className="py-12 px-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-3">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-gray-800 text-sm">Tidak ada pesanan yang sesuai</h3>
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Coba sesuaikan kata kunci pencarian, rentang tanggal, atau hapus filter status untuk melihat riwayat pesanan.
              </p>
              {(searchQuery ||
                statusFilter !== 'all' ||
                typeFilter !== 'all' ||
                paymentFilter !== 'all' ||
                datePreset !== 'all') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setTypeFilter('all');
                    setPaymentFilter('all');
                    setDatePreset('all');
                    setCurrentPage(1);
                  }}
                  className="mt-3 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Reset Semua Filter
                </button>
              )}
            </div>
          )}

          {/* Pagination */}
          {filteredOrders.length > 0 && (
            <div className="p-4 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="text-gray-500">
                Menampilkan{' '}
                <span className="font-bold text-gray-800">{(currentPage - 1) * itemsPerPage + 1}</span> -{' '}
                <span className="font-bold text-gray-800">
                  {Math.min(currentPage * itemsPerPage, filteredOrders.length)}
                </span>{' '}
                dari <span className="font-bold text-gray-800">{filteredOrders.length}</span> pesanan
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 font-bold bg-white text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 cursor-pointer"
                >
                  Sebelumnya
                </button>

                <div className="px-3 py-1.5 font-bold text-gray-700">
                  Hal {currentPage} / {totalPages}
                </div>

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 font-bold bg-white text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 cursor-pointer"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AGGREGATED ITEM BREAKDOWN VIEW */}
      {viewTab === 'item-breakdown' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-gray-100 bg-amber-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-gray-900 text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-600" />
                <span>Rincian Penjualan per Menu & Opsi (Item Breakdown)</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Analisis mendalam item terjual, kontribusi revenue, serta preferensi ukuran, es, gula, dan topping pelanggan.
              </p>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-gray-400 font-medium block">Total Omset Produk</span>
              <span className="text-lg font-black text-amber-600">
                Rp {(metrics.totalRevenue || 0).toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          {/* Item Breakdown Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Nama Item Menu</th>
                  <th className="py-3.5 px-4 text-center">Kuantitas Terjual</th>
                  <th className="py-3.5 px-4 text-right">Rata-rata Harga</th>
                  <th className="py-3.5 px-4 text-right">Total Revenue</th>
                  <th className="py-3.5 px-4 w-40">Kontribusi Omset</th>
                  <th className="py-3.5 px-4">Breakdown Preferensi (Opsi & Topping)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {itemBreakdown.map((item, idx) => {
                  const percentNum = parseFloat(item.percentOfRevenue) || 0;

                  return (
                    <tr key={item.name} className="hover:bg-amber-50/30 transition-colors">
                      {/* Rank Index */}
                      <td className="py-3.5 px-4 text-center font-bold text-gray-400">
                        #{idx + 1}
                      </td>

                      {/* Item Name & Orders count */}
                      <td className="py-3.5 px-4">
                        <div className="font-black text-gray-900 text-sm">{item.name}</div>
                        <div className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                          <span>Ada di {item.orderCount} transaksi</span>
                        </div>
                      </td>

                      {/* Total Qty */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 font-black text-xs border border-amber-200/60">
                          {item.totalQty} Cup
                        </span>
                      </td>

                      {/* Avg Price */}
                      <td className="py-3.5 px-4 text-right font-semibold text-gray-700">
                        Rp {item.avgPrice.toLocaleString('id-ID')}
                      </td>

                      {/* Total Revenue */}
                      <td className="py-3.5 px-4 text-right font-black text-gray-900 text-sm">
                        Rp {item.totalRevenue.toLocaleString('id-ID')}
                      </td>

                      {/* Revenue Contribution Bar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 mb-1">
                          <span>{item.percentOfRevenue}%</span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, percentNum)}%` }}
                          />
                        </div>
                      </td>

                      {/* Modifiers breakdown */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 text-[11px]">
                          {/* Sizes */}
                          {Object.keys(item.sizes).length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-gray-400 text-[10px] uppercase font-bold">Ukuran:</span>
                              {Object.entries(item.sizes).map(([sz, count]) => (
                                <span key={sz} className="px-1.5 py-0.5 bg-gray-100 rounded-md text-gray-700 font-medium">
                                  {sz} ({count})
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Ice Levels */}
                          {Object.keys(item.iceLevels).length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-gray-400 text-[10px] uppercase font-bold">Es:</span>
                              {Object.entries(item.iceLevels).map(([ice, count]) => (
                                <span key={ice} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded-md font-medium">
                                  {ice} ({count})
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Sugar Levels */}
                          {Object.keys(item.sugarLevels).length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-gray-400 text-[10px] uppercase font-bold">Gula:</span>
                              {Object.entries(item.sugarLevels).map(([sug, count]) => (
                                <span key={sug} className="px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded-md font-medium">
                                  {sug} ({count})
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Toppings */}
                          {Object.keys(item.toppings).length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-gray-400 text-[10px] uppercase font-bold">Topping:</span>
                              {Object.entries(item.toppings).map(([top, count]) => (
                                <span key={top} className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded-md font-medium">
                                  +{top} ({count})
                                </span>
                              ))}
                            </div>
                          )}

                          {Object.keys(item.sizes).length === 0 &&
                            Object.keys(item.iceLevels).length === 0 &&
                            Object.keys(item.sugarLevels).length === 0 &&
                            Object.keys(item.toppings).length === 0 && (
                              <span className="text-gray-400 italic">Standar (Tanpa kustomisasi)</span>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Empty state for item breakdown */}
          {itemBreakdown.length === 0 && (
            <div className="py-12 px-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-3">
                <CupSoda className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-gray-800 text-sm">Tidak ada data breakdown menu</h3>
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Belum ada pesanan valid pada rentang waktu terpilih untuk merinci penjualan menu.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ORDER DETAILS MODAL (With full modifier breakdown & thermal receipt) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100 flex flex-col">
            {/* Modal Header */}
            <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/40">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-mono font-black text-gray-900 text-lg">
                    #{selectedOrder.id}
                  </h3>
                  {getStatusBadge(selectedOrder.status)}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {new Date(selectedOrder.createdAt).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })},{' '}
                  {new Date(selectedOrder.createdAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>

              <button
                onClick={() => setSelectedOrder(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 text-xs">
              {/* Void Notice if voided */}
              {selectedOrder.status === 'Void' && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>Pesanan Dibatalkan (Void)</span>
                  </div>
                  <p className="text-xs text-rose-700 pl-5">
                    Alasan: {selectedOrder.voidReason || 'Tidak dicantumkan alasan pembatalan.'}
                  </p>
                </div>
              )}

              {/* Order Info Card */}
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-gray-50 rounded-2xl">
                <div>
                  <span className="text-gray-400 text-[10px] uppercase font-bold block">Pelanggan</span>
                  <span className="font-bold text-gray-900 text-sm">
                    {selectedOrder.customerName || 'Tamu Walk-in'}
                  </span>
                  {selectedOrder.customerWA && (
                    <div className="text-gray-500 mt-0.5">{selectedOrder.customerWA}</div>
                  )}
                  {selectedOrder.tableNumber && (
                    <div className="text-amber-700 font-bold text-[11px] mt-0.5">
                      Meja: {selectedOrder.tableNumber}
                    </div>
                  )}
                </div>
                <div>
                  <span className="text-gray-400 text-[10px] uppercase font-bold block">Kasir / Saluran</span>
                  <span className="font-bold text-gray-900 text-sm">
                    {selectedOrder.staffName || 'Kasir Utama'}
                  </span>
                  <div className="text-gray-500 mt-0.5 flex items-center gap-1">
                    {getTypeBadge(selectedOrder.type)}
                  </div>
                </div>
              </div>

              {/* Items Breakdown in Detail Modal */}
              <div>
                <h4 className="font-bold text-gray-900 uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
                  <CupSoda className="w-3.5 h-3.5 text-amber-600" />
                  <span>Rincian Item Dipesan (Item Breakdown)</span>
                </h4>
                <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                  {selectedOrder.items.map((it, idx) => (
                    <div key={idx} className="p-3 bg-white flex justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-gray-900">
                          {it.quantity}x {it.name}
                        </div>
                        {/* Modifiers: Size, Ice, Sugar, Toppings */}
                        <div className="flex flex-wrap gap-1 text-[10px] text-gray-500 mt-1">
                          {it.size && (
                            <span className="bg-gray-100 px-1.5 py-0.5 rounded-md font-medium">
                              Ukuran: {it.size.name}
                            </span>
                          )}
                          {it.iceLevel && (
                            <span className="bg-gray-100 px-1.5 py-0.5 rounded-md font-medium">
                              Ice: {it.iceLevel.name}
                            </span>
                          )}
                          {it.sugarLevel && (
                            <span className="bg-gray-100 px-1.5 py-0.5 rounded-md font-medium">
                              Gula: {it.sugarLevel.name}
                            </span>
                          )}
                          {it.selectedToppings?.map((top, tIdx) => (
                            <span key={tIdx} className="bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded-md font-medium">
                              +{top.name}
                            </span>
                          ))}
                        </div>
                        {it.notes && (
                          <div className="text-[11px] text-amber-700 italic mt-1 bg-amber-50/80 px-2 py-0.5 rounded-md">
                            Catatan: "{it.notes}"
                          </div>
                        )}
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <div className="font-bold text-gray-800">
                          Rp {((it.price || 0) * (it.quantity || 1)).toLocaleString('id-ID')}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          @ Rp {(it.price || 0).toLocaleString('id-ID')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Calculation Breakdown */}
              <div className="space-y-1.5 p-3.5 bg-gray-50 rounded-2xl">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>
                    Rp {(selectedOrder.subtotal || selectedOrder.grandTotal || 0).toLocaleString('id-ID')}
                  </span>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>
                      Diskon Promosi {selectedOrder.voucherCode ? `(${selectedOrder.voucherCode})` : ''}
                    </span>
                    <span>-Rp {(selectedOrder.discount || 0).toLocaleString('id-ID')}</span>
                  </div>
                )}
                {selectedOrder.tax > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Pajak (PB1 / PPN)</span>
                    <span>Rp {(selectedOrder.tax || 0).toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-900 font-black text-sm pt-2 border-t border-gray-200">
                  <span>Total Bayar (Grand Total)</span>
                  <span className="text-amber-600">
                    Rp {(selectedOrder.grandTotal || 0).toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between text-gray-500 text-[11px] pt-1">
                  <span>Metode Pembayaran</span>
                  <span className="font-bold text-gray-800">{selectedOrder.paymentMethod}</span>
                </div>
                {selectedOrder.paymentMethod === 'Cash' && selectedOrder.cashTendered && (
                  <>
                    <div className="flex justify-between text-gray-500 text-[11px]">
                      <span>Uang Diterima</span>
                      <span>Rp {(selectedOrder.cashTendered || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between text-gray-500 text-[11px]">
                      <span>Kembalian</span>
                      <span className="font-bold text-emerald-600">
                        Rp {(selectedOrder.change || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-2">
              {selectedOrder.status !== 'Void' ? (
                <button
                  onClick={() => handleVoidOrder(selectedOrder)}
                  className="px-3.5 py-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-rose-200 font-bold text-xs transition-colors cursor-pointer"
                >
                  Void Pesanan Ini
                </button>
              ) : (
                <div className="text-[11px] text-rose-600 font-bold">Status: Void</div>
              )}

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setReceiptOrder(selectedOrder);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Struk</span>
                </button>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Thermal Receipt Modal Trigger */}
      {receiptOrder && (
        <ThermalReceiptModal
          order={receiptOrder}
          settings={settings}
          onClose={() => setReceiptOrder(null)}
          defaultMode="customer"
        />
      )}
    </div>
  );
}

// Export named alias as well
export { OrderHistorySection as OrderHistory };
