import React, { useState, useMemo } from 'react';
import { useDataStore } from '../dataStore';
import { useStore } from '../store';
import { addRecord, updateRecord } from '../lib/db';
import { Menu, Category, Order } from '../types';
import {
  LayoutDashboard,
  Users,
  Coffee,
  Tag,
  Settings as SettingsIcon,
  Package,
  Sparkles,
  AlertTriangle,
  Calendar,
  DollarSign,
  TrendingUp,
  Percent,
  Wallet,
  CreditCard,
  ShoppingBag,
  Award,
  Receipt,
  QrCode,
  Flame,
  ArrowUpRight,
  FileSpreadsheet,
  History,
  CupSoda,
  Activity,
  LayoutGrid
} from 'lucide-react';
import { downloadFinancialInsightsCsv } from '../utils/exportFinancialCsv';
import SalesSummarySection from '../components/owner/SalesSummarySection';
import DailyRevenue30DaysChart from '../components/owner/DailyRevenue30DaysChart';
import OrderHistorySection from '../components/owner/OrderHistorySection';
import CompletedOrdersHistoryTab from '../components/owner/CompletedOrdersHistoryTab';
import OrderHistoryDashboard from '../components/OrderHistoryDashboard';
import LowStockWidget from '../components/LowStockWidget';
import MenuManagementTab from '../components/MenuManagementTab';
import InventoryControlTab from '../components/owner/InventoryControlTab';
import DrinkInventoryTab from '../components/owner/DrinkInventoryTab';
import StaffHrdTab from '../components/owner/StaffHrdTab';
import EmployeeActivitySection from '../components/owner/EmployeeActivitySection';
import PromoVouchersTab from '../components/owner/PromoVouchersTab';
import StoreSettingsTab from '../components/owner/StoreSettingsTab';
import TableQRGeneratorModal from '../components/TableQRGeneratorModal';
import FinancialInsightsTab from '../components/owner/FinancialInsightsTab';
import OwnerTopBar from '../components/owner/OwnerTopBar';
import StockAlertBanner from '../components/owner/StockAlertBanner';
import StockNotificationCenterModal from '../components/owner/StockNotificationCenterModal';
import { useStockNotifications } from '../hooks/useStockNotifications';
import BottomSheet from '../components/mobile/BottomSheet';
import MobileBottomNav from '../components/mobile/MobileBottomNav';
import PullToRefresh from '../components/mobile/PullToRefresh';
import FloatingActionButton from '../components/mobile/FloatingActionButton';

