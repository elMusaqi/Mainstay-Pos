import React, { useState, useMemo } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { Order } from '../../types';
import { updateRecord } from '../../lib/db';
import {
  Check,
  Printer,
  FileText,
  Phone,
  Share2,
  X,
  AlertTriangle,
  Clock,
  Flame,
  CheckCircle2,
  Layers,
  Search,
  Sparkles,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  AlertCircle,
  ListTree,
  ListCollapse,
  Timer,
  Zap,
  Hourglass,
  Gauge,
  ArrowUpDown,
  Trash2,
  BellRing,
  Undo2,
  Tag,
  ShoppingBag
} from 'lucide-react';
import KitchenStatusFilter, { KitchenStatus } from './KitchenStatusFilter';
import TimeSinceOrderBadge from './TimeSinceOrderBadge';
import OrderVisualTimer from './OrderVisualTimer';
import ClearCompletedOrdersModal from './ClearCompletedOrdersModal';
import OrderTagBadge from './OrderTagBadge';
import OrderTagEditorModal from './OrderTagEditorModal';
import { logStaffActivity, formatProcessingDuration } from '../../lib/activityLogger';

interface KitchenWorkflowTabProps {
  statusFilter: KitchenStatus;
  onStatusFilterChange: (status: KitchenStatus) => void;
  onPrint: (order: Order, mode: 'customer' | 'kitchen') => void;
  highlightedOrderId?: string | null;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

export default function KitchenWorkflowTab({
  statusFilter,
  onStatusFilterChange,
  onPrint,
  highlightedOrderId,
  isFullScreen = false,
  onToggleFullScreen
}: KitchenWorkflowTabProps) {
  const { orders } = useDataStore();
  const { showToast, settings, currentUser } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [voidOrder, setVoidOrder] = useState<Order | null>(null);
  const [sortByWaitTime, setSortByWaitTime] = useState<'oldest' | 'newest'>('oldest');
  const [showClearCompletedModal, setShowClearCompletedModal] = useState(false);
  const [editingTagsOrder, setEditingTagsOrder] = useState<Order | null>(null);
  const [tagFilter, setTagFilter] = useState<string>('ALL');

  // Tag counts across active orders
  const tagCounts = useMemo(() => {
    const activeOrders = orders.filter(o => o.status === 'Pending' || o.status === 'Cooking' || o.status === 'Ready');
    let urgent = 0;
    let takeaway = 0;
    let vip = 0;
    let hasAnyTag = 0;

    activeOrders.forEach(o => {
      if (o.tags && o.tags.length > 0) {
        hasAnyTag++;
        if (o.tags.some(t => t.toLowerCase() === 'urgent' || t.toLowerCase() === 'prioritas')) urgent++;
        if (o.tags.some(t => t.toLowerCase() === 'takeaway' || t.toLowerCase() === 'bungkus')) takeaway++;
        if (o.tags.some(t => t.toLowerCase() === 'vip')) vip++;
      }
    });

    return { urgent, takeaway, vip, hasAnyTag };
  }, [orders]);

  // Service Speed Statistics across Active Orders
  const speedStats = useMemo(() => {
    const activeOrders = orders.filter(o => o.status === 'Pending' || o.status === 'Cooking' || o.status === 'Ready');
    const now = Date.now();
    let totalMinutes = 0;
    let fastCount = 0; // < 5m
    let normalCount = 0; // 5-12m
    let warningCount = 0; // 12-20m
    let criticalCount = 0; // > 20m

    activeOrders.forEach(o => {
      const minutes = Math.floor(Math.max(0, now - o.createdAt) / 60000);
      totalMinutes += minutes;
      if (minutes < 5) fastCount++;
      else if (minutes < 12) normalCount++;
      else if (minutes < 20) warningCount++;
      else criticalCount++;
    });

    const avgMinutes = activeOrders.length > 0 ? (totalMinutes / activeOrders.length).toFixed(1) : '0';
    return {
      activeCount: activeOrders.length,
      avgMinutes,
      fastCount,
      normalCount,
      warningCount,
      criticalCount
    };
  }, [orders]);

  // Per-card dropdown / expanded section state
  // In kitchen workflow, active orders (Pending & Cooking) default to expanded so staff can immediately see what to prepare.
  // Completed orders default to collapsed.
  const [itemsExpandedState, setItemsExpandedState] = useState<Record<string, boolean>>({});

  const isCardItemsExpanded = (order: Order) => {
    if (itemsExpandedState[order.id] !== undefined) {
      return itemsExpandedState[order.id];
    }
    // Default: Pending, Cooking, and Ready are expanded; Completed are collapsed
    return order.status !== 'Completed';
  };

  const toggleCardItemsExpanded = (orderId: string, currentStatus: string) => {
    setItemsExpandedState(prev => {
      const isCurrentlyExpanded = prev[orderId] !== undefined ? prev[orderId] : (currentStatus !== 'Completed');
      return {
        ...prev,
        [orderId]: !isCurrentlyExpanded
      };
    });
  };

  const setAllItemsExpanded = (expand: boolean) => {
    const newState: Record<string, boolean> = {};
    filteredOrders.forEach(o => {
      newState[o.id] = expand;
    });
    setItemsExpandedState(newState);
  };

  // Status counts
  const counts = useMemo(() => {
    const pending = orders.filter(o => o.status === 'Pending').length;
    const preparing = orders.filter(o => o.status === 'Cooking').length;
    const ready = orders.filter(o => o.status === 'Ready').length;
    const completed = orders.filter(o => o.status === 'Completed').length;
    const allActive = pending + preparing + ready;
    const all = orders.filter(o => o.status !== 'Void').length;
    return { allActive, pending, preparing, ready, completed, all };
  }, [orders]);

  // Filtered & Sorted orders
  const filteredOrders = useMemo(() => {
    let result = orders.filter(o => o.status !== 'Void');

    // Filter by status
    if (statusFilter === 'AllActive') {
      result = result.filter(o => o.status === 'Pending' || o.status === 'Cooking' || o.status === 'Ready');
      result.sort((a, b) => {
        const priority = (s: string) => (s === 'Pending' ? 1 : s === 'Cooking' ? 2 : 3);
        const pDiff = priority(a.status) - priority(b.status);
        if (pDiff !== 0) return pDiff;
        return sortByWaitTime === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt;
      });
    } else if (statusFilter === 'Pending') {
      result = result.filter(o => o.status === 'Pending');
      result.sort((a, b) => (sortByWaitTime === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt));
    } else if (statusFilter === 'Preparing') {
      result = result.filter(o => o.status === 'Cooking');
      result.sort((a, b) => (sortByWaitTime === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt));
    } else if (statusFilter === 'Ready') {
      result = result.filter(o => o.status === 'Ready');
      result.sort((a, b) => (sortByWaitTime === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt));
    } else if (statusFilter === 'Completed') {
      result = result.filter(o => o.status === 'Completed');
      // Newest completed first
      result.sort((a, b) => b.createdAt - a.createdAt);
    } else {
      // 'All': Show active (Pending + Cooking + Ready), followed by recently completed
      result.sort((a, b) => {
        const orderPriority = (status: string) => {
          if (status === 'Pending') return 1;
          if (status === 'Cooking') return 2;
          if (status === 'Ready') return 3;
          return 4;
        };
        const pDiff = orderPriority(a.status) - orderPriority(b.status);
        if (pDiff !== 0) return pDiff;
        return sortByWaitTime === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt;
      });
    }

    // Filter by tag
    if (tagFilter === 'Urgent') {
      result = result.filter(o => o.tags?.some(t => t.toLowerCase() === 'urgent' || t.toLowerCase() === 'prioritas'));
    } else if (tagFilter === 'Takeaway') {
      result = result.filter(o => o.tags?.some(t => t.toLowerCase() === 'takeaway' || t.toLowerCase() === 'bungkus'));
    } else if (tagFilter === 'VIP') {
      result = result.filter(o => o.tags?.some(t => t.toLowerCase() === 'vip'));
    } else if (tagFilter === 'HasTags') {
      result = result.filter(o => o.tags && o.tags.length > 0);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(o => {
        const matchId = o.id.toLowerCase().includes(q);
        const matchCustomer = o.customerName?.toLowerCase().includes(q);
        const matchWa = o.customerWA?.toLowerCase().includes(q);
        const matchTable = o.tableNumber?.toLowerCase().includes(q);
        const matchItems = o.items.some(i => i.name.toLowerCase().includes(q));
        const matchTags = o.tags?.some(t => t.toLowerCase().includes(q));
        return matchId || matchCustomer || matchWa || matchTable || matchItems || matchTags;
      });
    }

    return result;
  }, [orders, statusFilter, tagFilter, searchQuery, sortByWaitTime]);

  // Handlers for order state progression
  const handleAcceptCooking = async (orderId: string) => {
    try {
      await updateRecord<Order>('orders', orderId, {
        status: 'Cooking',
        cookingAt: Date.now()
      });
      showToast(`Pesanan #${orderId} dipindahkan ke dapur (Dimasak)`);
    } catch (err: any) {
      alert('Gagal memperbarui status pesanan: ' + err.message);
    }
  };

  const handleMarkReady = async (orderId: string) => {
    try {
      await updateRecord<Order>('orders', orderId, {
        status: 'Ready',
        readyAt: Date.now()
      });
      showToast(`Pesanan #${orderId} Siap Saji! Siap diserahkan atau diambil.`);
    } catch (err: any) {
      alert('Gagal memperbarui status pesanan: ' + err.message);
    }
  };

  const handleBackToCooking = async (orderId: string) => {
    try {
      await updateRecord<Order>('orders', orderId, { status: 'Cooking' });
      showToast(`Pesanan #${orderId} dikembalikan ke status Dimasak`);
    } catch (err: any) {
      alert('Gagal memperbarui status pesanan: ' + err.message);
    }
  };

  const handleRemoveTag = async (order: Order, tagToRemove: string) => {
    try {
      const updated = (order.tags || []).filter(t => t !== tagToRemove);
      await updateRecord('orders', order.id, { tags: updated });
      showToast(`Tag "${tagToRemove}" dilepas dari #${order.id}`);
    } catch (err: any) {
      alert('Gagal menghapus tag: ' + (err?.message || 'Error'));
    }
  };

  const handleCompleteOrder = async (orderId: string) => {
    try {
      const targetOrder = orders.find(o => o.id === orderId);
      const completedAt = Date.now();
      const createdAt = targetOrder?.createdAt || (completedAt - 600000);
      const diffMinutes = Math.max(0.5, Math.round(((completedAt - createdAt) / 60000) * 10) / 10);
      const staffUser = currentUser === 'owner' ? { id: 'owner', name: 'Owner' } : currentUser;
      const staffId = staffUser ? staffUser.id : (targetOrder?.staffId || 'staff');
      const staffName = staffUser ? (staffUser.name || 'Staff') : (targetOrder?.staffName || 'Staff');

      await updateRecord<Order>('orders', orderId, {
        status: 'Completed',
        completedAt,
        processingTimeMinutes: diffMinutes,
        completedByStaffId: staffId,
        completedByStaffName: staffName
      });

      logStaffActivity({
        staffId,
        staffName,
        role: 'Barista / Kitchen',
        type: 'order_completed',
        orderId: orderId,
        processingTimeMinutes: diffMinutes,
        details: `Menyelesaikan pesanan #${orderId} dalam ${formatProcessingDuration(diffMinutes)}`
      });

      showToast(`Pesanan #${orderId} selesai diserahkan ke pelanggan! (${formatProcessingDuration(diffMinutes)})`);
    } catch (err: any) {
      alert('Gagal menyelesaikan pesanan: ' + err.message);
    }
  };

  const handleWhatsAppCheck = (order: Order) => {
    const phone = order.customerWA ? order.customerWA.replace(/\D/g, '') : '';
    const formattedPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;
    const msg = encodeURIComponent(
      `Halo Kak ${order.customerName || ''}, pesanan Mainstay Drink Anda dengan No. Order *${order.id}* sebesar *Rp ${(order.grandTotal || 0).toLocaleString('id-ID')}* telah kami terima dan sedang diproses. Terima kasih!`
    );
    window.open(`https://api.whatsapp.com/send?phone=${formattedPhone}&text=${msg}`, '_blank');
  };

  const handleSendWaReceipt = (order: Order) => {
    const phone = order.customerWA ? order.customerWA.replace(/\D/g, '') : '';
    const formattedPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;
    const msg = encodeURIComponent(
      `Pesanan ${order.id} untuk Kak ${order.customerName || ''} sedang *DIMASAK* di dapur Mainstay Drink. Terima kasih telah memesan!`
    );
    window.open(`https://api.whatsapp.com/send?phone=${formattedPhone}&text=${msg}`, '_blank');
  };

  const handleSendWaReady = (order: Order) => {
    const phone = order.customerWA ? order.customerWA.replace(/\D/g, '') : '';
    const formattedPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;
    const tableText = order.tableNumber ? ` (Meja ${order.tableNumber})` : '';
    const msg = encodeURIComponent(
      `Halo Kak ${order.customerName || ''}! Pesanan Anda dengan No. Order *${order.id}*${tableText} sudah *SIAP SAJI / SIAP DIAMBIL*! 🥤✨\n\nSilakan ambil pesanan Anda di counter pengambilan. Selamat menikmati!`
    );
    window.open(`https://api.whatsapp.com/send?phone=${formattedPhone}&text=${msg}`, '_blank');
  };

  return (
    <div className={isFullScreen ? "space-y-3" : "space-y-4"}>
      {/* Top Filter Component */}
      <KitchenStatusFilter
        currentStatus={statusFilter}
        onStatusChange={onStatusFilterChange}
        counts={counts}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isFullScreen={isFullScreen}
        onToggleFullScreen={onToggleFullScreen}
      />

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200/80 p-12 text-center text-gray-500 shadow-2xs space-y-3">
          <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto text-gray-400">
            {statusFilter === 'AllActive' && <UtensilsCrossed className="w-7 h-7 text-amber-600" />}
            {statusFilter === 'Pending' && <Clock className="w-7 h-7 text-amber-500" />}
            {statusFilter === 'Preparing' && <Flame className="w-7 h-7 text-blue-500" />}
            {statusFilter === 'Ready' && <BellRing className="w-7 h-7 text-teal-600" />}
            {statusFilter === 'Completed' && <CheckCircle2 className="w-7 h-7 text-emerald-500" />}
            {statusFilter === 'All' && <Layers className="w-7 h-7 text-gray-400" />}
          </div>
          <div>
            <h3 className="font-bold text-gray-800 text-base">
              {statusFilter === 'AllActive' && 'Tidak ada antrean pesanan aktif saat ini'}
              {statusFilter === 'Pending' && 'Tidak ada pesanan menunggu konfirmasi'}
              {statusFilter === 'Preparing' && 'Dapur sedang bersih (tidak ada yang dimasak)'}
              {statusFilter === 'Ready' && 'Belum ada pesanan yang siap disajikan'}
              {statusFilter === 'Completed' && 'Belum ada pesanan yang selesai'}
              {statusFilter === 'All' && 'Tidak ada antrean pesanan'}
            </h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto mt-1">
              {searchQuery
                ? `Tidak ditemukan pesanan yang sesuai dengan kata kunci "${searchQuery}". Coba bersihkan pencarian.`
                : statusFilter === 'AllActive'
                ? 'Semua pesanan yang sedang menunggu, dimasak, atau siap saji akan tampil di sini.'
                : statusFilter === 'Pending'
                ? 'Pesanan baru yang masuk dari kasir atau pemesanan meja akan otomatis muncul di sini.'
                : statusFilter === 'Preparing'
                ? 'Terima pesanan di status Pending untuk mulai memasak.'
                : statusFilter === 'Ready'
                ? 'Pesanan yang telah selesai dimasak dan siap diambil pelanggan akan tampil di sini.'
                : 'Pesanan yang selesai diserahkan akan tercatat di tab ini.'}
            </p>
          </div>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              Bersihkan Filter Pencarian
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Service Speed Monitoring Dashboard Strip */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-3 shadow-2xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center font-black">
                  <Timer className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-gray-900">Pemantau Kecepatan Layanan Dapur</span>
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-200">
                      Target: &lt; 15 Menit
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 font-medium">
                    {speedStats.activeCount > 0 ? (
                      <>
                        Rata-rata waktu tunggu antrean aktif:{' '}
                        <strong className="text-amber-800 font-bold">{speedStats.avgMinutes} menit</strong>
                      </>
                    ) : (
                      'Semua pesanan aktif sudah selesai dipersiapkan'
                    )}
                  </p>
                </div>
              </div>

              {/* Sorting Priority Toggle (FIFO vs LIFO) */}
              <div className="flex items-center gap-1.5 bg-gray-100/80 p-1 rounded-xl border border-gray-200/70 text-xs">
                <span className="text-[10px] font-bold text-gray-500 px-1.5 flex items-center gap-1">
                  <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  <span>Urutkan:</span>
                </span>
                <button
                  type="button"
                  id="kitchen-sort-oldest-btn"
                  onClick={() => setSortByWaitTime('oldest')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    sortByWaitTime === 'oldest'
                      ? 'bg-white text-amber-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                  title="Prioritas Layanan (FIFO): Pesanan yang menunggu paling lama dilayani terlebih dahulu"
                >
                  ⏱️ Terlama Menunggu (FIFO)
                </button>
                <button
                  type="button"
                  id="kitchen-sort-newest-btn"
                  onClick={() => setSortByWaitTime('newest')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    sortByWaitTime === 'newest'
                      ? 'bg-white text-amber-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                  title="Pesanan terbaru masuk di urutan teratas"
                >
                  🆕 Terbaru Masuk
                </button>
              </div>
            </div>

            {/* Speed Tier Breakdown Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-gray-100 text-[11px]">
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/70 text-emerald-900">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Cepat (&lt; 5m)</span>
                </span>
                <span className="font-mono font-black text-xs">{speedStats.fastCount}</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-200/70 text-amber-900">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>Standar (5-12m)</span>
                </span>
                <span className="font-mono font-black text-xs">{speedStats.normalCount}</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-200/70 text-orange-950">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-orange-500" />
                  <span>Waspada (12-20m)</span>
                </span>
                <span className="font-mono font-black text-xs">{speedStats.warningCount}</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-rose-50/80 border border-rose-200/70 text-rose-950">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span>Terlambat (&gt; 20m)</span>
                </span>
                <span className="font-mono font-black text-xs">{speedStats.criticalCount}</span>
              </div>
            </div>

            {/* Quick Tag Filter Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-gray-100 text-xs">
              <span className="text-gray-500 font-bold flex items-center gap-1 shrink-0 text-[11px]">
                <Tag className="w-3.5 h-3.5 text-amber-600" />
                <span>Tag:</span>
              </span>
              <button
                type="button"
                onClick={() => setTagFilter('ALL')}
                className={`px-2.5 py-1 rounded-xl font-bold text-xs transition-all cursor-pointer shrink-0 ${
                  tagFilter === 'ALL'
                    ? 'bg-gray-800 text-white shadow-2xs'
                    : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                }`}
              >
                Semua Tag
              </button>
              <button
                type="button"
                onClick={() => setTagFilter('Urgent')}
                className={`px-2.5 py-1 rounded-xl font-bold text-xs transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
                  tagFilter === 'Urgent'
                    ? 'bg-rose-500 text-white shadow-2xs ring-2 ring-rose-300'
                    : 'bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200'
                }`}
              >
                <Flame className="w-3 h-3" />
                <span>Urgent</span>
                {tagCounts.urgent > 0 && (
                  <span className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                    tagFilter === 'Urgent' ? 'bg-white text-rose-800' : 'bg-rose-200 text-rose-900'
                  }`}>
                    {tagCounts.urgent}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTagFilter('Takeaway')}
                className={`px-2.5 py-1 rounded-xl font-bold text-xs transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
                  tagFilter === 'Takeaway'
                    ? 'bg-amber-500 text-white shadow-2xs ring-2 ring-amber-300'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Takeaway</span>
                {tagCounts.takeaway > 0 && (
                  <span className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                    tagFilter === 'Takeaway' ? 'bg-white text-amber-800' : 'bg-amber-200 text-amber-950'
                  }`}>
                    {tagCounts.takeaway}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTagFilter('VIP')}
                className={`px-2.5 py-1 rounded-xl font-bold text-xs transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
                  tagFilter === 'VIP'
                    ? 'bg-purple-600 text-white shadow-2xs ring-2 ring-purple-300'
                    : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>VIP</span>
                {tagCounts.vip > 0 && (
                  <span className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                    tagFilter === 'VIP' ? 'bg-white text-purple-800' : 'bg-purple-200 text-purple-900'
                  }`}>
                    {tagCounts.vip}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTagFilter('HasTags')}
                className={`px-2.5 py-1 rounded-xl font-bold text-xs transition-all cursor-pointer shrink-0 ${
                  tagFilter === 'HasTags'
                    ? 'bg-slate-700 text-white shadow-2xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Ada Tag ({tagCounts.hasAnyTag})
              </button>
            </div>
          </div>

          {/* Quick Toolbar for items visibility */}
          <div className="flex items-center justify-between px-1 text-xs text-gray-600">
            <span className="font-semibold">
              Menampilkan <strong className="text-gray-900">{filteredOrders.length}</strong> pesanan
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                id="kitchen-expand-all-btn"
                onClick={() => setAllItemsExpanded(true)}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-xl transition-colors cursor-pointer shadow-2xs"
                title="Buka daftar menu semua kartu pesanan"
              >
                <ListTree className="w-3.5 h-3.5 text-amber-700" />
                <span>Buka Semua Item</span>
              </button>
              <button
                type="button"
                id="kitchen-collapse-all-btn"
                onClick={() => setAllItemsExpanded(false)}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-xl transition-colors cursor-pointer"
                title="Ciutkan daftar menu semua kartu pesanan"
              >
                <ListCollapse className="w-3.5 h-3.5 text-gray-600" />
                <span>Ciutkan Semua</span>
              </button>

              {statusFilter === 'Completed' && counts.completed > 0 && (
                <button
                  type="button"
                  id="kitchen-clear-completed-btn"
                  onClick={() => setShowClearCompletedModal(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer shadow-2xs"
                  title="Buka dialog konfirmasi untuk membersihkan riwayat pesanan selesai"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Bersihkan Selesai ({counts.completed})</span>
                </button>
              )}
            </div>
          </div>

          <div className={`grid gap-3 sm:gap-4 ${
            isFullScreen
              ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          }`}>
            {filteredOrders.map(order => {
              const isCooking = order.status === 'Cooking';
              const isPending = order.status === 'Pending';
              const isReady = order.status === 'Ready';
              const isCompleted = order.status === 'Completed';
              const isHighlighted = highlightedOrderId === order.id;
              const isExpanded = isCardItemsExpanded(order);
              const totalQuantity = order.items.reduce((s, i) => s + (i.quantity || 1), 0);

              const elapsedMinutes = Math.floor(Math.max(0, Date.now() - order.createdAt) / 60000);
              const hasTaggedUrgent = order.tags?.some(t => t.toLowerCase() === 'urgent' || t.toLowerCase() === 'prioritas');
              const isUrgent = ((isPending || isCooking || isReady) && elapsedMinutes >= 20) || hasTaggedUrgent;
              const isWarning = (isPending || isCooking || isReady) && elapsedMinutes >= 12 && elapsedMinutes < 20;

              return (
                <div
                  key={order.id}
                  id={`kitchen-order-card-${order.id}`}
                  className={`${isFullScreen ? 'p-3.5 sm:p-4 rounded-2xl' : 'p-4 rounded-3xl'} transition-all duration-300 flex flex-col justify-between ${
                    isHighlighted
                      ? 'bg-amber-50/70 border-2 border-amber-500 shadow-xl ring-4 ring-amber-400/30 scale-[1.01]'
                      : isReady
                      ? 'bg-teal-50/20 border-2 border-teal-500 shadow-md ring-2 ring-teal-300/40'
                      : hasTaggedUrgent
                      ? 'bg-rose-50/30 border-2 border-rose-500 shadow-lg ring-2 ring-rose-400/50'
                      : isUrgent
                      ? 'bg-rose-50/20 border-2 border-rose-400 shadow-md ring-2 ring-rose-300/40'
                      : isWarning
                      ? 'bg-orange-50/15 border-2 border-orange-300 shadow-xs'
                      : 'bg-white border border-gray-200/80 shadow-xs hover:border-gray-300'
                  }`}
                >
                  <div>
                    {isHighlighted && (
                      <div className="mb-2.5 px-3 py-1 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-[11px] font-black rounded-xl flex items-center justify-between shadow-xs animate-pulse">
                        <span className="flex items-center gap-1.5">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                          </span>
                          <span>Pesanan Baru Masuk dari Pelanggan</span>
                        </span>
                        <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-md font-mono">
                          Baru Saja
                        </span>
                      </div>
                    )}

                    {/* Urgent Tag Banner */}
                    {hasTaggedUrgent && !isReady && (
                      <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-black flex items-center justify-between shadow-xs animate-pulse">
                        <div className="flex items-center gap-1.5">
                          <Flame className="w-4 h-4 text-white fill-white/40 shrink-0" />
                          <span>Ditandai Urgent oleh Kasir / Staff!</span>
                        </div>
                        <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-md font-mono shrink-0">
                          PRIORITAS
                        </span>
                      </div>
                    )}

                    {/* Ready notice banner */}
                    {isReady && (
                      <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-teal-100 border border-teal-300 text-teal-950 text-xs font-black flex items-center justify-between shadow-2xs">
                        <div className="flex items-center gap-1.5">
                          <BellRing className="w-4 h-4 text-teal-600 shrink-0 animate-bounce" />
                          <span>Pesanan Siap Saji / Siap Diambil</span>
                        </div>
                        <span className="text-[10px] bg-teal-200 text-teal-900 px-1.5 py-0.5 rounded-md font-mono shrink-0">
                          Siap Serah
                        </span>
                      </div>
                    )}

                    {/* Critical service delay warning banner */}
                    {isUrgent && !isReady && (
                      <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-xs font-black flex items-center justify-between shadow-2xs animate-pulse">
                        <div className="flex items-center gap-1.5">
                          <Flame className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Prioritas Dapur: Waktu Tunggu &gt; 20 Menit!</span>
                        </div>
                        <span className="text-[10px] bg-rose-200 text-rose-900 px-1.5 py-0.5 rounded-md font-mono shrink-0">
                          Segera Saji
                        </span>
                      </div>
                    )}

                    {/* Header: ID, Table, Status Pill & Clock */}
                    <div className="flex justify-between items-start mb-2 gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-gray-900 text-sm tracking-tight">{order.id}</span>
                          {order.tableNumber && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-100 text-purple-800 border border-purple-200">
                              📍 {order.tableNumber}
                            </span>
                          )}
                          {/* Status badge */}
                          {isPending && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                              Pending
                            </span>
                          )}
                          {isCooking && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                              Dimasak
                            </span>
                          )}
                          {isReady && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300 flex items-center gap-1">
                              <BellRing className="w-2.5 h-2.5 text-teal-700" />
                              <span>Siap Saji</span>
                            </span>
                          )}
                          {isCompleted && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Selesai
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-gray-500 mt-0.5">
                          {order.type} • {order.paymentMethod}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="flex items-center gap-1 text-[11px] text-gray-500 font-mono font-semibold bg-gray-50 px-2 py-0.5 rounded-lg border border-gray-100">
                          <Clock className="w-3 h-3 text-gray-400" />
                          <span>
                            {new Date(order.createdAt).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Order Tags & Tag Management */}
                    <div className="flex items-center gap-1.5 flex-wrap mb-2">
                      {order.tags && order.tags.length > 0 && order.tags.map(t => (
                        <OrderTagBadge
                          key={t}
                          tag={t}
                          size="xs"
                          onRemove={() => handleRemoveTag(order, t)}
                        />
                      ))}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingTagsOrder(order);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gray-100 hover:bg-amber-100 text-gray-600 hover:text-amber-800 border border-gray-200 hover:border-amber-300 transition-colors cursor-pointer"
                        title="Kelola atau tambah tag pesanan"
                      >
                        <Tag className="w-2.5 h-2.5" />
                        <span>{order.tags && order.tags.length > 0 ? '+ Tag' : '+ Tambah Tag'}</span>
                      </button>
                    </div>

                    {/* Visual Service Speed Timer Bar with Progress Gauge */}
                    <div className="mb-2.5">
                      <OrderVisualTimer
                        id={`kitchen-visual-timer-${order.id}`}
                        createdAt={order.createdAt}
                        status={order.status}
                        targetMinutes={15}
                        showProgressMeter={true}
                      />
                    </div>

                    {/* Customer Information */}
                    {order.customerName && (
                      <div className="mb-2 text-xs font-semibold text-gray-800 bg-amber-50/70 p-2 rounded-xl border border-amber-100/60 flex items-center justify-between">
                        <span className="line-clamp-1">{order.customerName}</span>
                        {order.customerWA && (
                          <span className="text-gray-500 text-[10px] shrink-0">{order.customerWA}</span>
                        )}
                      </div>
                    )}

                    {/* Ordered Items Dropdown / Accordion Section */}
                    <div className="my-2.5">
                      {/* Accordion Toggle Header */}
                      <button
                        type="button"
                        id={`toggle-items-dropdown-${order.id}`}
                        onClick={() => toggleCardItemsExpanded(order.id, order.status)}
                        className={`w-full flex items-center justify-between p-2.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer select-none ${
                          isExpanded
                            ? 'bg-amber-500/10 border-amber-300 text-amber-950 shadow-2xs'
                            : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-left">
                          <span className="flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-lg bg-amber-500 text-white font-black text-[11px] shadow-2xs shrink-0">
                            {totalQuantity}x
                          </span>
                          <div>
                            <span className="font-bold text-gray-900 block leading-tight text-xs">
                              Item Yang Harus Disiapkan ({order.items.length} Menu)
                            </span>
                            <span className="text-[10px] text-gray-500 font-normal">
                              Total {totalQuantity} porsi minuman
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-amber-900 shrink-0">
                          <span className="text-[11px] font-bold">
                            {isExpanded ? 'Tutup' : 'Lihat Item'}
                          </span>
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
                            isExpanded ? 'bg-amber-200/80 text-amber-950' : 'bg-gray-200/70 text-gray-600'
                          }`}>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Collapsed State Preview */}
                      {!isExpanded && (
                        <div
                          onClick={() => toggleCardItemsExpanded(order.id, order.status)}
                          className="mt-1.5 px-3 py-2 bg-gray-50/90 hover:bg-amber-50/60 rounded-xl border border-dashed border-gray-200/90 text-[11px] text-gray-600 cursor-pointer transition-colors flex items-center justify-between gap-2"
                          title="Klik untuk membuka detail item pesanan"
                        >
                          <div className="truncate flex items-center gap-1.5">
                            <span className="font-bold text-gray-800 shrink-0">Ringkasan:</span>
                            <span className="truncate text-gray-600">
                              {order.items.map(item => `${item.quantity}x ${item.name}`).join(', ')}
                            </span>
                          </div>
                          <span className="text-amber-800 text-[10px] font-black shrink-0 flex items-center gap-0.5">
                            Buka Detail <ChevronDown className="w-3 h-3" />
                          </span>
                        </div>
                      )}

                      {/* Expanded Section: Clear Visibility of Ordered Items & Quantities for Preparation */}
                      {isExpanded && (
                        <div
                          id={`expanded-items-list-${order.id}`}
                          className={`mt-2 rounded-2xl bg-amber-50/20 border border-amber-200/80 p-2.5 space-y-2 ${
                            isFullScreen ? 'max-h-72 sm:max-h-80' : 'max-h-60'
                          } overflow-y-auto pr-1 animate-in fade-in-50 duration-150`}
                        >
                          <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/60 text-[10px] font-bold text-amber-900 uppercase tracking-wider">
                            <span className="flex items-center gap-1">
                              <UtensilsCrossed className="w-3 h-3 text-amber-600" />
                              <span>Instruksi Racikan Minuman</span>
                            </span>
                            <span>{totalQuantity} Total Porsi</span>
                          </div>

                          {order.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="bg-white rounded-xl p-2.5 border border-gray-200 shadow-2xs space-y-1.5"
                            >
                              {/* Item Quantity & Name Header */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2">
                                  <span className="inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 bg-amber-500 text-white font-black text-xs rounded-lg shadow-2xs shrink-0 mt-0.5">
                                    {item.quantity}x
                                  </span>
                                  <div>
                                    <span className="font-bold text-gray-900 text-xs sm:text-sm block leading-tight">
                                      {item.name}
                                    </span>
                                    <span className="text-[10px] text-gray-400">
                                      @{((item.price || 0)).toLocaleString('id-ID')}
                                    </span>
                                  </div>
                                </div>
                                <span className="text-xs font-bold text-gray-700 shrink-0">
                                  Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                                </span>
                              </div>

                              {/* Modifier Specifications: Size, Ice, Sugar, Toppings */}
                              {(item.size ||
                                item.iceLevel ||
                                item.sugarLevel ||
                                (item.selectedToppings && item.selectedToppings.length > 0)) && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {item.size && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200/80">
                                      Ukuran: {item.size.name}
                                    </span>
                                  )}
                                  {item.iceLevel && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200/80">
                                      ❄️ Es: {item.iceLevel.name}
                                    </span>
                                  )}
                                  {item.sugarLevel && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200/80">
                                      🍬 Gula: {item.sugarLevel.name}
                                    </span>
                                  )}
                                  {item.selectedToppings?.map((t, i) => (
                                    <span
                                      key={i}
                                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200/80"
                                    >
                                      🧋 {t.name}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {/* Special Customer / Preparation Notes */}
                              {item.notes && (
                                <div className="p-2 bg-amber-100/70 border border-amber-300 rounded-xl text-[11px] font-bold text-amber-950 flex items-start gap-1.5">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                                  <div>
                                    <span className="text-amber-900 block text-[10px] uppercase tracking-wide font-black">
                                      Catatan Dapur:
                                    </span>
                                    <span>"{item.notes}"</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Total Tagihan */}
                    <div className="border-t border-dashed border-gray-200 pt-2.5 flex justify-between items-center text-xs">
                      <span className="font-semibold text-gray-500">Total Tagihan</span>
                      <span className="font-black text-sm text-gray-900">
                        Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>

                {/* Dynamic Action Buttons depending on Order Status */}
                {isPending && (
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-gray-100">
                    <button
                      type="button"
                      id={`accept-cooking-${order.id}`}
                      onClick={() => handleAcceptCooking(order.id)}
                      className="bg-amber-500 hover:bg-amber-600 text-white py-2.5 px-2 rounded-xl font-bold text-xs flex justify-center items-center gap-1 shadow-xs cursor-pointer active:scale-98 transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Terima & Masak</span>
                    </button>

                    <button
                      type="button"
                      id={`print-kitchen-${order.id}`}
                      onClick={() => onPrint(order, 'kitchen')}
                      className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 py-2.5 px-2 rounded-xl font-bold text-xs flex justify-center items-center gap-1 cursor-pointer transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Tiket Dapur</span>
                    </button>

                    <button
                      type="button"
                      id={`check-wa-${order.id}`}
                      onClick={() => handleWhatsAppCheck(order)}
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 py-2.5 px-2 rounded-xl font-bold text-xs flex justify-center items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Cek WA</span>
                    </button>

                    <button
                      type="button"
                      id={`void-order-${order.id}`}
                      onClick={() => setVoidOrder(order)}
                      className="bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 py-2.5 px-2 rounded-xl font-bold text-xs flex justify-center items-center gap-1 cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Batal (Void)</span>
                    </button>
                  </div>
                )}

                {isCooking && (
                  <div className="space-y-2 mt-4 pt-3 border-t border-gray-100">
                    <button
                      type="button"
                      id={`mark-ready-${order.id}`}
                      onClick={() => handleMarkReady(order.id)}
                      className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2.5 px-3 rounded-xl font-bold text-xs flex justify-center items-center gap-1.5 shadow-xs cursor-pointer active:scale-98 transition-all"
                      title="Tandai pesanan selesai dimasak dan siap saji/diambil pelanggan"
                    >
                      <BellRing className="w-4 h-4" />
                      <span>Tandai Siap Saji (Ready)</span>
                    </button>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        id={`print-receipt-${order.id}`}
                        onClick={() => onPrint(order, 'customer')}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 px-1.5 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Struk</span>
                      </button>

                      <button
                        type="button"
                        id={`print-kitchen-ticket-${order.id}`}
                        onClick={() => onPrint(order, 'kitchen')}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 px-1.5 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 cursor-pointer transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Dapur</span>
                      </button>

                      <button
                        type="button"
                        id={`send-wa-${order.id}`}
                        onClick={() => handleSendWaReceipt(order)}
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 py-2 px-1.5 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Kirim WA</span>
                      </button>

                      <button
                        type="button"
                        id={`complete-order-${order.id}`}
                        onClick={() => handleCompleteOrder(order.id)}
                        className="bg-amber-500 hover:bg-amber-600 text-white py-2 px-1.5 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 shadow-xs cursor-pointer active:scale-98 transition-all"
                        title="Selesaikan pesanan langsung jika sudah diambil"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Selesai</span>
                      </button>
                    </div>
                  </div>
                )}

                {isReady && (
                  <div className="space-y-2 mt-4 pt-3 border-t border-teal-100">
                    <button
                      type="button"
                      id={`complete-ready-order-${order.id}`}
                      onClick={() => handleCompleteOrder(order.id)}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-3 rounded-xl font-bold text-xs flex justify-center items-center gap-1.5 shadow-xs cursor-pointer active:scale-98 transition-all"
                      title="Konfirmasi bahwa pesanan sudah diserahkan ke pelanggan"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Diserahkan & Selesai (Completed)</span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        id={`notify-wa-ready-${order.id}`}
                        onClick={() => handleSendWaReady(order)}
                        className="bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 py-2 px-1 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 cursor-pointer transition-colors"
                        title="Kirim pesan WhatsApp kepada pelanggan bahwa pesanan siap diambil"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Panggil WA</span>
                      </button>

                      <button
                        type="button"
                        id={`print-ready-${order.id}`}
                        onClick={() => onPrint(order, 'customer')}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 px-1 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Struk</span>
                      </button>

                      <button
                        type="button"
                        id={`back-to-cooking-${order.id}`}
                        onClick={() => handleBackToCooking(order.id)}
                        className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 py-2 px-1 rounded-xl font-bold text-[11px] flex justify-center items-center gap-1 cursor-pointer transition-colors"
                        title="Kembalikan ke status Dimasak jika perlu penyesuaian"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Masak Lagi</span>
                      </button>
                    </div>
                  </div>
                )}

                {isCompleted && (
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Sudah Selesai</span>
                    </span>
                    <button
                      type="button"
                      id={`reprint-receipt-${order.id}`}
                      onClick={() => onPrint(order, 'customer')}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak Ulang Struk</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* Void Modal with Master PIN & Reason */}
      {voidOrder && (
        <VoidOrderModal
          order={voidOrder}
          onClose={() => setVoidOrder(null)}
          onSuccess={() => setVoidOrder(null)}
        />
      )}

      {/* Confirmation Dialog to Clear Completed Orders */}
      <ClearCompletedOrdersModal
        isOpen={showClearCompletedModal}
        onClose={() => setShowClearCompletedModal(false)}
        completedOrders={orders.filter(o => o.status === 'Completed')}
      />

      {/* Tag Editor Modal for Order */}
      {editingTagsOrder && (
        <OrderTagEditorModal
          order={editingTagsOrder}
          onClose={() => setEditingTagsOrder(null)}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// VOID ORDER MODAL WITH MASTER PIN & REASON
// -------------------------------------------------------------
function VoidOrderModal({
  order,
  onClose,
  onSuccess
}: {
  order: Order;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { settings, showToast } = useStore();
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('Salah input kasir');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const masterPin = settings?.masterPin || '888888';
  const emergencyPin = settings?.emergencyPin;

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin !== masterPin && (!emergencyPin || pin !== emergencyPin)) {
      setErrorMsg('PIN Owner salah! Otorisasi Void dibatalkan.');
      return;
    }

    setLoading(true);
    try {
      await updateRecord<Order>('orders', order.id, {
        status: 'Void',
        voidReason: reason
      });
      showToast(`Pesanan #${order.id} berhasil di-Void`);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal membatalkan pesanan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        <div className="flex items-center gap-2.5 text-rose-600 mb-3">
          <AlertTriangle className="w-6 h-6" />
          <h2 className="font-bold text-gray-900 text-base">Otorisasi Void Pesanan</h2>
        </div>
        <p className="text-xs text-gray-500 mb-4">
          Membatalkan pesanan <strong>#{order.id}</strong> membutuhkan otorisasi Master PIN Owner.
        </p>

        <form onSubmit={handleVoid} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-800 block mb-1">Alasan Pembatalan</label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-hidden"
            >
              <option value="Salah input kasir">Salah input kasir</option>
              <option value="Pelanggan membatalkan">Pelanggan membatalkan</option>
              <option value="Bahan baku habis">Bahan baku habis</option>
              <option value="Gagal bayar">Gagal bayar</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-800 block mb-1">PIN Owner (6 Digit)</label>
            <input
              type="password"
              maxLength={6}
              placeholder="••••••"
              value={pin}
              onChange={e => setPin(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-center text-base tracking-widest font-bold focus:outline-hidden focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {errorMsg && (
            <div className="text-rose-600 bg-rose-50 p-2 rounded-xl text-xs text-center font-bold">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || pin.length !== 6}
              className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
            >
              {loading ? 'Memproses...' : 'Konfirmasi Void'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
