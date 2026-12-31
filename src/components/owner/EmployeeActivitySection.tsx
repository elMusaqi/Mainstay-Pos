import React, { useState, useMemo } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { StaffActivityLog, Order, Staff, AttendanceRecord } from '../../types';
import {
  Users,
  UserCheck,
  Clock,
  Timer,
  Zap,
  CheckCircle2,
  AlertCircle,
  LogIn,
  LogOut,
  Search,
  Filter,
  Calendar,
  Download,
  RefreshCw,
  Sparkles,
  Activity,
  Shield,
  Coffee,
  TrendingUp,
  Flame,
  ChevronRight,
  Eye,
  Camera,
  X,
  Play,
  RotateCcw
} from 'lucide-react';
import { formatProcessingDuration, getOrderProcessingTimeMinutes, logStaffActivity } from '../../lib/activityLogger';
import { downloadEmployeeActivityCsv } from '../../utils/exportEmployeeActivityCsv';

type SubViewMode = 'processing_times' | 'login_audit' | 'activity_stream';
type DateFilter = 'today' | '7days' | '30days' | 'all';

export default function EmployeeActivitySection() {
  const { staff, orders, attendance, staffActivity } = useDataStore();
  const { showToast, settings } = useStore();

  const [viewMode, setViewMode] = useState<SubViewMode>('processing_times');
  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activityTypeFilter, setActivityTypeFilter] = useState<string>('all');
  const [selectedSelfiePhoto, setSelectedSelfiePhoto] = useState<{ name: string; photo: string; time: string } | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Filter start time based on DateFilter
  const filterStartTime = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'today') {
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      return todayStart;
    }
    if (dateFilter === '7days') {
      return now.getTime() - 7 * 24 * 60 * 60 * 1000;
    }
    if (dateFilter === '30days') {
      return now.getTime() - 30 * 24 * 60 * 60 * 1000;
    }
    return 0; // 'all'
  }, [dateFilter]);

  // Merge Firebase staffActivity logs with attendance check-in/out records
  const allActivities = useMemo(() => {
    const combined: StaffActivityLog[] = [...staffActivity];

    // Convert attendance records into activity entries if not already present
    attendance.forEach((att) => {
      const alreadyHas = combined.some(
        (act) =>
          act.staffId === att.staffId &&
          Math.abs(act.timestamp - att.timestamp) < 5000 &&
          (act.type === 'attendance_checkin' || act.type === 'attendance_checkout')
      );
      if (!alreadyHas) {
        combined.push({
          id: `att-${att.id}`,
          staffId: att.staffId,
          staffName: att.staffName,
          role: 'Staff',
          type: att.type === 'Masuk' ? 'attendance_checkin' : 'attendance_checkout',
          timestamp: att.timestamp,
          details:
            att.type === 'Masuk'
              ? `Presensi Masuk Shift (${att.shiftScheduledStart || 'Normal'}${
                  att.tardinessMinutes > 0 ? `, Terlambat ${att.tardinessMinutes} mnt` : ', Tepat Waktu'
                })`
              : `Presensi Pulang Shift (${att.staffName})`,
          device: 'POS Terminal Camera'
        });
      }
    });

    // If there are completed orders without explicit activity log, seed activity stream
    orders
      .filter((o) => o.status === 'Completed')
      .forEach((order) => {
        const orderStaffId = order.completedByStaffId || order.staffId;
        const orderStaffName = order.completedByStaffName || order.staffName || 'Staff';
        const alreadyHas = combined.some((act) => act.orderId === order.id && act.type === 'order_completed');
        if (!alreadyHas && orderStaffId) {
          const compTime = order.completedAt || order.createdAt + 600000;
          const procMin = getOrderProcessingTimeMinutes(order);
          combined.push({
            id: `ord-comp-${order.id}`,
            staffId: orderStaffId,
            staffName: orderStaffName,
            role: 'Barista / Kitchen',
            type: 'order_completed',
            timestamp: compTime,
            orderId: order.id,
            processingTimeMinutes: procMin,
            details: `Menyelesaikan pesanan #${order.id} (${order.items?.length || 1} item) dalam ${formatProcessingDuration(procMin)}`
          });
        }
      });

    return combined.sort((a, b) => b.timestamp - a.timestamp);
  }, [staffActivity, attendance, orders]);

  // Filtered activities by date, staff, and search
  const filteredActivities = useMemo(() => {
    return allActivities.filter((act) => {
      if (act.timestamp < filterStartTime) return false;
      if (selectedStaffId !== 'all' && act.staffId !== selectedStaffId) return false;
      if (activityTypeFilter !== 'all') {
        if (activityTypeFilter === 'login' && act.type !== 'login' && act.type !== 'logout') return false;
        if (activityTypeFilter === 'attendance' && act.type !== 'attendance_checkin' && act.type !== 'attendance_checkout') return false;
        if (activityTypeFilter === 'order' && act.type !== 'order_processed' && act.type !== 'order_completed') return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = act.staffName.toLowerCase().includes(q);
        const matchDetails = (act.details || '').toLowerCase().includes(q);
        const matchOrder = (act.orderId || '').toLowerCase().includes(q);
        if (!matchName && !matchDetails && !matchOrder) return false;
      }
      return true;
    });
  }, [allActivities, filterStartTime, selectedStaffId, activityTypeFilter, searchQuery]);

  // Filtered orders for processing time analytics
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const orderTime = o.completedAt || o.createdAt;
      if (orderTime < filterStartTime) return false;
      if (selectedStaffId !== 'all') {
        const staffMatches = o.completedByStaffId === selectedStaffId || o.staffId === selectedStaffId;
        if (!staffMatches) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchId = o.id.toLowerCase().includes(q);
        const matchCustomer = (o.customerName || '').toLowerCase().includes(q);
        const matchStaff = (o.staffName || '').toLowerCase().includes(q) || (o.completedByStaffName || '').toLowerCase().includes(q);
        if (!matchId && !matchCustomer && !matchStaff) return false;
      }
      return true;
    });
  }, [orders, filterStartTime, selectedStaffId, searchQuery]);

  const completedOrders = useMemo(() => {
    return filteredOrders.filter((o) => o.status === 'Completed');
  }, [filteredOrders]);

  // Active Staff on Duty (Currently checked in or active)
  const activeStaffOnDuty = useMemo(() => {
    return staff.filter((s) => {
      const staffAtts = attendance
        .filter((a) => a.staffId === s.id)
        .sort((a, b) => b.timestamp - a.timestamp);
      const lastAtt = staffAtts[0];
      // On duty if last attendance is 'Masuk'
      return lastAtt && lastAtt.type === 'Masuk';
    });
  }, [staff, attendance]);

  // Top KPIs calculations
  const kpis = useMemo(() => {
    // Total logins in period
    const loginCount = filteredActivities.filter((a) => a.type === 'login' || a.type === 'attendance_checkin').length;

    // Average processing time
    let totalProcMin = 0;
    let validOrderCount = 0;
    completedOrders.forEach((o) => {
      const min = getOrderProcessingTimeMinutes(o);
      if (min > 0) {
        totalProcMin += min;
        validOrderCount++;
      }
    });
    const avgProcMin = validOrderCount > 0 ? totalProcMin / validOrderCount : 0;

    // SLA target compliance (< 12 mins)
    const targetSlaMinutes = 12;
    const ordersUnderTarget = completedOrders.filter((o) => {
      const min = getOrderProcessingTimeMinutes(o);
      return min <= targetSlaMinutes;
    }).length;
    const slaPercent = completedOrders.length > 0 ? Math.round((ordersUnderTarget / completedOrders.length) * 100) : 100;

    // Total Revenue handled
    const totalRevenueHandled = completedOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    return {
      activeStaffCount: activeStaffOnDuty.length,
      loginCount,
      avgProcMin,
      slaPercent,
      completedOrderCount: completedOrders.length,
      totalRevenueHandled
    };
  }, [filteredActivities, completedOrders, activeStaffOnDuty]);

  // Per-staff processing speed matrix
  const staffSpeedMatrix = useMemo(() => {
    const list: {
      staff: Staff;
      completedCount: number;
      avgDurationMin: number;
      fastCount: number;
      normalCount: number;
      slowCount: number;
      slaPercent: number;
      totalRevenue: number;
      lastActiveTime: number;
    }[] = [];

    staff.forEach((s) => {
      const staffOrders = completedOrders.filter(
        (o) => o.completedByStaffId === s.id || o.staffId === s.id
      );

      let totalMin = 0;
      let fast = 0;
      let normal = 0;
      let slow = 0;
      let revenue = 0;
      let latestTime = 0;

      staffOrders.forEach((o) => {
        const min = getOrderProcessingTimeMinutes(o);
        totalMin += min;
        if (min < 8) fast++;
        else if (min <= 15) normal++;
        else slow++;
        revenue += o.grandTotal || 0;
        const time = o.completedAt || o.createdAt;
        if (time > latestTime) latestTime = time;
      });

      const count = staffOrders.length;
      const avg = count > 0 ? totalMin / count : 0;
      const sla = count > 0 ? Math.round(((fast + normal) / count) * 100) : 100;

      list.push({
        staff: s,
        completedCount: count,
        avgDurationMin: avg,
        fastCount: fast,
        normalCount: normal,
        slowCount: slow,
        slaPercent: sla,
        totalRevenue: revenue,
        lastActiveTime: latestTime
      });
    });

    return list.sort((a, b) => b.completedCount - a.completedCount);
  }, [staff, completedOrders]);

  // Simulation handler to demonstrate live Firebase activity
  const handleSimulateLiveActivity = async () => {
    if (staff.length === 0) {
      showToast('Tidak ada data pegawai untuk simulasi');
      return;
    }
    setIsSimulating(true);
    try {
      const randomStaff = staff[Math.floor(Math.random() * staff.length)];
      const randomMinutes = Math.round((4 + Math.random() * 8) * 10) / 10;
      const mockOrderId = `ORD-${Date.now().toString().slice(-5)}`;

      await logStaffActivity({
        staffId: randomStaff.id,
        staffName: randomStaff.name,
        role: randomStaff.role || 'Barista',
        type: 'order_completed',
        orderId: mockOrderId,
        processingTimeMinutes: randomMinutes,
        details: `Simulasi: Menyelesaikan pesanan kilat #${mockOrderId} dalam ${formatProcessingDuration(randomMinutes)}`
      });

      showToast(`Aktivitas baru berhasil dicatat di Firebase untuk ${randomStaff.name}!`);
    } catch (err: any) {
      alert('Gagal mencatat aktivitas simulasi: ' + err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleExportCsv = () => {
    downloadEmployeeActivityCsv({
      activities: filteredActivities,
      orders: completedOrders,
      staffMembers: staff,
      filterLabel:
        dateFilter === 'today'
          ? 'Hari Ini'
          : dateFilter === '7days'
          ? '7 Hari Terakhir'
          : dateFilter === '30days'
          ? '30 Hari Terakhir'
          : 'Semua Data',
      storeName: settings?.name || 'Mainstay Drink'
    });
    showToast('Laporan aktivitas & waktu proses berhasil diunduh (CSV)');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. Header & Control Bar */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Activity className="w-3 h-3 text-amber-600 animate-pulse" />
              <span>Firebase User Activity Tracking</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>Real-time Sync Active</span>
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Aktivitas Karyawan & Waktu Pemrosesan Pesanan
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5 max-w-3xl">
            Pantau sesi login staf, durasi kerja aktif, kecepatan penyajian order dapur/barista, dan SLA kepuasan pelanggan secara real-time dari Firebase.
          </p>
        </div>

        {/* Global Controls: Date Filter, Staff Filter, Export, Sim */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Filter Pills */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold text-gray-600">
            {(['today', '7days', '30days', 'all'] as DateFilter[]).map((period) => (
              <button
                key={period}
                onClick={() => setDateFilter(period)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  dateFilter === period
                    ? 'bg-white text-gray-900 shadow-xs font-black'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {period === 'today' ? 'Hari Ini' : period === '7days' ? '7 Hari' : period === '30days' ? '30 Hari' : 'Semua'}
              </button>
            ))}
          </div>

          {/* Export CSV */}
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-2xl text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            title="Download laporan performa dan login staf dalam format CSV"
          >
            <Download className="w-4 h-4 text-amber-700" />
            <span className="hidden sm:inline">Ekspor CSV</span>
          </button>

          {/* Test Live Event */}
          <button
            onClick={handleSimulateLiveActivity}
            disabled={isSimulating}
            className="flex items-center gap-1.5 px-3 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-2xl text-xs font-semibold transition-colors cursor-pointer"
            title="Kirimkan event aktivitas simulasi untuk menguji real-time tracking"
          >
            <Sparkles className={`w-3.5 h-3.5 text-amber-600 ${isSimulating ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">Tes Event Live</span>
          </button>
        </div>
      </div>

      {/* 2. Top Executive KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* KPI 1: Karyawan On Duty */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Karyawan On-Duty</span>
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black text-gray-900">{kpis.activeStaffCount}</span>
              <span className="text-xs font-bold text-gray-400">/ {staff.length} Terdaftar</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              {activeStaffOnDuty.length > 0 ? (
                <div className="flex items-center gap-1 overflow-hidden">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-emerald-700 font-semibold truncate">
                    {activeStaffOnDuty.map((s) => s.name.split(' ')[0]).join(', ')} aktif
                  </span>
                </div>
              ) : (
                <span className="text-gray-400">Belum ada staf check-in shift</span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 2: Rata-rata Waktu Proses */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Rata-Rata Waktu Proses</span>
            <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Timer className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black text-amber-600">
                {kpis.avgProcMin > 0 ? formatProcessingDuration(kpis.avgProcMin) : '0m 00s'}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-100/60 text-amber-900">
                SLA: {kpis.slaPercent}%
              </span>
            </div>
            <p className="mt-2 text-xs text-gray-500 flex items-center gap-1">
              <TargetIndicator minutes={kpis.avgProcMin} />
            </p>
          </div>
        </div>

        {/* KPI 3: Sesi Login & Kehadiran */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Aktivitas Sesi & Login</span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <LogIn className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black text-gray-900">{kpis.loginCount}</span>
              <span className="text-xs font-bold text-gray-400">Sesi tercatat</span>
            </div>
            <p className="mt-2 text-xs text-gray-500 flex items-center gap-1">
              <span className="font-semibold text-blue-700">{filteredActivities.length} total event</span> di Firebase
            </p>
          </div>
        </div>

        {/* KPI 4: Pesanan Selesai Ditangani */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Pesanan Terselesaikan</span>
            <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Coffee className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black text-gray-900">{kpis.completedOrderCount}</span>
              <span className="text-xs font-bold text-gray-400">Order</span>
            </div>
            <p className="mt-2 text-xs text-purple-700 font-semibold truncate">
              Rp {kpis.totalRevenueHandled.toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Sub-View Switcher Navigation & Search Filter */}
      <div className="bg-white p-3 sm:p-4 rounded-3xl border border-gray-100 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* View Tabs */}
        <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold w-full md:w-auto overflow-x-auto no-scrollbar">
          <button
            onClick={() => setViewMode('processing_times')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'processing_times'
                ? 'bg-white text-amber-700 shadow-xs font-black'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Timer className="w-4 h-4" />
            <span>Waktu Pemrosesan Pesanan</span>
          </button>

          <button
            onClick={() => setViewMode('login_audit')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'login_audit'
                ? 'bg-white text-amber-700 shadow-xs font-black'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Audit Login & Sesi Staf</span>
          </button>

          <button
            onClick={() => setViewMode('activity_stream')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'activity_stream'
                ? 'bg-white text-amber-700 shadow-xs font-black'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Stream Aktivitas Real-Time ({filteredActivities.length})</span>
          </button>
        </div>

        {/* Filter Controls: Staff Select & Search */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Select Staff */}
          <div className="relative">
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="appearance-none bg-gray-50 border border-gray-200 text-gray-800 text-xs font-semibold rounded-2xl px-3 py-2 pr-8 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30 cursor-pointer"
            >
              <option value="all">Semua Karyawan ({staff.length})</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role || 'Staff'})
                </option>
              ))}
            </select>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none rotate-90" />
          </div>

          {/* Search Box */}
          <div className="relative flex-1 md:w-56">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari order, nama, detail..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 text-gray-800 text-xs rounded-2xl pl-8 pr-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. SUB-VIEW 1: WAKTU PEMROSESAN PESANAN (ORDER PROCESSING SPEED) */}
      {viewMode === 'processing_times' && (
        <div className="space-y-6">
          {/* Speed Benchmark Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-emerald-50/70 border border-emerald-200/80 p-3.5 rounded-2xl">
              <div className="flex items-center gap-1.5 text-emerald-800 text-xs font-bold mb-1">
                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                <span>Kilat (&lt; 8 Menit)</span>
              </div>
              <p className="text-xl font-black text-emerald-950">
                {completedOrders.filter((o) => getOrderProcessingTimeMinutes(o) < 8).length}
                <span className="text-xs font-normal text-emerald-700 ml-1">Pesanan</span>
              </p>
            </div>

            <div className="bg-blue-50/70 border border-blue-200/80 p-3.5 rounded-2xl">
              <div className="flex items-center gap-1.5 text-blue-800 text-xs font-bold mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Standar (8 - 15 Menit)</span>
              </div>
              <p className="text-xl font-black text-blue-950">
                {
                  completedOrders.filter((o) => {
                    const m = getOrderProcessingTimeMinutes(o);
                    return m >= 8 && m <= 15;
                  }).length
                }
                <span className="text-xs font-normal text-blue-700 ml-1">Pesanan</span>
              </p>
            </div>

            <div className="bg-amber-50/70 border border-amber-200/80 p-3.5 rounded-2xl">
              <div className="flex items-center gap-1.5 text-amber-800 text-xs font-bold mb-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Menengah (15 - 20 Menit)</span>
              </div>
              <p className="text-xl font-black text-amber-950">
                {
                  completedOrders.filter((o) => {
                    const m = getOrderProcessingTimeMinutes(o);
                    return m > 15 && m <= 20;
                  }).length
                }
                <span className="text-xs font-normal text-amber-700 ml-1">Pesanan</span>
              </p>
            </div>

            <div className="bg-rose-50/70 border border-rose-200/80 p-3.5 rounded-2xl">
              <div className="flex items-center gap-1.5 text-rose-800 text-xs font-bold mb-1">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                <span>Overdue (&gt; 20 Menit)</span>
              </div>
              <p className="text-xl font-black text-rose-950">
                {completedOrders.filter((o) => getOrderProcessingTimeMinutes(o) > 20).length}
                <span className="text-xs font-normal text-rose-700 ml-1">Pesanan</span>
              </p>
            </div>
          </div>

          {/* Leaderboard Table: Performa Waktu Pemrosesan per Staf */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-base">Matriks Kinerja & Kecepatan Layanan per Staf</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Tolak ukur rata-rata waktu tunggu dan penyelesaian pesanan per barista/kasir.
                </p>
              </div>
              <span className="text-xs font-bold text-gray-500 bg-gray-100 px-3 py-1 rounded-xl">
                {staffSpeedMatrix.length} Staf
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-gray-500 font-bold uppercase tracking-wider">
                    <th className="p-4">Nama Staf & Posisi</th>
                    <th className="p-4 text-center">Status Shift</th>
                    <th className="p-4 text-center">Pesanan Selesai</th>
                    <th className="p-4 text-center">Rata-Rata Waktu</th>
                    <th className="p-4">Kepatuhan SLA (&lt;15m)</th>
                    <th className="p-4 text-center">Distribusi Kecepatan</th>
                    <th className="p-4 text-right">Total Nilai Order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {staffSpeedMatrix.map((item, idx) => {
                    const isOnDuty = activeStaffOnDuty.some((s) => s.id === item.staff.id);
                    return (
                      <tr key={item.staff.id} className="hover:bg-amber-50/20 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs">
                              {item.staff.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-gray-900 flex items-center gap-1.5">
                                <span>{item.staff.name}</span>
                                {idx === 0 && item.completedCount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-amber-100 text-amber-800 font-black flex items-center gap-0.5">
                                    <Flame className="w-3 h-3 text-amber-600" />
                                    <span>Top Barista</span>
                                  </span>
                                )}
                              </div>
                              <span className="text-gray-400 text-[11px]">{item.staff.role || 'Staff Kasir'}</span>
                            </div>
                          </div>
                        </td>

                        <td className="p-4 text-center">
                          {isOnDuty ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span>Aktif Bekerja</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-500">
                              <span>Off-Duty</span>
                            </span>
                          )}
                        </td>

                        <td className="p-4 text-center font-bold text-gray-900 text-sm">
                          {item.completedCount}
                        </td>

                        <td className="p-4 text-center">
                          {item.completedCount > 0 ? (
                            <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-gray-100 text-gray-900">
                              {formatProcessingDuration(item.avgDurationMin)}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>

                        <td className="p-4">
                          <div className="w-36">
                            <div className="flex items-center justify-between text-[11px] mb-1 font-bold">
                              <span className={item.slaPercent >= 80 ? 'text-emerald-700' : 'text-amber-700'}>
                                {item.slaPercent}%
                              </span>
                              <span className="text-gray-400 font-normal">Target: 85%</span>
                            </div>
                            <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  item.slaPercent >= 90
                                    ? 'bg-emerald-500'
                                    : item.slaPercent >= 75
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${item.slaPercent}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="p-4 text-center">
                          <div className="inline-flex items-center gap-1 text-[11px] font-medium">
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700" title="Cepat (<8m)">
                              ⚡ {item.fastCount}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700" title="Standar (8-15m)">
                              ✅ {item.normalCount}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700" title="Lambat (>15m)">
                              ⚠️ {item.slowCount}
                            </span>
                          </div>
                        </td>

                        <td className="p-4 text-right font-bold text-gray-900">
                          Rp {item.totalRevenue.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    );
                  })}
                  {staffSpeedMatrix.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-gray-400">
                        Belum ada data staf terdaftar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daftar Pesanan Selesai & Breakdown Waktu */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-base">Riwayat Pesanan & Analisis Durasi Saji</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Detail waktu pembuatan per pesanan dari order diterima hingga selesai diserahkan ke pelanggan.
                </p>
              </div>
              <span className="text-xs font-bold text-gray-500 bg-gray-100 px-3 py-1 rounded-xl">
                {completedOrders.length} Pesanan
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {completedOrders.slice(0, 15).map((order) => {
                const procMin = getOrderProcessingTimeMinutes(order);
                const isFast = procMin < 8;
                const isNormal = procMin >= 8 && procMin <= 15;
                const isSlow = procMin > 15;

                const orderStaffName = order.completedByStaffName || order.staffName || 'Staff';
                const createdDate = new Date(order.createdAt);
                const completedDate = new Date(order.completedAt || order.createdAt + procMin * 60000);

                return (
                  <div key={order.id} className="p-4 sm:p-5 hover:bg-gray-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isFast ? 'bg-emerald-100 text-emerald-700' : isNormal ? 'bg-blue-100 text-blue-700' : 'bg-rose-100 text-rose-700'
                      }`}>
                        {isFast ? <Zap className="w-5 h-5" /> : isNormal ? <Clock className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900 text-sm">#{order.id}</span>
                          <span className="text-xs text-gray-500">({order.customerName || 'Pelanggan'})</span>
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-gray-100 text-gray-600">
                            {order.type}
                          </span>
                          {order.tableNumber && (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                              Meja {order.tableNumber}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-3">
                          <span>
                            Diterima: <span className="font-medium text-gray-700">{createdDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                          </span>
                          <span>•</span>
                          <span>
                            Selesai: <span className="font-medium text-gray-700">{completedDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                          </span>
                          <span>•</span>
                          <span>
                            Ditangani: <span className="font-bold text-amber-800">{orderStaffName}</span>
                          </span>
                        </div>

                        <div className="text-[11px] text-gray-400 mt-1 truncate max-w-lg">
                          {order.items?.map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-black px-2.5 py-1 rounded-xl font-mono ${
                          isFast
                            ? 'bg-emerald-100 text-emerald-800'
                            : isNormal
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {formatProcessingDuration(procMin)}
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${
                          isFast ? 'text-emerald-700' : isNormal ? 'text-blue-700' : 'text-rose-700'
                        }`}>
                          {isFast ? 'Kilat' : isNormal ? 'Standar' : 'Overdue'}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-gray-900">
                        Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                );
              })}

              {completedOrders.length === 0 && (
                <div className="p-8 text-center text-gray-400 text-sm">
                  Tidak ada data pesanan selesai pada periode yang dipilih.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. SUB-VIEW 2: AUDIT & HISTORI LOGIN STAFF */}
      {viewMode === 'login_audit' && (
        <div className="space-y-6">
          {/* Active Shift & Live Session Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <span>Sesi Aktif Karyawan Saat Ini (On-Duty)</span>
              </h3>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
                {activeStaffOnDuty.length} Karyawan Aktif
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeStaffOnDuty.map((s) => {
                const staffAtts = attendance
                  .filter((a) => a.staffId === s.id)
                  .sort((a, b) => b.timestamp - a.timestamp);
                const checkIn = staffAtts[0];
                const checkInTime = checkIn ? new Date(checkIn.timestamp) : null;
                const elapsedHours = checkIn ? Math.floor((Date.now() - checkIn.timestamp) / 3600000) : 0;
                const elapsedMinutes = checkIn ? Math.floor(((Date.now() - checkIn.timestamp) % 3600000) / 60000) : 0;

                return (
                  <div key={s.id} className="bg-white p-4 sm:p-5 rounded-3xl border border-emerald-200/80 shadow-xs ring-2 ring-emerald-500/10">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-sm shrink-0 relative shadow-2xs">
                          {s.name.slice(0, 2).toUpperCase()}
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white" />
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-900 text-sm">{s.name}</h4>
                          <span className="text-xs text-gray-500 font-medium">{s.role || 'Staff / Barista'}</span>
                          <div className="text-[11px] text-gray-400 mt-0.5">Shift: {s.shiftHours || '08:00 - 16:00'}</div>
                        </div>
                      </div>

                      {checkIn?.photo && (
                        <button
                          onClick={() =>
                            setSelectedSelfiePhoto({
                              name: s.name,
                              photo: checkIn.photo,
                              time: checkInTime?.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) || ''
                            })
                          }
                          className="p-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors cursor-pointer"
                          title="Lihat foto selfie presensi masuk"
                        >
                          <Camera className="w-4 h-4 text-gray-700" />
                        </button>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-gray-400 block text-[10px]">WAKTU CHECK-IN</span>
                        <span className="font-bold text-gray-800">
                          {checkInTime ? checkInTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}
                        </span>
                      </div>

                      <div className="text-center">
                        <span className="text-gray-400 block text-[10px]">DURASI BEKERJA</span>
                        <span className="font-bold text-emerald-700 font-mono">
                          {elapsedHours}j {elapsedMinutes}m
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-gray-400 block text-[10px]">STATUS</span>
                        {checkIn && checkIn.tardinessMinutes > 0 ? (
                          <span className="text-amber-700 font-bold text-[11px]">
                            +Terlambat {checkIn.tardinessMinutes}m
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-bold text-[11px]">Tepat Waktu</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {activeStaffOnDuty.length === 0 && (
                <div className="col-span-full bg-white p-8 rounded-3xl border border-gray-100 text-center text-gray-400">
                  <Clock className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                  <p className="font-semibold text-gray-700">Tidak ada staf yang sedang check-in saat ini</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Staf dapat melakukan presensi selfie dan login PIN melalui layar POS Kasir.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Audit Log Table: Seluruh Riwayat Login & Presensi */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-gray-900 text-base">Audit Log Login & Kehadiran (Firebase)</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Catatan historis seluruh sesi login PIN, logout, dan presensi selfie staf.
                </p>
              </div>

              {/* Activity Type Filter */}
              <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold text-gray-600">
                <button
                  onClick={() => setActivityTypeFilter('all')}
                  className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${
                    activityTypeFilter === 'all' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  Semua
                </button>
                <button
                  onClick={() => setActivityTypeFilter('login')}
                  className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${
                    activityTypeFilter === 'login' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  Login/Logout
                </button>
                <button
                  onClick={() => setActivityTypeFilter('attendance')}
                  className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${
                    activityTypeFilter === 'attendance' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  Presensi
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-gray-500 font-bold uppercase tracking-wider">
                    <th className="p-4">Waktu (WIB)</th>
                    <th className="p-4">Nama Karyawan</th>
                    <th className="p-4 text-center">Tipe Event</th>
                    <th className="p-4">Keterangan / Detail Aktivitas</th>
                    <th className="p-4">Perangkat / Terminal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredActivities
                    .filter((a) => a.type !== 'order_processed' && a.type !== 'order_completed')
                    .slice(0, 30)
                    .map((act) => {
                      const d = new Date(act.timestamp);
                      const isLogin = act.type === 'login';
                      const isLogout = act.type === 'logout';
                      const isCheckin = act.type === 'attendance_checkin';
                      const isCheckout = act.type === 'attendance_checkout';

                      return (
                        <tr key={act.id} className="hover:bg-gray-50/70 transition-colors">
                          <td className="p-4 font-mono text-gray-600">
                            <div>{d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                            <div className="text-[10px] text-gray-400">{d.toLocaleDateString('id-ID', { dateStyle: 'medium' })}</div>
                          </td>

                          <td className="p-4">
                            <div className="font-bold text-gray-900">{act.staffName}</div>
                            <span className="text-gray-400 text-[11px]">{act.role || 'Staff'}</span>
                          </td>

                          <td className="p-4 text-center">
                            {isLogin && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                <LogIn className="w-3 h-3" />
                                <span>Login POS</span>
                              </span>
                            )}
                            {isLogout && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200">
                                <LogOut className="w-3 h-3" />
                                <span>Logout</span>
                              </span>
                            )}
                            {isCheckin && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <UserCheck className="w-3 h-3" />
                                <span>Presensi Masuk</span>
                              </span>
                            )}
                            {isCheckout && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                <Clock className="w-3 h-3" />
                                <span>Presensi Pulang</span>
                              </span>
                            )}
                          </td>

                          <td className="p-4 text-gray-700">
                            <span>{act.details || '-'}</span>
                          </td>

                          <td className="p-4 text-gray-400 text-[11px]">
                            {act.device || 'POS Web App'}
                          </td>
                        </tr>
                      );
                    })}

                  {filteredActivities.filter((a) => a.type !== 'order_processed' && a.type !== 'order_completed').length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-400">
                        Belum ada aktivitas login atau presensi yang tercatat untuk filter ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. SUB-VIEW 3: LIVE FIREBASE ACTIVITY STREAM */}
      {viewMode === 'activity_stream' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <span>Live Feed Aktivitas Pengguna & Pesanan</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Urutan kronologis seluruh aksi staff di sistem (Login, Presensi, Pembuatan Order, Penyelesaian Order).
              </p>
            </div>
            <span className="text-xs font-bold text-gray-500 bg-gray-100 px-3 py-1 rounded-xl">
              {filteredActivities.length} Aksi Terdata
            </span>
          </div>

          <div className="p-4 sm:p-6 divide-y divide-gray-100">
            {filteredActivities.slice(0, 40).map((act) => {
              const d = new Date(act.timestamp);
              const isLogin = act.type === 'login';
              const isLogout = act.type === 'logout';
              const isCheckin = act.type === 'attendance_checkin';
              const isCheckout = act.type === 'attendance_checkout';
              const isOrderComp = act.type === 'order_completed';
              const isOrderProc = act.type === 'order_processed';

              return (
                <div key={act.id} className="py-3.5 flex items-start gap-3.5 hover:bg-gray-50/50 rounded-2xl px-2 transition-colors">
                  <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                    isLogin
                      ? 'bg-blue-100 text-blue-700'
                      : isLogout
                      ? 'bg-gray-100 text-gray-600'
                      : isCheckin
                      ? 'bg-emerald-100 text-emerald-700'
                      : isCheckout
                      ? 'bg-purple-100 text-purple-700'
                      : isOrderComp
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-teal-100 text-teal-700'
                  }`}>
                    {isLogin && <LogIn className="w-4 h-4" />}
                    {isLogout && <LogOut className="w-4 h-4" />}
                    {isCheckin && <UserCheck className="w-4 h-4" />}
                    {isCheckout && <Clock className="w-4 h-4" />}
                    {isOrderComp && <Timer className="w-4 h-4" />}
                    {isOrderProc && <Coffee className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-gray-900 text-xs sm:text-sm flex items-center gap-2">
                        <span>{act.staffName}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                          {act.role || 'Staff'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-gray-400 shrink-0">
                        {d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>

                    <p className="text-xs text-gray-700 mt-1">
                      {act.details}
                    </p>

                    {act.processingTimeMinutes && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                          Waktu Proses: {formatProcessingDuration(act.processingTimeMinutes)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredActivities.length === 0 && (
              <div className="py-12 text-center text-gray-400">
                <Activity className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="font-semibold text-gray-700">Belum ada aktivitas yang tercatat</p>
                <p className="text-xs text-gray-400 mt-1">
                  Aktivitas staf seperti login dan pemrosesan pesanan akan otomatis muncul secara langsung di sini.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selfie Photo Modal */}
      {selectedSelfiePhoto && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-gray-100 relative animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setSelectedSelfiePhoto(null)}
              className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-gray-900 text-base mb-1">Selfie Kehadiran Shift</h3>
            <p className="text-xs text-gray-500 mb-4">
              {selectedSelfiePhoto.name} • Pukul {selectedSelfiePhoto.time} WIB
            </p>

            <div className="w-full aspect-square rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 mb-4">
              <img
                src={selectedSelfiePhoto.photo}
                alt="Selfie Presensi"
                className="w-full h-full object-cover"
              />
            </div>

            <button
              onClick={() => setSelectedSelfiePhoto(null)}
              className="w-full py-2.5 bg-gray-900 text-white rounded-2xl text-xs font-bold hover:bg-gray-800 transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TargetIndicator({ minutes }: { minutes: number }) {
  if (minutes === 0) return <span>Belum ada pesanan selesai</span>;
  if (minutes <= 10) {
    return (
      <span className="text-emerald-700 font-bold flex items-center gap-1">
        <Zap className="w-3.5 h-3.5" />
        <span>Sangat Cepat (&lt; 10m target)</span>
      </span>
    );
  }
  if (minutes <= 15) {
    return (
      <span className="text-amber-700 font-bold flex items-center gap-1">
        <Clock className="w-3.5 h-3.5" />
        <span>Sesuai Standar Layanan (&le; 15m)</span>
      </span>
    );
  }
  return (
    <span className="text-rose-700 font-bold flex items-center gap-1">
      <AlertCircle className="w-3.5 h-3.5" />
      <span>Perlu Peningkatan Kecepatan (&gt; 15m)</span>
    </span>
  );
}