export default function OwnerView() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'insights' | 'history' | 'orders' | 'menu' | 'drink_inventory' | 'inventory' | 'staff' | 'employee_activity' | 'promo' | 'settings'>('dashboard');
  const [filterLowStockOnMenu, setFilterLowStockOnMenu] = useState(false);
  const [showTableQRModal, setShowTableQRModal] = useState(false);
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  const [showMoreMenuSheet, setShowMoreMenuSheet] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);

  // Firestore Realtime Stock Notification Hook
  const {
    notifications,
    activeNotifications,
    unreadCount,
    criticalCount,
    warningCount,
    globalThreshold,
    setGlobalThreshold,
    soundEnabled,
    setSoundEnabled,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    clearDismissed,
    quickRestock,
    updateItemThreshold,
    triggerTestNotification,
    isListeningFirestore,
    lastCheckedAt
  } = useStockNotifications();

  const tabTitles: Record<string, string> = {
    dashboard: 'Dashboard Finansial & Trend',
    insights: 'Financial Insights & Heatmap',
    history: 'Order History (Completed Transactions - Firebase)',
    orders: 'Riwayat Transaksi',
    menu: 'Katalog Menu & Resep',
    drink_inventory: 'Manajemen Stok & Ketersediaan Minuman',
    inventory: 'Kontrol Stok & Bahan Baku',
    staff: 'Staff & HRD',
    employee_activity: 'Aktivitas Karyawan & Waktu Pemrosesan (Firebase)',
    promo: 'Voucher & Promo',
    settings: 'Pengaturan Toko'
  };

  const { menus, categories, inventory, orders } = useDataStore();
  const { settings, showToast } = useStore();

  const handleRefreshOwner = async () => {
    await new Promise((resolve) => setTimeout(resolve, 550));
    showToast('Data dashboard Owner diperbarui');
  };

  const completedOrdersCount = useMemo(() => {
    return orders.filter((o) => o.status === 'Completed').length;
  }, [orders]);

  const [threshold, setThreshold] = useState<number>(() => {
    const saved = localStorage.getItem('mainstay_low_stock_threshold');
    return saved ? parseInt(saved, 10) || 10 : 10;
  });

  const handleThresholdChange = (val: number) => {
    const clean = Math.max(0, val);
    setThreshold(clean);
    localStorage.setItem('mainstay_low_stock_threshold', String(clean));
  };

  const getEffectiveThreshold = (item: Menu) => item.lowStockThreshold ?? threshold;
  const lowStockCount = menus.filter(
    (m) => (m.portionCount ?? 0) <= getEffectiveThreshold(m)
  ).length;

  const lowRawInventoryCount = inventory.filter(
    (item) => item.quantity <= (item.minThreshold || 5)
  ).length;

  const handleRestock = async (menuId: string, addQuantity: number) => {
    const target = menus.find((m) => m.id === menuId);
    if (!target) return;
    const current = target.portionCount ?? 0;
    const nextCount = Math.max(0, current + addQuantity);
    await updateRecord<Menu>('menus', menuId, {
      portionCount: nextCount,
      isAvailable: nextCount > 0 ? true : target.isAvailable,
    });
  };

  const handleUpdateMenu = async (menuId: string, updated: Partial<Menu>) => {
    await updateRecord<Menu>('menus', menuId, updated);
  };

  const handleNavigateToMenuTab = (filterLowStock?: boolean) => {
    setFilterLowStockOnMenu(!!filterLowStock);
    setActiveTab('menu');
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] cafe-canvas-bg">
      {/* Sidebar Navigation (Desktop) */}
      <aside className="w-64 bg-[#FFFDF9]/80 backdrop-blur-xl border-r border-[#EADACA]/80 hidden md:flex flex-col shrink-0">
        <div className="p-4">
          <h2 className="text-xs font-bold text-[#8A7A6D] uppercase tracking-wider mb-4 px-2">Master Panel</h2>
          <nav className="space-y-1">
            <SidebarItem
              icon={LayoutDashboard}
              label="Dashboard"
              active={activeTab === 'dashboard'}
              onClick={() => setActiveTab('dashboard')}
            />
            <SidebarItem
              icon={Flame}
              label="Financial Insights"
              badge="Heatmap"
              active={activeTab === 'insights'}
              onClick={() => setActiveTab('insights')}
            />
            <SidebarItem
              icon={History}
              label="Order History"
              badge={completedOrdersCount > 0 ? `${completedOrdersCount}` : undefined}
              active={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
            />
            <SidebarItem
              icon={Receipt}
              label="Riwayat Pesanan"
              badge={orders.length > 0 ? `${orders.length}` : undefined}
              active={activeTab === 'orders'}
              onClick={() => setActiveTab('orders')}
            />
            <SidebarItem
              icon={Coffee}
              label="Katalog Menu"
              badge={lowStockCount > 0 ? `${lowStockCount}` : undefined}
              badgeType={lowStockCount > 0 ? 'warning' : undefined}
              active={activeTab === 'menu'}
              onClick={() => {
                setFilterLowStockOnMenu(false);
                setActiveTab('menu');
              }}
            />
            <SidebarItem
              icon={CupSoda}
              label="Stok Minuman"
              badge={
                menus.filter(m => !m.isAvailable || (m.portionCount ?? 0) <= getEffectiveThreshold(m)).length > 0
                  ? `${menus.filter(m => !m.isAvailable || (m.portionCount ?? 0) <= getEffectiveThreshold(m)).length}`
                  : undefined
              }
              badgeType={
                menus.filter(m => (m.portionCount ?? 0) === 0 || !m.isAvailable).length > 0 ? 'warning' : undefined
              }
              active={activeTab === 'drink_inventory'}
              onClick={() => setActiveTab('drink_inventory')}
            />
            <SidebarItem
              icon={Package}
              label="Kontrol Stok"
              badge={
                criticalCount > 0
                  ? `${criticalCount} Habis`
                  : activeNotifications.length > 0
                  ? `${activeNotifications.length} Alert`
                  : undefined
              }
              badgeType={criticalCount > 0 || activeNotifications.length > 0 ? 'warning' : undefined}
              active={activeTab === 'inventory'}
              onClick={() => setActiveTab('inventory')}
            />
            <SidebarItem
              icon={Users}
              label="Staff & HRD"
              active={activeTab === 'staff'}
              onClick={() => setActiveTab('staff')}
            />
            <SidebarItem
              icon={Activity}
              label="Aktivitas Staf"
              badge="Live"
              badgeType="success"
              active={activeTab === 'employee_activity'}
              onClick={() => setActiveTab('employee_activity')}
            />
            <SidebarItem
              icon={Tag}
              label="Voucher & Promo"
              active={activeTab === 'promo'}
              onClick={() => setActiveTab('promo')}
            />
            <SidebarItem
              icon={SettingsIcon}
              label="Pengaturan Toko"
              active={activeTab === 'settings'}
              onClick={() => setActiveTab('settings')}
            />

            <div className="pt-3 mt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowTableQRModal(true)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl font-bold text-xs text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors cursor-pointer shadow-2xs"
              >
                <QrCode className="w-4 h-4 text-purple-600" />
                <span>Cetak QR Meja</span>
              </button>
            </div>
          </nav>
        </div>
      </aside>

      {/* Native Mobile Bottom Navigation (5 ergonomic tabs + 'Lainnya' Bottom Sheet) */}
      <MobileBottomNav
        items={[
          {
            id: 'dashboard',
            label: 'Dash',
            icon: LayoutDashboard,
            active: activeTab === 'dashboard',
            onClick: () => setActiveTab('dashboard'),
          },
          {
            id: 'orders',
            label: 'Pesanan',
            icon: Receipt,
            active: activeTab === 'orders' || activeTab === 'history',
            onClick: () => setActiveTab('orders'),
          },
          {
            id: 'menu',
            label: 'Menu',
            icon: Coffee,
            hasDot: lowStockCount > 0,
            active: activeTab === 'menu',
            onClick: () => {
              setFilterLowStockOnMenu(false);
              setActiveTab('menu');
            },
          },
          {
            id: 'inventory',
            label: 'Stok',
            icon: Package,
            badgeCount: activeNotifications.length > 0 ? activeNotifications.length : undefined,
            active: activeTab === 'inventory' || activeTab === 'drink_inventory',
            onClick: () => setActiveTab('inventory'),
          },
          {
            id: 'more',
            label: 'Lainnya',
            icon: LayoutGrid,
            active: ['insights', 'staff', 'employee_activity', 'promo', 'settings'].includes(activeTab) || showMoreMenuSheet,
            onClick: () => setShowMoreMenuSheet(true),
          },
        ]}
      />

      {/* Mobile Floating Action Button (Quick QR Meja) */}
      <FloatingActionButton
        icon={QrCode}
        circular
        variant="caramel"
        onClick={() => setShowTableQRModal(true)}
        className="md:hidden"
      />

      {/* Main Content Viewport with Pull to Refresh */}
      <main className="flex-1 p-4 sm:p-6 pb-32 md:pb-6 overflow-y-auto">
        <PullToRefresh onRefresh={handleRefreshOwner}>
        {/* Owner Master Control Bar with Live Firestore & Stock Notification Bell */}
        <OwnerTopBar
          activeTabTitle={tabTitles[activeTab] || 'Owner Panel'}
          notifications={activeNotifications}
          unreadCount={unreadCount}
          criticalCount={criticalCount}
          warningCount={warningCount}
          globalThreshold={globalThreshold}
          soundEnabled={soundEnabled}
          isListeningFirestore={isListeningFirestore}
          onOpenNotifications={() => setShowNotificationCenter(true)}
          onToggleSound={() => setSoundEnabled(!soundEnabled)}
          onQuickChangeThreshold={() => setShowNotificationCenter(true)}
        />

        {/* Persistent Stock Alert Warning Banner when items drop below threshold */}
        {!isBannerDismissed && activeNotifications.length > 0 && (
          <StockAlertBanner
            notifications={activeNotifications}
            criticalCount={criticalCount}
            warningCount={warningCount}
            onOpenCenter={() => setShowNotificationCenter(true)}
            onDismissBanner={() => setIsBannerDismissed(true)}
          />
        )}

        {activeTab === 'dashboard' && (
          <FinancialDashboardTab
            menus={menus}
            categories={categories}
            threshold={threshold}
            lowStockCount={lowStockCount}
            onThresholdChange={handleThresholdChange}
            onNavigateToMenuTab={handleNavigateToMenuTab}
            onRestock={handleRestock}
            onNavigateToInsights={() => setActiveTab('insights')}
            onNavigateToOrderHistory={() => setActiveTab('history')}
          />
        )}
        {activeTab === 'insights' && <FinancialInsightsTab />}
        {activeTab === 'history' && (
          <CompletedOrdersHistoryTab orders={orders} />
        )}
        {activeTab === 'orders' && (
          <OrderHistorySection orders={orders} settings={settings} />
        )}
        {activeTab === 'menu' && (
          <MenuManagementTab
            menus={menus}
            categories={categories}
            threshold={threshold}
            onThresholdChange={handleThresholdChange}
            onRestock={handleRestock}
            onUpdateMenu={handleUpdateMenu}
            initialFilterLowStock={filterLowStockOnMenu}
          />
        )}
        {activeTab === 'drink_inventory' && <DrinkInventoryTab />}
        {activeTab === 'inventory' && <InventoryControlTab />}
        {activeTab === 'staff' && <StaffHrdTab />}
        {activeTab === 'employee_activity' && <EmployeeActivitySection />}
        {activeTab === 'promo' && <PromoVouchersTab />}
        {activeTab === 'settings' && <StoreSettingsTab />}
        </PullToRefresh>
      </main>

      {/* 'Lainnya' Swipe-to-Dismiss Bottom Sheet for Mobile Owner Navigation */}
      <BottomSheet
        isOpen={showMoreMenuSheet}
        onClose={() => setShowMoreMenuSheet(false)}
        title="Menu Owner"
        subtitle="Pilih modul pengelolaan toko"
        maxWidthClass="sm:max-w-md"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'insights' as const, label: 'Insights & Heatmap', icon: Flame },
            { id: 'history' as const, label: 'Order History', icon: History },
            { id: 'drink_inventory' as const, label: 'Stok Minuman', icon: CupSoda },
            { id: 'staff' as const, label: 'Staff & HRD', icon: Users },
            { id: 'employee_activity' as const, label: 'Aktivitas Staf', icon: Activity },
            { id: 'promo' as const, label: 'Voucher & Promo', icon: Tag },
            { id: 'settings' as const, label: 'Pengaturan Toko', icon: SettingsIcon },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setShowMoreMenuSheet(false);
                }}
                className={`min-h-[56px] flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  isActive
                    ? 'bg-[#231710] text-[#FFFDF9] border-[#231710] shadow-sm'
                    : 'bg-[#F6EFE7] hover:bg-[#EDE1D3] text-[#231710] border-[#E7D8C8]'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#E88A56]' : 'text-[#C46331]'}`} />
                <span className="text-xs font-bold leading-snug">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setShowMoreMenuSheet(false);
              setShowTableQRModal(true);
            }}
            className="min-h-[56px] flex items-center gap-3 p-3.5 rounded-2xl border text-left bg-[#EFE0D0] hover:bg-[#E7D2BC] text-[#231710] border-[#DFC7AE] transition-all cursor-pointer active:scale-[0.98]"
          >
            <QrCode className="w-5 h-5 shrink-0 text-[#231710]" />
            <span className="text-xs font-bold leading-snug">Cetak QR Meja</span>
          </button>
        </div>
      </BottomSheet>

      {/* Table QR Code Generator & Standee Modal */}
      <TableQRGeneratorModal
        isOpen={showTableQRModal}
        onClose={() => setShowTableQRModal(false)}
      />

      {/* Stock Notification Center Modal (Firestore Realtime Stock Alert System) */}
      <StockNotificationCenterModal
        isOpen={showNotificationCenter}
        onClose={() => setShowNotificationCenter(false)}
        notifications={activeNotifications}
        unreadCount={unreadCount}
        criticalCount={criticalCount}
        warningCount={warningCount}
        globalThreshold={globalThreshold}
        soundEnabled={soundEnabled}
        onSetGlobalThreshold={setGlobalThreshold}
        onSetSoundEnabled={setSoundEnabled}
        onMarkAsRead={markAsRead}
        onMarkAllAsRead={markAllAsRead}
        onDismissNotification={dismissNotification}
        onClearDismissed={clearDismissed}
        onQuickRestock={quickRestock}
        onUpdateItemThreshold={updateItemThreshold}
        onTriggerTestNotification={triggerTestNotification}
        onNavigateToInventory={() => {
          setActiveTab('inventory');
          setShowNotificationCenter(false);
        }}
        isListeningFirestore={isListeningFirestore}
        lastCheckedAt={lastCheckedAt}
      />
    </div>
  );
}

