import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  AreaChart,
  Line,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  ReferenceLine
} from 'recharts';
import { Order } from '../../types';
import {
  BarChart3,
  TrendingUp,
  ShoppingBag,
  Calendar,
  ArrowUpRight,
  CircleDollarSign,
  Layers,
  Sparkles,
  CreditCard,
  Wallet,
  Coffee,
  Clock,
  FileSpreadsheet,
  Database,
  CheckCircle2,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  Activity,
  Award
} from 'lucide-react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord } from '../../lib/db';
import { downloadFinancialInsightsCsv } from '../../utils/exportFinancialCsv';

export interface SalesSummarySectionProps {
  orders: Order[];
}

export type PeriodType = 'daily' | 'weekly';
export type DailyHorizon = 'today_hourly' | '7days' | '14days' | '30days';
export type WeeklyHorizon = '4weeks' | '8weeks' | '12weeks';
export type ChartStyle = 'composed' | 'bar' | 'area';
export type MetricMode = 'all' | 'revenue' | 'orders' | 'cups';

export interface SalesChartDataPoint {
  key: string;
  periodType: PeriodType;
  axisLabel: string;
  shortLabel: string;
  fullLabel: string;
  dateRangeSub: string;
  revenue: number;
  orderCount: number;
  cups: number;
  aov: number;
  cashRevenue: number;
  qrisRevenue: number;
  ojolRevenue: number;
  isCurrent: boolean;
}

