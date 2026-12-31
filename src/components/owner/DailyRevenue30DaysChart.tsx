import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell
} from 'recharts';
import { Order } from '../../types';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  DollarSign,
  BarChart3,
  ArrowUpRight,
  Activity,
  Award,
  Download,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  Table as TableIcon,
  Coffee,
  Info,
  CheckCircle2,
  Filter
} from 'lucide-react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord } from '../../lib/db';

export interface DailyRevenue30DaysChartProps {
  orders: Order[];
}

export type ViewMode = 'area_trend' | 'bar_trend' | 'revenue_volume';
export type DayFilter = 'all' | 'weekend' | 'weekday';

export interface DailyPoint {
  dateKey: string; // YYYY-MM-DD
  dayName: string; // Sen, Sel, Rab, Kam, Jum, Sab, Min
  dayNumber: number; // 1-31
  monthName: string; // Jan, Feb, ...
  axisLabel: string; // e.g. "15 Agu"
  fullDateLabel: string; // e.g. "Sabtu, 15 Agustus 2026"
  isWeekend: boolean;
  revenue: number;
  orderCount: number;
  cups: number;
  aov: number; // Average Order Value
  cashRevenue: number;
  qrisRevenue: number;
  ojolRevenue: number;
  movingAverage7: number; // 7-day Simple Moving Average (SMA-7)
  varianceFromMeanPercent: number; // % above or below 30-day mean
  isPeakDay: boolean;
  isLowestDay: boolean;
  isToday: boolean;
}