function SidebarItem({
  icon: Icon,
  label,
  active,
  onClick,
  badge,
  badgeType,
}: {
  icon: any;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: string;
  badgeType?: 'warning' | 'success';
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl font-bold text-xs transition-colors cursor-pointer ${
        active ? 'bg-[#231710] text-[#FFFDF9] shadow-xs' : 'text-[#4A3B30] hover:bg-[#F3E7DA]'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <Icon className="w-4 h-4" />
        <span>{label}</span>
      </div>
      {badge && (
        <span
          className={`px-2 py-0.5 text-[10px] font-black rounded-full ${
            active
              ? 'bg-[#C46331] text-white'
              : badgeType === 'warning'
              ? 'bg-rose-100 text-rose-800 border border-rose-200 animate-pulse'
              : badgeType === 'success'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              : 'bg-gray-200 text-gray-800'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function MobileTab({
  icon: Icon,
  label,
  active,
  onClick,
  hasBadge,
}: {
  icon: any;
  label: string;
  active: boolean;
  onClick: () => void;
  hasBadge?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center p-1.5 rounded-xl transition-colors ${
        active ? 'text-amber-600 font-bold' : 'text-gray-500'
      }`}
    >
      <div className="relative">
        <Icon className="w-5 h-5" />
        {hasBadge && (
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white animate-pulse" />
        )}
      </div>
      <span className="text-[10px] mt-0.5">{label}</span>
    </button>
  );
}

// -------------------------------------------------------------
// ENHANCED FINANCIAL DASHBOARD TAB (Point 13 Compliance)
// -------------------------------------------------------------
interface FinancialDashboardTabProps {
  menus: Menu[];
  categories: Category[];
  threshold: number;
  lowStockCount: number;
  onThresholdChange: (newVal: number) => void;
  onNavigateToMenuTab: (filterLowStock?: boolean) => void;
  onRestock: (menuId: string, addQty: number) => Promise<void>;
  onNavigateToInsights?: () => void;
  onNavigateToOrderHistory?: () => void;
}

function FinancialDashboardTab({
  menus,
  categories,
  threshold,
  lowStockCount,
  onThresholdChange,
  onNavigateToMenuTab,
  onRestock,
  onNavigateToInsights,
  onNavigateToOrderHistory,
}: FinancialDashboardTabProps) {
  const { orders, expenses } = useDataStore();
  const { settings, showToast } = useStore();
  const [dateFilter, setDateFilter] = useState<'today' | '2days' | '7days' | 'month' | 'year' | 'custom'>('7days');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [seeding, setSeeding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Compute timestamp boundaries
  const { startTime, endTime } = useMemo(() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    let start = 0;

    if (dateFilter === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    } else if (dateFilter === '2days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    } else if (dateFilter === '7days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    } else if (dateFilter === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
    } else if (dateFilter === 'year') {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0).getTime();
    } else if (dateFilter === 'custom') {
      start = customStart ? new Date(customStart).getTime() : 0;
      const endCustom = customEnd ? new Date(customEnd).getTime() + 86399999 : end;
      return { startTime: start, endTime: endCustom };
    }

    return { startTime: start, endTime: end };
  }, [dateFilter, customStart, customEnd]);

  // Filtered orders & expenses
  const filteredOrders = orders.filter(
    (o) => o.status !== 'Void' && o.createdAt >= startTime && o.createdAt <= endTime
  );
  const filteredExpenses = expenses.filter(
    (e) => e.date >= startTime && e.date <= endTime
  );

  // Financial computations
  const grossSales = filteredOrders.reduce((sum, o) => sum + (o.subtotal || o.grandTotal), 0);
  const totalDiscounts = filteredOrders.reduce((sum, o) => sum + (o.discount || 0), 0);
  const netSalesRevenue = filteredOrders.reduce((sum, o) => sum + o.grandTotal, 0);

  // Estimated COGS (HPP bahan baku)
  const totalCogs = filteredOrders.reduce((acc, order) => {
    const orderCogs = order.items.reduce((itemAcc, cartItem) => {
      const matched = menus.find((m) => m.id === cartItem.menuId);
      const unitCogs = matched?.cogs || Math.round(cartItem.price * 0.4); // 40% fallback if cogs not specified
      return itemAcc + unitCogs * cartItem.quantity;
    }, 0);
    return acc + orderCogs;
  }, 0);

  const totalExpenseAmount = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  // Accurate Net Profit Calculation
  const netProfit = netSalesRevenue - totalCogs - totalExpenseAmount;
  const netMargin = netSalesRevenue > 0 ? Math.round((netProfit / netSalesRevenue) * 100) : 0;

  // Payment Breakdown
  const cashTotal = filteredOrders.filter((o) => o.paymentMethod === 'Cash').reduce((s, o) => s + o.grandTotal, 0);
  const qrisTotal = filteredOrders.filter((o) => o.paymentMethod === 'QRIS').reduce((s, o) => s + o.grandTotal, 0);
  const ojolTotal = filteredOrders.filter((o) => ['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type)).reduce((s, o) => s + o.grandTotal, 0);

  // Best Selling Drink ranking
  const itemRankingMap = new Map<string, { name: string; qty: number; totalRevenue: number }>();
  filteredOrders.forEach((o) => {
    o.items.forEach((item) => {
      const current = itemRankingMap.get(item.name) || { name: item.name, qty: 0, totalRevenue: 0 };
      current.qty += item.quantity;
      current.totalRevenue += item.price * item.quantity;
      itemRankingMap.set(item.name, current);
    });
  });
  const topDrinks = Array.from(itemRankingMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 5);

  const handleSeedOrders = async () => {
    setSeeding(true);
    try {
      const sampleDays = [
        { daysAgo: 6, sales: [18000, 25000, 15000, 22000], name: 'Budi' },
        { daysAgo: 5, sales: [28000, 32000, 15000, 45000, 20000], name: 'Siti' },
        { daysAgo: 4, sales: [35000, 15000, 22000], name: 'Rian' },
        { daysAgo: 3, sales: [45000, 50000, 25000, 30000, 18000], name: 'Dewi' },
        { daysAgo: 2, sales: [22000, 15000, 35000, 40000], name: 'Agus' },
        { daysAgo: 1, sales: [60000, 45000, 30000, 25000, 18000], name: 'Maya' },
        { daysAgo: 0, sales: [35000, 28000, 42000, 15000], name: 'Dian' },
      ];

      for (const sample of sampleDays) {
        const d = new Date();
        d.setDate(d.getDate() - sample.daysAgo);
        d.setHours(14, 30, 0, 0);

        for (let j = 0; j < sample.sales.length; j++) {
          const total = sample.sales[j];
          const time = d.getTime() + j * 3600000;
          await addRecord<Order>('orders', {
            type: 'Walk-in',
            status: 'Completed',
            items: [
              {
                id: `item-${Date.now()}-${j}`,
                menuId: 'sample-1',
                name: 'Kopi Susu Gula Aren',
                price: total,
                quantity: 1,
              },
            ],
            subtotal: total,
            discount: 0,
            tax: 0,
            grandTotal: total,
            paymentMethod: j % 2 === 0 ? 'QRIS' : 'Cash',
            customerName: `${sample.name} #${j + 1}`,
            createdAt: time,
          });
        }
      }
      alert('Sampel transaksi 7 hari berhasil dimuat!');
    } catch (e) {
      console.error(e);
      alert('Gagal memuat sampel transaksi.');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportCsv = () => {
    setIsExporting(true);
    try {
      const filterLabel =
        dateFilter === 'today'
          ? 'Hari Ini'
          : dateFilter === '2days'
          ? '2 Hari Terakhir'
          : dateFilter === '7days'
          ? '7 Hari Terakhir'
          : dateFilter === 'month'
          ? 'Bulan Ini'
          : dateFilter === 'year'
          ? 'Tahun Ini'
          : `Kustom (${customStart || 'Awal'} s/d ${customEnd || 'Kini'})`;

      const success = downloadFinancialInsightsCsv({
        orders,
        menus,
        expenses,
        dateFilterLabel: filterLabel,
        filterStartTime: startTime,
        filterEndTime: endTime,
        filenamePrefix: 'Financial_Dashboard_Sales'
      });
      if (success) {
        showToast(`Laporan CSV harian (${filterLabel}) berhasil diunduh!`);
      } else {
        showToast('Gagal membuat file CSV.');
      }
    } catch (e) {
      console.error(e);
      showToast('Terjadi kendala saat mengekspor file CSV.');
    } finally {
      setTimeout(() => setIsExporting(false), 500);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Custom Date Range Picker */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Dashboard Finansial & Net Profit
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Analisis omset kotor, estimasi HPP bahan baku, beban operasional, dan profit bersih toko.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Download CSV Button */}
          <button
            type="button"
            id="financial-dashboard-download-csv-btn"
            onClick={handleExportCsv}
            disabled={isExporting}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-60"
            title="Download CSV Laporan Penjualan Harian & Metrik Finansial untuk Pelaporan Eksternal"
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${isExporting ? 'animate-bounce' : ''}`} />
            <span>{isExporting ? 'Mengekspor...' : 'Download CSV'}</span>
          </button>

          {/* Date Range Selector Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-gray-100 p-1.5 rounded-2xl text-xs font-bold">
            {(
              [
                { id: 'today', label: 'Hari Ini' },
                { id: '2days', label: '2 Hari' },
                { id: '7days', label: '7 Hari' },
                { id: 'month', label: 'Bulan Ini' },
                { id: 'year', label: 'Tahun Ini' },
                { id: 'custom', label: 'Kustom' },
              ] as const
            ).map((filter) => (
              <button
                key={filter.id}
                onClick={() => setDateFilter(filter.id)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  dateFilter === filter.id
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Custom Date Inputs if 'custom' selected */}
      {dateFilter === 'custom' && (
        <div className="bg-white p-4 rounded-2xl border border-gray-200 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-gray-700">Pilih Rentang Tanggal:</span>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 font-bold"
            />
            <span className="text-gray-400">s/d</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 font-bold"
            />
          </div>
        </div>
      )}

      {/* Financial Insights & Peak Hours Shortcut Banner */}
      {onNavigateToInsights && (
        <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-amber-600 rounded-3xl p-5 text-white shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-inner">
              <Flame className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <div className="font-black text-base flex items-center gap-2">
                <span>Visualisasi Jam Sibuk (Heatmap Densitas)</span>
                <span className="text-[10px] bg-white text-orange-700 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">Baru</span>
              </div>
              <p className="text-xs text-amber-100 mt-0.5 max-w-xl">
                Ketahui jam puncak toko (Peak Hours) dan distribusi penjualan hari Senin - Minggu untuk optimasi shift barista dan promosi jam sepi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToInsights}
            className="px-4 py-2.5 rounded-2xl bg-white text-orange-700 font-extrabold text-xs hover:bg-orange-50 transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span>Buka Financial Insights</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Sales */}
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Total Penjualan Kotor
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-gray-900">
              Rp {(netSalesRevenue || 0).toLocaleString('id-ID')}
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {filteredOrders.length} transaksi selesai
            </p>
          </div>
        </div>

        {/* COGS (HPP Bahan Baku) */}
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Total HPP (Bahan Baku)
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-blue-900">
              Rp {(totalCogs || 0).toLocaleString('id-ID')}
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Berdasarkan HPP resep menu
            </p>
          </div>
        </div>

        {/* Operational Expenses */}
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Beban Operasional
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-rose-600">
              -Rp {(totalExpenseAmount || 0).toLocaleString('id-ID')}
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {filteredExpenses.length} entri pengeluaran
            </p>
          </div>
        </div>

        {/* Net Profit & Margin */}
        <div
          className={`p-5 rounded-3xl border shadow-xs flex flex-col justify-between ${
            netProfit >= 0
              ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-emerald-600'
              : 'bg-gradient-to-br from-rose-500 to-red-600 text-white border-rose-600'
          }`}
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-100">
              Net Profit Bersih ({netMargin}%)
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-100" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black">
              Rp {(netProfit || 0).toLocaleString('id-ID')}
            </div>
            <p className="text-[11px] text-emerald-100/80 mt-0.5">
              (Omset - Diskon) - HPP - Biaya
            </p>
          </div>
        </div>
      </div>

      {/* Payment Methods & Channel Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Payment Channels Breakdown */}
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <h3 className="font-bold text-gray-900 text-sm mb-3">Metode Pembayaran</h3>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-gray-600 font-medium flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                  Tunai (Cash)
                </span>
                <span className="font-bold text-gray-900">
                  Rp {(cashTotal || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{
                    width: `${netSalesRevenue > 0 ? (cashTotal / netSalesRevenue) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-gray-600 font-medium flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                  QRIS Digital
                </span>
                <span className="font-bold text-gray-900">
                  Rp {(qrisTotal || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{
                    width: `${netSalesRevenue > 0 ? (qrisTotal / netSalesRevenue) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-gray-600 font-medium flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-orange-600" />
                  Online Food (Ojol)
                </span>
                <span className="font-bold text-gray-900">
                  Rp {(ojolTotal || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full"
                  style={{
                    width: `${netSalesRevenue > 0 ? (ojolTotal / netSalesRevenue) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Top 5 Best Selling Drinks Leaderboard */}
        <div className="lg:col-span-2 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-gray-900 text-sm flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Menu Terlaris (Leaderboard)</span>
            </h3>
            <span className="text-xs text-gray-400">Periode Terpilih</span>
          </div>

          <div className="space-y-2.5">
            {topDrinks.map((drink, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-2xl bg-gray-50 border border-gray-100 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-lg font-black text-[11px] flex items-center justify-center ${
                      idx === 0
                        ? 'bg-amber-500 text-white'
                        : idx === 1
                        ? 'bg-gray-300 text-gray-800'
                        : idx === 2
                        ? 'bg-amber-700 text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <span className="font-bold text-gray-800">{drink.name}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-amber-600 mr-2">{drink.qty} Cup</span>
                  <span className="font-medium text-gray-500">
                    Rp {(drink.totalRevenue || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ))}
            {topDrinks.length === 0 && (
              <div className="py-8 text-center text-gray-400 text-xs">
                Belum ada data penjualan pada rentang waktu ini.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 30-Day Daily Revenue & Sales Trends Visualization using Recharts */}
      <DailyRevenue30DaysChart orders={orders} />

      {/* Sales Performance Chart: Recharts Chart Visualizing Daily or Weekly Sales Performance from Firebase */}
      <SalesSummarySection orders={orders} />

      {/* Dedicated Low-Stock Alert Widget */}
      <LowStockWidget
        menus={menus}
        categories={categories}
        threshold={threshold}
        onThresholdChange={onThresholdChange}
        onNavigateToMenuTab={onNavigateToMenuTab}
        onRestock={onRestock}
      />

      {/* Order History Section: Pulls historical completed transactions from Firebase */}
      <OrderHistoryDashboard
        title="Order History"
        orders={orders}
        maxHeight="480px"
        onNavigateToFullHistory={onNavigateToOrderHistory}
      />

      {/* Seed orders button if needed */}
      {orders.length === 0 && (
        <div className="text-center pt-4">
          <button
            onClick={handleSeedOrders}
            disabled={seeding}
            className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{seeding ? 'Menyiapkan...' : 'Muat Sampel Transaksi Demo (7 Hari)'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