export default function SalesSummarySection({ orders }: SalesSummarySectionProps) {
  const { menus, expenses } = useDataStore();
  const { showToast } = useStore();

  // Primary controls: Daily vs Weekly
  const [periodType, setPeriodType] = useState<PeriodType>('daily');
  const [dailyHorizon, setDailyHorizon] = useState<DailyHorizon>('7days');
  const [weeklyHorizon, setWeeklyHorizon] = useState<WeeklyHorizon>('4weeks');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('composed');
  const [metricMode, setMetricMode] = useState<MetricMode>('all');
  const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null);
  const [showDataTable, setShowDataTable] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Compute aggregated data for either Daily or Weekly view
  const {
    dataPoints,
    totalRevenue,
    totalOrders,
    totalCups,
    averageRevenue,
    averageOrders,
    overallAov,
    peakPoint,
    periodLabel
  } = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Void');
    const now = new Date();

    if (periodType === 'daily') {
      if (dailyHorizon === 'today_hourly') {
        const points: SalesChartDataPoint[] = [];
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
        const todayOrders = validOrders.filter((o) => o.createdAt >= startOfToday && o.createdAt <= endOfToday);

        for (let h = 8; h <= 22; h++) {
          const hStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0, 0).getTime();
          const hEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 59, 59, 999).getTime();
          const slotOrders = todayOrders.filter((o) => o.createdAt >= hStart && o.createdAt <= hEnd);
          const slotRevenue = slotOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
          const slotOrderCount = slotOrders.length;
          const slotCups = slotOrders.reduce(
            (sum, o) => sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0),
            0
          );
          const slotCash = slotOrders.filter((o) => o.paymentMethod === 'Cash').reduce((sum, o) => sum + (o.grandTotal || 0), 0);
          const slotQris = slotOrders.filter((o) => o.paymentMethod === 'QRIS').reduce((sum, o) => sum + (o.grandTotal || 0), 0);
          const slotOjol = slotOrders
            .filter((o) => ['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type))
            .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
          const label = `${String(h).padStart(2, '0')}:00`;

          points.push({
            key: `hour-${h}`,
            periodType: 'daily',
            axisLabel: label,
            shortLabel: `Jam ${label}`,
            fullLabel: `Hari Ini, jam ${label} - ${String(h).padStart(2, '0')}:59`,
            dateRangeSub: `${label} - ${String(h).padStart(2, '0')}:59`,
            revenue: slotRevenue,
            orderCount: slotOrderCount,
            cups: slotCups,
            aov: slotOrderCount > 0 ? Math.round(slotRevenue / slotOrderCount) : 0,
            cashRevenue: slotCash,
            qrisRevenue: slotQris,
            ojolRevenue: slotOjol,
            isCurrent: h === now.getHours()
          });
        }

        const sumRev = points.reduce((acc, cur) => acc + cur.revenue, 0);
        const sumOrd = points.reduce((acc, cur) => acc + cur.orderCount, 0);
        const sumCups = points.reduce((acc, cur) => acc + cur.cups, 0);
        const avgRev = Math.round(sumRev / 15);
        const avgOrd = Math.round((sumOrd / 15) * 10) / 10;
        const aov = sumOrd > 0 ? Math.round(sumRev / sumOrd) : 0;

        let highest = points[0];
        for (const p of points) {
          if (p.revenue > (highest?.revenue || 0)) highest = p;
        }

        return {
          dataPoints: points,
          totalRevenue: sumRev,
          totalOrders: sumOrd,
          totalCups: sumCups,
          averageRevenue: avgRev,
          averageOrders: avgOrd,
          overallAov: aov,
          peakPoint: highest && highest.revenue > 0 ? highest : null,
          periodLabel: 'Hari Ini (Per Jam Operasional)'
        };
      }

      const daysCount = dailyHorizon === '7days' ? 7 : dailyHorizon === '14days' ? 14 : 30;
      const points: SalesChartDataPoint[] = [];

      for (let i = daysCount - 1; i >= 0; i--) {
        const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0).getTime();
        const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999).getTime();

        const dayOrders = validOrders.filter(
          (o) => o.createdAt >= startOfDay && o.createdAt <= endOfDay
        );

        const dayRevenue = dayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const dayOrderCount = dayOrders.length;
        const dayCups = dayOrders.reduce((sum, o) => {
          return sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0);
        }, 0);

        const dayCash = dayOrders
          .filter((o) => o.paymentMethod === 'Cash')
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const dayQris = dayOrders
          .filter((o) => o.paymentMethod === 'QRIS')
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const dayOjol = dayOrders
          .filter((o) => ['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type))
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

        const dayAov = dayOrderCount > 0 ? Math.round(dayRevenue / dayOrderCount) : 0;
        const dateKey = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;
        const dayName = targetDate.toLocaleDateString('id-ID', { weekday: 'short' });
        const dateNum = targetDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

        points.push({
          key: dateKey,
          periodType: 'daily',
          axisLabel: `${dayName} ${targetDate.getDate()}`,
          shortLabel: `${dayName}, ${dateNum}`,
          fullLabel: targetDate.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          }),
          dateRangeSub: targetDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
          revenue: dayRevenue,
          orderCount: dayOrderCount,
          cups: dayCups,
          aov: dayAov,
          cashRevenue: dayCash,
          qrisRevenue: dayQris,
          ojolRevenue: dayOjol,
          isCurrent: i === 0
        });
      }

      const sumRev = points.reduce((acc, cur) => acc + cur.revenue, 0);
      const sumOrd = points.reduce((acc, cur) => acc + cur.orderCount, 0);
      const sumCups = points.reduce((acc, cur) => acc + cur.cups, 0);
      const avgRev = Math.round(sumRev / daysCount);
      const avgOrd = Math.round((sumOrd / daysCount) * 10) / 10;
      const aov = sumOrd > 0 ? Math.round(sumRev / sumOrd) : 0;

      let highest = points[0];
      for (const p of points) {
        if (p.revenue > (highest?.revenue || 0)) highest = p;
      }

      return {
        dataPoints: points,
        totalRevenue: sumRev,
        totalOrders: sumOrd,
        totalCups: sumCups,
        averageRevenue: avgRev,
        averageOrders: avgOrd,
        overallAov: aov,
        peakPoint: highest && highest.revenue > 0 ? highest : null,
        periodLabel: `${daysCount} Hari Terakhir`
      };
    } else {
      // Weekly View
      const weeksCount = weeklyHorizon === '4weeks' ? 4 : weeklyHorizon === '8weeks' ? 8 : 12;
      const points: SalesChartDataPoint[] = [];

      // Calculate the start of the current week (Monday 00:00:00)
      const currentDay = now.getDay();
      const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
      const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + distanceToMonday, 0, 0, 0, 0);

      for (let w = weeksCount - 1; w >= 0; w--) {
        const weekMonday = new Date(thisMonday.getTime() - w * 7 * 86400000);
        const weekSunday = new Date(weekMonday.getTime() + 6 * 86400000);
        const startOfWeek = new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate(), 0, 0, 0, 0).getTime();
        const endOfWeek = new Date(weekSunday.getFullYear(), weekSunday.getMonth(), weekSunday.getDate(), 23, 59, 59, 999).getTime();

        const weekOrders = validOrders.filter(
          (o) => o.createdAt >= startOfWeek && o.createdAt <= endOfWeek
        );

        const weekRevenue = weekOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const weekOrderCount = weekOrders.length;
        const weekCups = weekOrders.reduce((sum, o) => {
          return sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0);
        }, 0);

        const weekCash = weekOrders
          .filter((o) => o.paymentMethod === 'Cash')
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const weekQris = weekOrders
          .filter((o) => o.paymentMethod === 'QRIS')
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const weekOjol = weekOrders
          .filter((o) => ['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type))
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

        const weekAov = weekOrderCount > 0 ? Math.round(weekRevenue / weekOrderCount) : 0;
        const weekIndexDisplay = weeksCount - w;
        const startStr = `${weekMonday.getDate()} ${weekMonday.toLocaleDateString('id-ID', { month: 'short' })}`;
        const endStr = `${weekSunday.getDate()} ${weekSunday.toLocaleDateString('id-ID', { month: 'short' })}`;
        const weekKey = `week-${weekMonday.toISOString().slice(0, 10)}`;

        points.push({
          key: weekKey,
          periodType: 'weekly',
          axisLabel: `M${weekIndexDisplay}`,
          shortLabel: `Minggu ${weekIndexDisplay} (${startStr} - ${endStr})`,
          fullLabel: `Minggu ke-${weekIndexDisplay} (${startStr} s/d ${endStr} ${weekSunday.getFullYear()})`,
          dateRangeSub: `${startStr} - ${endStr}`,
          revenue: weekRevenue,
          orderCount: weekOrderCount,
          cups: weekCups,
          aov: weekAov,
          cashRevenue: weekCash,
          qrisRevenue: weekQris,
          ojolRevenue: weekOjol,
          isCurrent: w === 0
        });
      }

      const sumRev = points.reduce((acc, cur) => acc + cur.revenue, 0);
      const sumOrd = points.reduce((acc, cur) => acc + cur.orderCount, 0);
      const sumCups = points.reduce((acc, cur) => acc + cur.cups, 0);
      const avgRev = Math.round(sumRev / weeksCount);
      const avgOrd = Math.round((sumOrd / weeksCount) * 10) / 10;
      const aov = sumOrd > 0 ? Math.round(sumRev / sumOrd) : 0;

      let highest = points[0];
      for (const p of points) {
        if (p.revenue > (highest?.revenue || 0)) highest = p;
      }

      return {
        dataPoints: points,
        totalRevenue: sumRev,
        totalOrders: sumOrd,
        totalCups: sumCups,
        averageRevenue: avgRev,
        averageOrders: avgOrd,
        overallAov: aov,
        peakPoint: highest && highest.revenue > 0 ? highest : null,
        periodLabel: `${weeksCount} Minggu Terakhir`
      };
    }
  }, [orders, periodType, dailyHorizon, weeklyHorizon]);

  // Selected Data Point Inspector
  const selectedPoint = useMemo(() => {
    if (!selectedPointKey) return null;
    return dataPoints.find((p) => p.key === selectedPointKey) || null;
  }, [selectedPointKey, dataPoints]);

  // Currency Formatter for Left Y-Axis
  const formatYAxisRevenue = (val: number) => {
    if (val === 0) return '0';
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}jt`;
    if (val >= 1000) return `${Math.round(val / 1000)}k`;
    return String(val);
  };

  // CSV Export for Sales Performance Data
  const handleExportCsv = () => {
    setIsExporting(true);
    try {
      const now = new Date();
      let startTime = 0;
      const endTime = now.getTime();

      if (periodType === 'daily') {
        const days = dailyHorizon === '7days' ? 7 : dailyHorizon === '14days' ? 14 : 30;
        startTime = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1), 0, 0, 0, 0).getTime();
      } else {
        const weeks = weeklyHorizon === '4weeks' ? 4 : weeklyHorizon === '8weeks' ? 8 : 12;
        startTime = new Date(now.getTime() - weeks * 7 * 86400000).getTime();
      }

      const success = downloadFinancialInsightsCsv({
        orders,
        menus,
        expenses,
        dateFilterLabel: `${periodType === 'daily' ? 'Harian' : 'Mingguan'} (${periodLabel})`,
        filterStartTime: startTime,
        filterEndTime: endTime,
        filenamePrefix: `Sales_Performance_${periodType.toUpperCase()}`
      });

      if (success) {
        showToast(`Laporan CSV performa ${periodType === 'daily' ? 'harian' : 'mingguan'} berhasil diunduh!`);
      } else {
        showToast('Gagal memproses file CSV.');
      }
    } catch (e) {
      console.error(e);
      showToast('Terjadi kendala saat ekspor CSV.');
    } finally {
      setTimeout(() => setIsExporting(false), 400);
    }
  };

  // Quick Seed Demo Sample Orders if database is empty
  const handleSeedOrders = async () => {
    setIsSeeding(true);
    try {
      const sampleDays = [
        { daysAgo: 6, sales: [22000, 28000, 18000, 35000], name: 'Budi' },
        { daysAgo: 5, sales: [25000, 32000, 15000, 48000, 22000], name: 'Siti' },
        { daysAgo: 4, sales: [38000, 22000, 28000, 45000], name: 'Rian' },
        { daysAgo: 3, sales: [50000, 42000, 25000, 35000, 24000], name: 'Dewi' },
        { daysAgo: 2, sales: [28000, 18000, 40000, 32000], name: 'Agus' },
        { daysAgo: 1, sales: [65000, 48000, 32000, 28000, 36000], name: 'Maya' },
        { daysAgo: 0, sales: [42000, 35000, 25000, 52000, 18000], name: 'Dian' }
      ];

      for (const sample of sampleDays) {
        const d = new Date();
        d.setDate(d.getDate() - sample.daysAgo);
        d.setHours(13, 0, 0, 0);

        for (let j = 0; j < sample.sales.length; j++) {
          const total = sample.sales[j];
          const time = d.getTime() + j * 3600000;
          await addRecord<Order>('orders', {
            type: 'Walk-in',
            status: 'Completed',
            items: [
              {
                id: `item-${Date.now()}-${j}`,
                menuId: 'sample-kopi',
                name: 'Kopi Susu Aren Spesial',
                price: total,
                quantity: 1
              }
            ],
            subtotal: total,
            discount: 0,
            tax: 0,
            grandTotal: total,
            paymentMethod: j % 2 === 0 ? 'QRIS' : 'Cash',
            customerName: `${sample.name} #${j + 1}`,
            createdAt: time
          });
        }
      }
      showToast('Sampel data transaksi 7 hari berhasil tersinkronisasi ke Firebase!');
    } catch (e) {
      console.error(e);
      showToast('Gagal memuat sampel data ke Firebase.');
    } finally {
      setIsSeeding(false);
    }
  };

  const showRevenue = metricMode === 'all' || metricMode === 'revenue';
  const showOrders = metricMode === 'all' || metricMode === 'orders';
  const showCups = metricMode === 'cups';

  return (
    <section
      id="sales-performance-chart-section"
      className="bg-white rounded-3xl border border-gray-100 shadow-xs p-5 sm:p-6 mb-6 transition-all"
    >
      {/* Header with Title & Firebase Sync Badge */}
      <div
        id="sales-performance-header"
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-100"
      >
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3
                id="sales-performance-title"
                className="text-lg sm:text-xl font-black text-gray-900 tracking-tight"
              >
                Grafik Performa Penjualan
              </h3>
              {/* Live Firebase Sync Badge */}
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shadow-2xs"
                title="Data diambil dan disinkronkan langsung secara realtime dari Firebase Realtime Database"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <Database className="w-3 h-3 text-emerald-600" />
                <span>Firebase Realtime ({orders.length} Transaksi)</span>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Visualisasi tren omzet, volume transaksi, dan cup terjual secara harian atau mingguan menggunakan Recharts
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Download CSV Button */}
          <button
            type="button"
            id="sales-performance-download-csv-btn"
            onClick={handleExportCsv}
            disabled={isExporting}
            className="px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-60"
            title="Download CSV Laporan Penjualan untuk Pelaporan Eksternal"
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${isExporting ? 'animate-bounce' : ''}`} />
            <span>{isExporting ? 'Mengekspor...' : 'Download CSV'}</span>
          </button>

          {/* Toggle Table View Button */}
          <button
            type="button"
            id="sales-performance-toggle-table-btn"
            onClick={() => setShowDataTable((prev) => !prev)}
            className={`px-3 py-2 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
              showDataTable
                ? 'bg-amber-500 border-amber-500 text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>{showDataTable ? 'Tutup Tabel' : 'Lihat Tabel'}</span>
            {showDataTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Control Bar: Daily vs Weekly, Horizon, Chart Style & Metrics */}
      <div
        id="sales-performance-controls"
        className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-4 pb-2 flex-wrap"
      >
        {/* Left Side: Period Toggle (Harian vs Mingguan) & Horizon Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Main Aggregation Toggle: Harian vs Mingguan */}
          <div className="flex bg-amber-50 p-1 rounded-2xl border border-amber-200 text-xs font-bold">
            <button
              type="button"
              id="sales-toggle-daily-btn"
              onClick={() => {
                setPeriodType('daily');
                setSelectedPointKey(null);
              }}
              className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                periodType === 'daily'
                  ? 'bg-amber-500 text-white shadow-xs font-black'
                  : 'text-amber-800 hover:bg-amber-100/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Harian (Daily)</span>
            </button>
            <button
              type="button"
              id="sales-toggle-weekly-btn"
              onClick={() => {
                setPeriodType('weekly');
                setSelectedPointKey(null);
              }}
              className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                periodType === 'weekly'
                  ? 'bg-amber-500 text-white shadow-xs font-black'
                  : 'text-amber-800 hover:bg-amber-100/60'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Mingguan (Weekly)</span>
            </button>
          </div>

          {/* Sub Horizon Pills */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold">
            {periodType === 'daily' ? (
              <>
                <button
                  type="button"
                  id="sales-horizon-today-hourly"
                  onClick={() => setDailyHorizon('today_hourly')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    dailyHorizon === 'today_hourly' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  Hari Ini (Jam)
                </button>
                <button
                  type="button"
                  id="sales-horizon-7days"
                  onClick={() => setDailyHorizon('7days')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    dailyHorizon === '7days' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  7 Hari
                </button>
                <button
                  type="button"
                  id="sales-horizon-14days"
                  onClick={() => setDailyHorizon('14days')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    dailyHorizon === '14days' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  14 Hari
                </button>
                <button
                  type="button"
                  id="sales-horizon-30days"
                  onClick={() => setDailyHorizon('30days')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    dailyHorizon === '30days' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  30 Hari
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  id="sales-horizon-4weeks"
                  onClick={() => setWeeklyHorizon('4weeks')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    weeklyHorizon === '4weeks' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  4 Minggu
                </button>
                <button
                  type="button"
                  id="sales-horizon-8weeks"
                  onClick={() => setWeeklyHorizon('8weeks')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    weeklyHorizon === '8weeks' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  8 Minggu
                </button>
                <button
                  type="button"
                  id="sales-horizon-12weeks"
                  onClick={() => setWeeklyHorizon('12weeks')}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    weeklyHorizon === '12weeks' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  12 Minggu
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right Side: Chart Style (Kombinasi / Bar / Area) and Metric Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Type Selector */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              id="sales-chart-style-composed"
              onClick={() => setChartStyle('composed')}
              title="Kombinasi Batang Omzet & Garis Tren Pesanan"
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                chartStyle === 'composed' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Kombinasi</span>
            </button>
            <button
              type="button"
              id="sales-chart-style-bar"
              onClick={() => setChartStyle('bar')}
              title="Grafik Batang Komparatif"
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                chartStyle === 'bar' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Batang</span>
            </button>
            <button
              type="button"
              id="sales-chart-style-area"
              onClick={() => setChartStyle('area')}
              title="Grafik Area / Tren Berkelanjutan"
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                chartStyle === 'area' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Area Tren</span>
            </button>
          </div>

          {/* Metric Selector (Omzet, Pesanan, Cup) */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              id="sales-metric-all"
              onClick={() => setMetricMode('all')}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                metricMode === 'all' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              id="sales-metric-revenue"
              onClick={() => setMetricMode('revenue')}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                metricMode === 'revenue' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Omzet (Rp)
            </button>
            <button
              type="button"
              id="sales-metric-orders"
              onClick={() => setMetricMode('orders')}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                metricMode === 'orders' ? 'bg-white text-indigo-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Pesanan
            </button>
            <button
              type="button"
              id="sales-metric-cups"
              onClick={() => setMetricMode('cups')}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                metricMode === 'cups' ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Cup
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Row for Selected Horizon */}
      <div id="sales-performance-kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-4">
        {/* Total Revenue */}
        <div className="bg-amber-50/60 border border-amber-100 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center justify-between">
              <span>Total Omzet ({periodLabel})</span>
              <CircleDollarSign className="w-3.5 h-3.5 text-amber-600" />
            </span>
            <div className="text-xl sm:text-2xl font-black text-gray-900 mt-1">
              Rp {(totalRevenue || 0).toLocaleString('id-ID')}
            </div>
          </div>
          <div className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-amber-100/60 flex items-center justify-between">
            <span>Rata-rata/{periodType === 'daily' ? 'hari' : 'minggu'}:</span>
            <span className="font-bold text-gray-800">
              Rp {(averageRevenue || 0).toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Total Order Volume */}
        <div className="bg-indigo-50/60 border border-indigo-100 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800 flex items-center justify-between">
              <span>Volume Pesanan</span>
              <ShoppingBag className="w-3.5 h-3.5 text-indigo-600" />
            </span>
            <div className="text-xl sm:text-2xl font-black text-gray-900 mt-1">
              {totalOrders || 0}{' '}
              <span className="text-xs font-semibold text-gray-500">transaksi</span>
            </div>
          </div>
          <div className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-indigo-100/60 flex items-center justify-between">
            <span>Rata-rata/{periodType === 'daily' ? 'hari' : 'minggu'}:</span>
            <span className="font-bold text-gray-800">
              {averageOrders || 0} pesanan
            </span>
          </div>
        </div>

        {/* Average Order Value (AOV) & Cups */}
        <div className="bg-emerald-50/60 border border-emerald-100 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center justify-between">
              <span>Rata-rata Order (AOV)</span>
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            </span>
            <div className="text-xl sm:text-2xl font-black text-gray-900 mt-1">
              Rp {(overallAov || 0).toLocaleString('id-ID')}
            </div>
          </div>
          <div className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-emerald-100/60 flex items-center justify-between">
            <span>Total cup terjual:</span>
            <span className="font-bold text-emerald-700">{totalCups} cup</span>
          </div>
        </div>

        {/* Peak Performance Period */}
        <div className="bg-orange-50/60 border border-orange-100 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-orange-800 flex items-center justify-between">
              <span>{periodType === 'daily' ? 'Hari Puncak' : 'Minggu Puncak'}</span>
              <Award className="w-3.5 h-3.5 text-orange-600" />
            </span>
            <div className="text-xl sm:text-2xl font-black text-gray-900 mt-1 truncate">
              {peakPoint ? `Rp ${(peakPoint.revenue / 1000).toFixed(0)}k` : '-'}
            </div>
          </div>
          <div className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-orange-100/60 flex items-center justify-between truncate">
            <span>Periode teramai:</span>
            <span className="font-bold text-orange-700 truncate ml-1">
              {peakPoint ? `${peakPoint.axisLabel} (${peakPoint.orderCount} order)` : '-'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Interactive Recharts Container */}
      <div id="sales-performance-chart-container" className="w-full h-84 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          {chartStyle === 'composed' ? (
            <ComposedChart
              data={dataPoints}
              margin={{ top: 14, right: 12, left: -6, bottom: 6 }}
              onClick={(state: any) => {
                if (state && state.activePayload && state.activePayload.length) {
                  const item = state.activePayload[0].payload as SalesChartDataPoint;
                  setSelectedPointKey((prev) => (prev === item.key ? null : item.key));
                }
              }}
            >
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#d97706" stopOpacity={0.2} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis
                dataKey="axisLabel"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e5e7eb' }}
              />

              {/* Left Y-Axis: Revenue (Rp) */}
              <YAxis
                yAxisId="revenue"
                orientation="left"
                stroke="#d97706"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRevenue}
              />

              {/* Right Y-Axis: Order Volume or Cups */}
              <YAxis
                yAxisId="orders"
                orientation="right"
                stroke="#4f46e5"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />

              <Tooltip content={<CustomSalesTooltip />} />

              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: 700 }}
              />

              {/* Reference line for average revenue */}
              {averageRevenue > 0 && showRevenue && (
                <ReferenceLine
                  yAxisId="revenue"
                  y={averageRevenue}
                  stroke="#fbbf24"
                  strokeDasharray="4 4"
                  label={{
                    value: `Rata-rata: ${formatYAxisRevenue(averageRevenue)}`,
                    position: 'insideTopLeft',
                    fill: '#b45309',
                    fontSize: 10,
                    fontWeight: 700
                  }}
                />
              )}

              {/* Bar for Revenue */}
              {showRevenue && (
                <Bar
                  yAxisId="revenue"
                  dataKey="revenue"
                  name="Omzet Penjualan (Rp)"
                  radius={[6, 6, 0, 0]}
                  animationDuration={800}
                  maxBarSize={periodType === 'weekly' ? 44 : 28}
                >
                  {dataPoints.map((entry, index) => {
                    const isSelected = selectedPointKey === entry.key;
                    let fill = entry.isCurrent ? '#f59e0b' : '#d97706';
                    if (isSelected) fill = '#b45309';
                    return (
                      <Cell
                        key={`rev-cell-${index}`}
                        fill={fill}
                        cursor="pointer"
                        stroke={isSelected ? '#78350f' : undefined}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
              )}

              {/* Line for Order Volume */}
              {showOrders && (
                <Line
                  yAxisId="orders"
                  type="monotone"
                  dataKey="orderCount"
                  name="Jumlah Pesanan"
                  stroke="#4f46e5"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#ffffff' }}
                  activeDot={{ r: 6, fill: '#3730a3', strokeWidth: 2, stroke: '#ffffff' }}
                  animationDuration={800}
                />
              )}

              {/* Line for Cups sold (if cups mode) */}
              {showCups && (
                <Line
                  yAxisId="orders"
                  type="monotone"
                  dataKey="cups"
                  name="Cup Terjual"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#ffffff' }}
                  activeDot={{ r: 6, fill: '#047857', strokeWidth: 2, stroke: '#ffffff' }}
                  animationDuration={800}
                />
              )}
            </ComposedChart>
          ) : chartStyle === 'bar' ? (
            <BarChart
              data={dataPoints}
              margin={{ top: 14, right: 12, left: -6, bottom: 6 }}
              onClick={(state: any) => {
                if (state && state.activePayload && state.activePayload.length) {
                  const item = state.activePayload[0].payload as SalesChartDataPoint;
                  setSelectedPointKey((prev) => (prev === item.key ? null : item.key));
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis
                dataKey="axisLabel"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e5e7eb' }}
              />

              {showRevenue && (
                <YAxis
                  yAxisId="revenue"
                  orientation="left"
                  stroke="#d97706"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatYAxisRevenue}
                />
              )}

              {(!showRevenue || showOrders || showCups) && (
                <YAxis
                  yAxisId="orders"
                  orientation={showRevenue ? 'right' : 'left'}
                  stroke="#4f46e5"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
              )}

              <Tooltip content={<CustomSalesTooltip />} />

              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: 700 }}
              />

              {showRevenue && (
                <Bar
                  yAxisId="revenue"
                  dataKey="revenue"
                  name="Omzet Penjualan (Rp)"
                  radius={[6, 6, 0, 0]}
                  animationDuration={800}
                  maxBarSize={periodType === 'weekly' ? 44 : 26}
                >
                  {dataPoints.map((entry, index) => {
                    const isSelected = selectedPointKey === entry.key;
                    let fill = entry.isCurrent ? '#f59e0b' : '#d97706';
                    if (isSelected) fill = '#b45309';
                    return (
                      <Cell
                        key={`bar-rev-${index}`}
                        fill={fill}
                        cursor="pointer"
                        stroke={isSelected ? '#78350f' : undefined}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
              )}

              {showOrders && (
                <Bar
                  yAxisId="orders"
                  dataKey="orderCount"
                  name="Jumlah Pesanan"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                  animationDuration={800}
                  maxBarSize={periodType === 'weekly' ? 44 : 26}
                >
                  {dataPoints.map((entry, index) => {
                    const isSelected = selectedPointKey === entry.key;
                    return (
                      <Cell
                        key={`bar-ord-${index}`}
                        fill={isSelected ? '#3730a3' : entry.isCurrent ? '#818cf8' : '#6366f1'}
                        cursor="pointer"
                      />
                    );
                  })}
                </Bar>
              )}

              {showCups && (
                <Bar
                  yAxisId="orders"
                  dataKey="cups"
                  name="Cup Terjual"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  animationDuration={800}
                  maxBarSize={periodType === 'weekly' ? 44 : 26}
                />
              )}
            </BarChart>
          ) : (
            // Area Chart (Trend)
            <AreaChart
              data={dataPoints}
              margin={{ top: 14, right: 12, left: -6, bottom: 6 }}
              onClick={(state: any) => {
                if (state && state.activePayload && state.activePayload.length) {
                  const item = state.activePayload[0].payload as SalesChartDataPoint;
                  setSelectedPointKey((prev) => (prev === item.key ? null : item.key));
                }
              }}
            >
              <defs>
                <linearGradient id="areaRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="areaOrdGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis
                dataKey="axisLabel"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e5e7eb' }}
              />

              <YAxis
                yAxisId="revenue"
                orientation="left"
                stroke="#d97706"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRevenue}
              />

              <YAxis
                yAxisId="orders"
                orientation="right"
                stroke="#4f46e5"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />

              <Tooltip content={<CustomSalesTooltip />} />

              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: 700 }}
              />

              {showRevenue && (
                <Area
                  yAxisId="revenue"
                  type="monotone"
                  dataKey="revenue"
                  name="Omzet Penjualan (Rp)"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#areaRevGrad)"
                />
              )}

              {showOrders && (
                <Area
                  yAxisId="orders"
                  type="monotone"
                  dataKey="orderCount"
                  name="Jumlah Pesanan"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#areaOrdGrad)"
                />
              )}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Selected Period Inspector Card (if a bar or point was clicked) */}
      {selectedPoint && (
        <div
          id="sales-performance-selected-point"
          className="mt-4 p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in duration-200"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-black text-gray-900 text-sm">{selectedPoint.fullLabel}</span>
              {selectedPoint.isCurrent && (
                <span className="text-[10px] bg-amber-500 text-white font-black px-2 py-0.5 rounded-full">
                  {selectedPoint.periodType === 'daily' ? 'Hari Ini' : 'Minggu Berjalan'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3.5 text-xs text-gray-600">
              <span>
                Omzet:{' '}
                <strong className="text-amber-800">
                  Rp {(selectedPoint.revenue || 0).toLocaleString('id-ID')}
                </strong>
              </span>
              <span>•</span>
              <span>
                Pesanan:{' '}
                <strong className="text-indigo-800">{selectedPoint.orderCount} transaksi</strong>
              </span>
              <span>•</span>
              <span>
                Cup Minuman: <strong>{selectedPoint.cups} cup</strong>
              </span>
              <span>•</span>
              <span>
                AOV: <strong>Rp {(selectedPoint.aov || 0).toLocaleString('id-ID')}</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-2 text-[11px] text-gray-500">
                <span className="text-emerald-700 font-semibold">
                  Tunai: Rp {(selectedPoint.cashRevenue || 0).toLocaleString('id-ID')}
                </span>
                <span>/</span>
                <span className="text-blue-700 font-semibold">
                  QRIS: Rp {(selectedPoint.qrisRevenue || 0).toLocaleString('id-ID')}
                </span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPointKey(null)}
            className="text-xs font-bold text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-xl bg-white border border-gray-200 shadow-xs cursor-pointer self-end sm:self-center"
          >
            Tutup Rincian
          </button>
        </div>
      )}

      {/* Expandable Tabular Data View */}
      {showDataTable && (
        <div className="mt-5 border-t border-gray-100 pt-4 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-bold text-xs text-gray-700 uppercase tracking-wider">
              Tabel Rincian Data Penjualan ({periodLabel})
            </h4>
            <span className="text-xs text-gray-400">
              {dataPoints.length} entri {periodType === 'daily' ? 'hari' : 'minggu'}
            </span>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
                <th className="py-2.5 px-3">Periode</th>
                <th className="py-2.5 px-3 text-right">Omzet Total (Rp)</th>
                <th className="py-2.5 px-3 text-right">Volume Pesanan</th>
                <th className="py-2.5 px-3 text-right">Cup Minuman</th>
                <th className="py-2.5 px-3 text-right">Rata-rata Order (AOV)</th>
                <th className="py-2.5 px-3 text-right">Tunai (Rp)</th>
                <th className="py-2.5 px-3 text-right">QRIS Digital (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {dataPoints.map((row) => (
                <tr
                  key={row.key}
                  className={`hover:bg-amber-50/40 transition-colors ${
                    row.isCurrent ? 'bg-amber-50/20 font-bold text-amber-900' : ''
                  }`}
                >
                  <td className="py-2.5 px-3 font-medium">
                    <div className="flex items-center gap-1.5">
                      <span>{row.shortLabel}</span>
                      {row.isCurrent && (
                        <span className="text-[9px] bg-amber-500 text-white px-1.5 py-0.2 rounded-full font-black">
                          Kini
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-amber-700">
                    Rp {(row.revenue || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-indigo-700">
                    {row.orderCount}
                  </td>
                  <td className="py-2.5 px-3 text-right text-gray-700">{row.cups}</td>
                  <td className="py-2.5 px-3 text-right text-gray-700">
                    Rp {(row.aov || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-700">
                    Rp {(row.cashRevenue || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-3 text-right text-blue-700">
                    Rp {(row.qrisRevenue || 0).toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty State / Seed Action if Orders is Empty */}
      {orders.length === 0 && (
        <div className="mt-4 p-5 rounded-2xl bg-amber-50/50 border border-dashed border-amber-200 text-center">
          <Sparkles className="w-6 h-6 text-amber-500 mx-auto mb-2 animate-pulse" />
          <p className="text-xs font-bold text-gray-700">
            Belum ada transaksi tersimpan di Firebase Realtime Database
          </p>
          <p className="text-[11px] text-gray-500 mt-1 max-w-md mx-auto">
            Klik tombol di bawah untuk mengisi sampel data transaksi demo selama 7 hari guna memvisualisasikan grafik penjualan secara instan.
          </p>
          <button
            type="button"
            onClick={handleSeedOrders}
            disabled={isSeeding}
            className="mt-3 inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isSeeding ? 'Menyinkronkan ke Firebase...' : 'Muat Sampel Transaksi Demo (7 Hari)'}</span>
          </button>
        </div>
      )}

      {/* Footer Info & Legend */}
      <div
        id="sales-performance-footer"
        className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-gray-500 gap-2"
      >
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-600 inline-block" />
            <span className="font-medium text-gray-700">Omzet Penjualan (Rp)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-indigo-600 inline-block" />
            <span className="font-medium text-gray-700">Jumlah Pesanan (Transaksi)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
            <span className="font-medium text-gray-700">Cup Terjual</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-400 inline-block" />
            <span className="font-medium text-gray-700">Periode Berjalan (Live)</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-gray-400 text-[11px]">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Klik batang atau titik grafik untuk menginspeksi rincian periode secara detail</span>
        </div>
      </div>
    </section>
  );
}

// Custom Recharts Tooltip Component
function CustomSalesTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload as SalesChartDataPoint;

  return (
    <div className="bg-gray-900 text-white text-xs rounded-2xl p-3.5 shadow-xl border border-gray-800 min-w-[220px] z-50">
      <div className="font-bold text-gray-200 pb-1.5 mb-2 border-b border-gray-800 flex items-center justify-between">
        <span className="truncate pr-2">{d.fullLabel}</span>
        {d.isCurrent && (
          <span className="text-[10px] bg-amber-500 text-gray-950 font-black px-1.5 py-0.5 rounded-full shrink-0">
            {d.periodType === 'daily' ? 'Hari Ini' : 'Minggu Ini'}
          </span>
        )}
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <span className="text-gray-400 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            Total Omzet:
          </span>
          <span className="font-black text-amber-400">
            Rp {(d.revenue || 0).toLocaleString('id-ID')}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-gray-400 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-400 inline-block" />
            Volume Pesanan:
          </span>
          <span className="font-bold text-white">{d.orderCount} transaksi</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-gray-400 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
            Cup Minuman:
          </span>
          <span className="font-medium text-emerald-400">{d.cups} cup</span>
        </div>
        <div className="flex justify-between items-center pt-1 border-t border-gray-800 text-[11px]">
          <span className="text-gray-400">Rata-rata Order (AOV):</span>
          <span className="font-semibold text-gray-200">
            Rp {(d.aov || 0).toLocaleString('id-ID')}
          </span>
        </div>
        <div className="flex justify-between items-center text-[10px] text-gray-400 pt-0.5">
          <span>Metode:</span>
          <span>
            Tunai: Rp {(d.cashRevenue || 0).toLocaleString('id-ID')} | QRIS: Rp{' '}
            {(d.qrisRevenue || 0).toLocaleString('id-ID')}
          </span>
        </div>
      </div>
    </div>
  );
}