export default function DailyRevenue30DaysChart({ orders }: DailyRevenue30DaysChartProps) {
  const { showToast } = useStore();
  const [viewMode, setViewMode] = useState<ViewMode>('area_trend');
  const [dayFilter, setDayFilter] = useState<DayFilter>('all');
  const [showTable, setShowTable] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<DailyPoint | null>(null);

  // Helper to safely parse order timestamps
  const getOrderTimestamp = (o: Order): number => {
    if (typeof o.createdAt === 'number') return o.createdAt;
    if (!o.createdAt) return 0;
    const t = new Date(o.createdAt).getTime();
    return isNaN(t) ? 0 : t;
  };

  // Compute 30-day continuous dataset and sales trend metrics
  const {
    points30Days,
    filteredPoints,
    total30DayRevenue,
    total30DayOrders,
    total30DayCups,
    averageDailyRevenue,
    averageAov,
    peakDay,
    lowestDay,
    growthPercent14Days,
    trendTrajectory,
    weekendAverage,
    weekdayAverage,
    weekendLiftPercent,
    activeDaysWithSales
  } = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Void');
    const now = new Date();

    // 1. Build exact 30-day array (index 29 down to 0)
    const rawDays: Omit<DailyPoint, 'movingAverage7' | 'varianceFromMeanPercent' | 'isPeakDay' | 'isLowestDay'>[] = [];

    for (let i = 29; i >= 0; i--) {
      const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0).getTime();
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999).getTime();

      const dayOrders = validOrders.filter((o) => {
        const t = getOrderTimestamp(o);
        return t >= startOfDay && t <= endOfDay;
      });

      const dayRevenue = dayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
      const dayOrderCount = dayOrders.length;
      const dayCups = dayOrders.reduce((sum, o) => {
        return sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0);
      }, 0);

      const dayCash = dayOrders.filter((o) => o.paymentMethod === 'Cash').reduce((sum, o) => sum + (o.grandTotal || 0), 0);
      const dayQris = dayOrders.filter((o) => o.paymentMethod === 'QRIS').reduce((sum, o) => sum + (o.grandTotal || 0), 0);
      const dayOjol = dayOrders
        .filter((o) => ['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type))
        .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

      const dayOfWeek = targetDate.getDay(); // 0 = Sunday, 6 = Saturday
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const dayName = targetDate.toLocaleDateString('id-ID', { weekday: 'short' });
      const monthName = targetDate.toLocaleDateString('id-ID', { month: 'short' });
      const dayNumber = targetDate.getDate();
      const dateKey = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;

      rawDays.push({
        dateKey,
        dayName,
        dayNumber,
        monthName,
        axisLabel: `${dayNumber} ${monthName}`,
        fullDateLabel: targetDate.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }),
        isWeekend,
        revenue: dayRevenue,
        orderCount: dayOrderCount,
        cups: dayCups,
        aov: dayOrderCount > 0 ? Math.round(dayRevenue / dayOrderCount) : 0,
        cashRevenue: dayCash,
        qrisRevenue: dayQris,
        ojolRevenue: dayOjol,
        isToday: i === 0
      });
    }

    // 2. Compute 30-day Totals & Mean
    const totalRevenue = rawDays.reduce((acc, p) => acc + p.revenue, 0);
    const totalOrders = rawDays.reduce((acc, p) => acc + p.orderCount, 0);
    const totalCups = rawDays.reduce((acc, p) => acc + p.cups, 0);
    const avgDailyRev = Math.round(totalRevenue / 30);
    const avgAov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
    const activeDaysCount = rawDays.filter((d) => d.revenue > 0).length;

    // Find Max & Min
    let maxDay = rawDays[0];
    let minDayWithSales = rawDays[0];
    for (const d of rawDays) {
      if (d.revenue > maxDay.revenue) maxDay = d;
      if (d.revenue > 0 && (minDayWithSales.revenue === 0 || d.revenue < minDayWithSales.revenue)) {
        minDayWithSales = d;
      }
    }

    // 3. Compute 7-Day Simple Moving Average (SMA-7) & Variance from 30-Day Mean
    const finalPoints: DailyPoint[] = rawDays.map((point, idx) => {
      // 7-day window up to current index
      const windowStart = Math.max(0, idx - 6);
      const windowItems = rawDays.slice(windowStart, idx + 1);
      const windowSum = windowItems.reduce((sum, item) => sum + item.revenue, 0);
      const movingAvg = Math.round(windowSum / windowItems.length);

      const variancePercent = avgDailyRev > 0
        ? Math.round(((point.revenue - avgDailyRev) / avgDailyRev) * 100)
        : 0;

      return {
        ...point,
        movingAverage7: movingAvg,
        varianceFromMeanPercent: variancePercent,
        isPeakDay: maxDay.revenue > 0 && point.dateKey === maxDay.dateKey,
        isLowestDay: minDayWithSales.revenue > 0 && point.dateKey === minDayWithSales.dateKey
      };
    });

    // 4. Trend Analysis: Recent 14 Days vs Prior 14 Days Growth Rate
    const firstHalfDays = rawDays.slice(0, 15);
    const secondHalfDays = rawDays.slice(15, 30);
    const firstHalfRev = firstHalfDays.reduce((sum, d) => sum + d.revenue, 0);
    const secondHalfRev = secondHalfDays.reduce((sum, d) => sum + d.revenue, 0);

    let growthPercent = 0;
    if (firstHalfRev > 0) {
      growthPercent = Math.round(((secondHalfRev - firstHalfRev) / firstHalfRev) * 100);
    } else if (secondHalfRev > 0) {
      growthPercent = 100;
    }

    let trajectory: 'uptrend' | 'downtrend' | 'steady' = 'steady';
    if (growthPercent >= 5) {
      trajectory = 'uptrend';
    } else if (growthPercent <= -5) {
      trajectory = 'downtrend';
    }

    // 5. Weekend vs Weekday Pattern
    const weekendDays = rawDays.filter((d) => d.isWeekend);
    const weekdayDays = rawDays.filter((d) => !d.isWeekend);
    const weekendSum = weekendDays.reduce((sum, d) => sum + d.revenue, 0);
    const weekdaySum = weekdayDays.reduce((sum, d) => sum + d.revenue, 0);
    const weekendAvg = weekendDays.length > 0 ? Math.round(weekendSum / weekendDays.length) : 0;
    const weekdayAvg = weekdayDays.length > 0 ? Math.round(weekdaySum / weekdayDays.length) : 0;
    const weekendLift = weekdayAvg > 0 ? Math.round(((weekendAvg - weekdayAvg) / weekdayAvg) * 100) : 0;

    // 6. Apply UI Day Filter
    const filtered = finalPoints.filter((p) => {
      if (dayFilter === 'weekend') return p.isWeekend;
      if (dayFilter === 'weekday') return !p.isWeekend;
      return true;
    });

    return {
      points30Days: finalPoints,
      filteredPoints: filtered,
      total30DayRevenue: totalRevenue,
      total30DayOrders: totalOrders,
      total30DayCups: totalCups,
      averageDailyRevenue: avgDailyRev,
      averageAov: avgAov,
      peakDay: maxDay.revenue > 0 ? maxDay : null,
      lowestDay: minDayWithSales.revenue > 0 ? minDayWithSales : null,
      growthPercent14Days: growthPercent,
      trendTrajectory: trajectory,
      weekendAverage: weekendAvg,
      weekdayAverage: weekdayAvg,
      weekendLiftPercent: weekendLift,
      activeDaysWithSales: activeDaysCount
    };
  }, [orders, dayFilter]);

  // Format Rupiah for chart axes
  const formatYAxisRupiah = (val: number) => {
    if (val === 0) return '0';
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}jt`;
    if (val >= 1000) return `${Math.round(val / 1000)}k`;
    return String(val);
  };

  // 1-Click Realistic 30-Day Seed Data to instantly showcase trend capabilities
  const handleSeed30DayOrders = async () => {
    setIsSeeding(true);
    try {
      const now = new Date();
      // Realistic base curve with weekend spikes, steady growth, and natural fluctuations
      const baseRevenues = [
        380000, 420000, 410000, 490000, 780000, 890000, 720000, // Week 1 (Mon-Sun)
        450000, 480000, 510000, 560000, 850000, 980000, 810000, // Week 2
        520000, 540000, 580000, 620000, 960000, 1150000, 910000, // Week 3
        590000, 630000, 670000, 710000, 1120000, 1340000, 1020000, // Week 4
        660000, 720000 // Days 29 & 30
      ];

      const sampleNames = ['Andi', 'Siti', 'Budi', 'Rina', 'Eko', 'Dewi', 'Rian', 'Maya', 'Dian', 'Fajar'];

      for (let i = 29; i >= 0; i--) {
        const targetDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const targetDailyTotal = baseRevenues[29 - i] || 500000;
        const transactionsForDay = Math.floor(targetDailyTotal / 26000); // ~15-50 orders per day

        for (let j = 0; j < Math.min(transactionsForDay, 6); j++) {
          const itemPrice = Math.round(targetDailyTotal / Math.min(transactionsForDay, 6));
          const orderTime = new Date(targetDay).setHours(9 + (j * 2) % 12, (j * 17) % 60, 0, 0);

          await addRecord<Order>('orders', {
            type: j % 4 === 0 ? 'GoFood' : 'Walk-in',
            status: 'Completed',
            items: [
              {
                id: `item-seed-30d-${i}-${j}`,
                menuId: 'menu-kopi-aren',
                name: j % 2 === 0 ? 'Kopi Susu Gula Aren' : 'Caramel Macchiato Signature',
                price: itemPrice,
                quantity: 1
              }
            ],
            subtotal: itemPrice,
            discount: 0,
            tax: 0,
            grandTotal: itemPrice,
            paymentMethod: j % 2 === 0 ? 'QRIS' : 'Cash',
            customerName: `${sampleNames[(i + j) % sampleNames.length]} (D${30 - i})`,
            createdAt: orderTime
          });
        }
      }

      showToast('Simulasi data penjualan 30 hari berhasil disinkronkan ke Firebase!');
    } catch (e) {
      console.error(e);
      showToast('Gagal memuat sampel data 30 hari.');
    } finally {
      setIsSeeding(false);
    }
  };

  // Export 30-Day Daily Data to CSV
  const handleExportCsv = () => {
    let csv = 'data:text/csv;charset=utf-8,';
    csv += 'Tanggal,Hari,Tipe Hari,Total Omset Harian (Rp),Rata-rata Bergerak 7 Hari (SMA-7),Varians thd Rata-rata (%),Jumlah Transaksi,Total Cup,AOV (Rp),Tunai (Rp),QRIS (Rp),Ojol (Rp)\n';

    points30Days.forEach((p) => {
      csv += `"${p.dateKey}","${p.dayName}","${p.isWeekend ? 'Akhir Pekan (Weekend)' : 'Hari Kerja (Weekday)'}",${p.revenue},${p.movingAverage7},${p.varianceFromMeanPercent}%,${p.orderCount},${p.cups},${p.aov},${p.cashRevenue},${p.qrisRevenue},${p.ojolRevenue}\n`;
    });

    const encodedUri = encodeURI(csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Laporan_Tren_Penjualan_30_Hari_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('File CSV data 30 hari berhasil diunduh!');
  };

  return (
    <section
      id="daily-revenue-30-days-chart-section"
      className="bg-white rounded-3xl border border-gray-100 shadow-xs p-5 sm:p-6 mb-6 transition-all"
    >
      {/* SECTION HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-100">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3
                id="daily-revenue-30-days-title"
                className="text-lg sm:text-xl font-black text-gray-900 tracking-tight"
              >
                Tren Pendapatan Harian (30 Hari Terakhir)
              </h3>
              {/* Sales Trend Badge */}
              <span
                id="sales-trend-trajectory-badge"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border shadow-2xs ${
                  trendTrajectory === 'uptrend'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : trendTrajectory === 'downtrend'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                title="Perbandingan pertumbuhan total penjualan 15 hari terakhir dibanding 15 hari sebelumnya"
              >
                {trendTrajectory === 'uptrend' ? (
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                ) : trendTrajectory === 'downtrend' ? (
                  <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                ) : (
                  <Activity className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>
                  {trendTrajectory === 'uptrend'
                    ? `Tren Naik (+${growthPercent14Days}%)`
                    : trendTrajectory === 'downtrend'
                    ? `Tren Turun (${growthPercent14Days}%)`
                    : 'Tren Stabil'}
                </span>
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Grafik Recharts interaktif yang memetakan omset harian berkesinambungan 30 hari beserta garis tren rata-rata bergerak (SMA-7).
            </p>
          </div>
        </div>

        {/* Action Controls: Export CSV & View Table */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="daily-revenue-export-csv-btn"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
            title="Download CSV rincian pendapatan harian 30 hari"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            id="daily-revenue-toggle-table-btn"
            onClick={() => setShowTable((prev) => !prev)}
            className={`px-3.5 py-2 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
              showTable
                ? 'bg-amber-500 border-amber-500 text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>{showTable ? 'Tutup Rincian' : 'Tabel 30 Hari'}</span>
            {showTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* TREND SUMMARY CARDS: High-impact insights to identify sales trends */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
        {/* Card 1: Total 30-Day Revenue */}
        <div className="bg-amber-50/50 rounded-2xl p-3.5 border border-amber-200/70">
          <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
            Total Omset 30 Hari
          </span>
          <div className="text-lg sm:text-xl font-black text-gray-900 mt-1">
            Rp {(total30DayRevenue || 0).toLocaleString('id-ID')}
          </div>
          <span className="text-[11px] text-amber-900/70 font-medium">
            {total30DayOrders} Transaksi ({total30DayCups} Cup)
          </span>
        </div>

        {/* Card 2: 30-Day Daily Average Run-Rate */}
        <div className="bg-blue-50/50 rounded-2xl p-3.5 border border-blue-200/70">
          <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">
            Rata-rata Omset Harian
          </span>
          <div className="text-lg sm:text-xl font-black text-blue-950 mt-1">
            Rp {(averageDailyRevenue || 0).toLocaleString('id-ID')}
          </div>
          <span className="text-[11px] text-blue-700 font-medium">
            Benchmark Garis Acuan
          </span>
        </div>

        {/* Card 3: Peak Revenue Day */}
        <div className="bg-emerald-50/50 rounded-2xl p-3.5 border border-emerald-200/70">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
              Rekor Omset Tertinggi
            </span>
            <Award className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg sm:text-xl font-black text-emerald-900 mt-1">
            {peakDay ? `Rp ${peakDay.revenue.toLocaleString('id-ID')}` : '-'}
          </div>
          <span className="text-[11px] text-emerald-700 font-medium truncate block">
            {peakDay ? `${peakDay.dayName}, ${peakDay.axisLabel}` : 'Belum ada data'}
          </span>
        </div>

        {/* Card 4: Weekend vs Weekday Lift */}
        <div className="bg-purple-50/50 rounded-2xl p-3.5 border border-purple-200/70">
          <span className="text-[10px] font-bold text-purple-800 uppercase tracking-wider block">
            Pola Weekend vs Weekday
          </span>
          <div className="text-lg sm:text-xl font-black text-purple-950 mt-1 flex items-baseline gap-1">
            <span>{weekendLiftPercent >= 0 ? `+${weekendLiftPercent}%` : `${weekendLiftPercent}%`}</span>
            <span className="text-xs font-semibold text-purple-700">Lonjakan</span>
          </div>
          <span className="text-[11px] text-purple-700 font-medium block truncate">
            Sabtu-Minggu Rp {weekendAverage.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* CHART TOOLBAR & CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-3 flex-wrap">
        {/* Left: View Modes */}
        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-2xl text-xs font-bold">
          <button
            type="button"
            id="daily-revenue-mode-area-btn"
            onClick={() => setViewMode('area_trend')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'area_trend'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Area & Tren SMA</span>
          </button>

          <button
            type="button"
            id="daily-revenue-mode-bar-btn"
            onClick={() => setViewMode('bar_trend')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'bar_trend'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Bar Harian</span>
          </button>

          <button
            type="button"
            id="daily-revenue-mode-volume-btn"
            onClick={() => setViewMode('revenue_volume')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'revenue_volume'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Omset vs Cup</span>
          </button>
        </div>

        {/* Right: Day Filter (All, Weekend Only, Weekdays Only) */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-gray-400 font-medium flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3" />
            <span>Filter Hari:</span>
          </span>
          {(
            [
              { id: 'all', label: 'Semua (30)' },
              { id: 'weekend', label: 'Weekend' },
              { id: 'weekday', label: 'Weekday' }
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDayFilter(f.id)}
              className={`px-2.5 py-1 rounded-xl font-bold transition-all cursor-pointer ${
                dayFilter === f.id
                  ? 'bg-gray-900 text-white shadow-2xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* TREND HIGHLIGHT EXPLANATION BANNER */}
      <div className="mb-3 px-3.5 py-2 rounded-2xl bg-amber-50/70 border border-amber-200/60 text-xs flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 text-amber-900">
          <Info className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Garis Biru (SMA-7):</strong> Rata-rata bergerak 7 hari untuk memuluskan fluktuasi harian dan membaca arah tren bisnis.
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-gray-600">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            <span>Omset Harian</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-blue-600 inline-block" />
            <span>Tren SMA-7</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 border-t border-dashed border-rose-500 inline-block" />
            <span>Rata-rata 30 Hari (Rp {averageDailyRevenue.toLocaleString('id-ID')})</span>
          </span>
        </div>
      </div>

      {/* RECHARTS CHART CONTAINER */}
      <div className="w-full h-[340px] pt-2">
        <ResponsiveContainer width="100%" height={340}>
          {viewMode === 'area_trend' ? (
            <ComposedChart
              data={filteredPoints}
              margin={{ top: 12, right: 12, left: -10, bottom: 20 }}
            >
              <defs>
                <linearGradient id="revenue30dGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="axisLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                interval={Math.ceil(filteredPoints.length / 10)}
                angle={-15}
                textAnchor="end"
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRupiah}
              />
              <Tooltip content={<CustomTrendTooltip avgDaily={averageDailyRevenue} />} />
              <ReferenceLine
                y={averageDailyRevenue}
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Rata-rata Rp ${formatYAxisRupiah(averageDailyRevenue)}`,
                  position: 'insideTopRight',
                  fill: '#ef4444',
                  fontSize: 10,
                  fontWeight: 700
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Omset Harian"
                stroke="#f59e0b"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#revenue30dGradient)"
                activeDot={{ r: 6, stroke: '#d97706', strokeWidth: 2, fill: '#ffffff' }}
              />
              <Line
                type="monotone"
                dataKey="movingAverage7"
                name="Tren SMA-7"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, stroke: '#1d4ed8', strokeWidth: 2, fill: '#ffffff' }}
              />
            </ComposedChart>
          ) : viewMode === 'bar_trend' ? (
            <ComposedChart
              data={filteredPoints}
              margin={{ top: 12, right: 12, left: -10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="axisLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                interval={Math.ceil(filteredPoints.length / 10)}
                angle={-15}
                textAnchor="end"
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRupiah}
              />
              <Tooltip content={<CustomTrendTooltip avgDaily={averageDailyRevenue} />} />
              <ReferenceLine
                y={averageDailyRevenue}
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Rata-rata Rp ${formatYAxisRupiah(averageDailyRevenue)}`,
                  position: 'insideTopRight',
                  fill: '#ef4444',
                  fontSize: 10,
                  fontWeight: 700
                }}
              />
              <Bar dataKey="revenue" name="Omset Harian" radius={[4, 4, 0, 0]}>
                {filteredPoints.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      entry.isPeakDay
                        ? '#10b981' // Green for peak day
                        : entry.revenue >= averageDailyRevenue
                        ? '#f59e0b' // Amber for above average
                        : '#cbd5e1' // Gray for below average
                    }
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="movingAverage7"
                name="Tren SMA-7"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          ) : (
            // Dual-Axis: Revenue (Left) vs Cup Volume (Right)
            <ComposedChart
              data={filteredPoints}
              margin={{ top: 12, right: 15, left: -10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="axisLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                interval={Math.ceil(filteredPoints.length / 10)}
                angle={-15}
                textAnchor="end"
              />
              <YAxis
                yAxisId="left"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRupiah}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#8b5cf6"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `${val}c`}
              />
              <Tooltip content={<CustomTrendTooltip avgDaily={averageDailyRevenue} />} />
              <Bar
                yAxisId="left"
                dataKey="revenue"
                name="Omset Harian"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="cups"
                name="Total Cup"
                stroke="#8b5cf6"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#8b5cf6' }}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* NOTICE & DEMO SEEDER (when 30-day historical data is sparse) */}
      {activeDaysWithSales < 10 && (
        <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <span className="text-xs font-bold text-gray-900 block">
                Database saat ini memiliki data pada {activeDaysWithSales} dari 30 hari.
              </span>
              <span className="text-[11px] text-gray-600">
                Muat sampel simulasi penjualan 30 hari untuk menganalisis tren bisnis, pola weekend, dan lonjakan omset.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSeed30DayOrders}
            disabled={isSeeding}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition-colors shadow-2xs cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
            <span>{isSeeding ? 'Menyinkronkan...' : 'Muat Sampel 30 Hari'}</span>
          </button>
        </div>
      )}

      {/* COLLAPSIBLE 30-DAY DETAIL DATA TABLE */}
      {showTable && (
        <div className="mt-5 pt-4 border-t border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-gray-800 uppercase tracking-wider">
              Rincian Tabel Pendapatan 30 Hari Terakhir
            </h4>
            <span className="text-[11px] text-gray-400">
              Menampilkan {filteredPoints.length} baris tanggal
            </span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-100 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200/80 text-gray-600 font-bold text-[11px]">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-2">Hari</th>
                  <th className="py-2.5 px-3 text-right">Omset Harian</th>
                  <th className="py-2.5 px-3 text-right">SMA-7</th>
                  <th className="py-2.5 px-2 text-center">Varians</th>
                  <th className="py-2.5 px-2 text-center">Pesanan</th>
                  <th className="py-2.5 px-2 text-center">Cup</th>
                  <th className="py-2.5 px-3 text-right">AOV</th>
                  <th className="py-2.5 px-3 text-right">Tunai / QRIS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredPoints.map((row) => (
                  <tr
                    key={row.dateKey}
                    className={`hover:bg-amber-50/30 transition-colors ${
                      row.isPeakDay
                        ? 'bg-emerald-50/40 font-semibold'
                        : row.isToday
                        ? 'bg-amber-50/20'
                        : ''
                    }`}
                  >
                    <td className="py-2 px-3 font-mono font-medium text-gray-900">
                      {row.dateKey}
                      {row.isToday && (
                        <span className="ml-1.5 text-[9px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded font-bold">
                          Hari Ini
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-gray-700">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          row.isWeekend ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {row.dayName}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-gray-900">
                      Rp {row.revenue.toLocaleString('id-ID')}
                      {row.isPeakDay && (
                        <span className="ml-1 text-[10px] text-emerald-600 font-bold" title="Rekor Tertinggi">
                          ★
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right text-blue-700 font-medium">
                      Rp {row.movingAverage7.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <span
                        className={`inline-block text-[10px] font-bold px-1.5 py-0.2 rounded ${
                          row.varianceFromMeanPercent >= 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {row.varianceFromMeanPercent >= 0
                          ? `+${row.varianceFromMeanPercent}%`
                          : `${row.varianceFromMeanPercent}%`}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center text-gray-600 font-medium">
                      {row.orderCount}
                    </td>
                    <td className="py-2 px-2 text-center text-gray-600 font-medium">
                      {row.cups}
                    </td>
                    <td className="py-2 px-3 text-right text-gray-700">
                      Rp {row.aov.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2 px-3 text-right text-[11px] text-gray-500">
                      Rp {row.cashRevenue.toLocaleString('id-ID')} / Rp {row.qrisRevenue.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

// Custom Tooltip for Recharts
interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  avgDaily: number;
}

function CustomTrendTooltip({ active, payload, label, avgDaily }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null;

  const data: DailyPoint = payload[0]?.payload;
  if (!data) return null;

  const diffFromAvg = data.revenue - avgDaily;
  const isAbove = diffFromAvg >= 0;

  return (
    <div className="bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200 shadow-xl text-xs space-y-2 max-w-[260px] z-50">
      {/* Header */}
      <div className="border-b border-gray-100 pb-1.5">
        <div className="font-bold text-gray-900 text-[13px]">{data.fullDateLabel}</div>
        <div className="flex items-center gap-1 text-[11px] text-gray-400 mt-0.5">
          <span>{data.isWeekend ? 'Akhir Pekan (Weekend)' : 'Hari Kerja (Weekday)'}</span>
          {data.isToday && <span className="text-amber-600 font-bold">• Hari Ini</span>}
        </div>
      </div>

      {/* Primary Metrics */}
      <div className="space-y-1">
        <div className="flex justify-between items-center">
          <span className="text-gray-500 font-medium">Total Omset:</span>
          <span className="font-black text-amber-600 text-sm">
            Rp {data.revenue.toLocaleString('id-ID')}
          </span>
        </div>

        <div className="flex justify-between items-center text-[11px]">
          <span className="text-blue-600 font-medium">Tren SMA-7:</span>
          <span className="font-bold text-blue-700">
            Rp {data.movingAverage7.toLocaleString('id-ID')}
          </span>
        </div>

        <div className="flex justify-between items-center text-[11px]">
          <span className="text-gray-500">Vs Rata-rata 30 Hari:</span>
          <span className={`font-bold ${isAbove ? 'text-emerald-600' : 'text-rose-600'}`}>
            {isAbove ? `+Rp ${diffFromAvg.toLocaleString('id-ID')}` : `-Rp ${Math.abs(diffFromAvg).toLocaleString('id-ID')}`}
            {' '}({data.varianceFromMeanPercent >= 0 ? `+${data.varianceFromMeanPercent}%` : `${data.varianceFromMeanPercent}%`})
          </span>
        </div>
      </div>

      {/* Secondary Metrics */}
      <div className="pt-1.5 border-t border-gray-100 grid grid-cols-2 gap-1 text-[10px] text-gray-600">
        <div>
          <span>Transaksi: </span>
          <strong className="text-gray-900">{data.orderCount} pesanan</strong>
        </div>
        <div>
          <span>Volume: </span>
          <strong className="text-gray-900">{data.cups} cup</strong>
        </div>
        <div className="col-span-2 pt-0.5 text-gray-500 truncate">
          <span>Tunai: Rp {data.cashRevenue.toLocaleString('id-ID')} • QRIS: Rp {data.qrisRevenue.toLocaleString('id-ID')}</span>
        </div>
      </div>
    </div>
  );
}
