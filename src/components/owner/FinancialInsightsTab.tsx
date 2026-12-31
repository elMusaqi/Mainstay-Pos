import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Cell
} from 'recharts';
import {
  Flame,
  Clock,
  Calendar,
  DollarSign,
  TrendingUp,
  Users,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Coffee,
  HelpCircle,
  Filter,
  RefreshCw,
  ShoppingBag,
  ArrowUpRight,
  ChevronRight,
  Sun,
  Sunset,
  Moon,
  Zap,
  Tag,
  FileSpreadsheet,
  Download,
  FileDown
} from 'lucide-react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { Order } from '../../types';
import { addRecord } from '../../lib/db';
import { downloadFinancialInsightsCsv } from '../../utils/exportFinancialCsv';

interface TimeCellData {
  dayIndex: number; // 0 = Senin ... 6 = Minggu
  dayName: string;
  hour: number; // 0 .. 23
  hourLabel: string;
  orders: Order[];
  orderCount: number;
  totalSales: number;
  totalCups: number;
  avgOrderValue: number;
  isPeak: boolean;
}

const DAYS_OF_WEEK = [
  { index: 0, jsDay: 1, name: 'Senin', short: 'Sen' },
  { index: 1, jsDay: 2, name: 'Selasa', short: 'Sel' },
  { index: 2, jsDay: 3, name: 'Rabu', short: 'Rab' },
  { index: 3, jsDay: 4, name: 'Kamis', short: 'Kam' },
  { index: 4, jsDay: 5, name: 'Jumat', short: 'Jum' },
  { index: 5, jsDay: 6, name: 'Sabtu', short: 'Sab' },
  { index: 6, jsDay: 0, name: 'Minggu', short: 'Min' }
];

type MetricType = 'sales' | 'orders' | 'aov' | 'cups';
type HoursRange = 'operational' | 'full'; // operational = 07:00 - 23:00, full = 00:00 - 23:00
type DateFilter = '7days' | '30days' | 'month' | 'all';
type PaletteTheme = 'flame' | 'purple';

export default function FinancialInsightsTab() {
  const { orders, menus, expenses } = useDataStore();
  const { showToast } = useStore();

  // Filters & Controls
  const [metric, setMetric] = useState<MetricType>('sales');
  const [hoursRange, setHoursRange] = useState<HoursRange>('operational');
  const [dateFilter, setDateFilter] = useState<DateFilter>('30days');
  const [palette, setPalette] = useState<PaletteTheme>('flame');
  const [selectedCell, setSelectedCell] = useState<TimeCellData | null>(null);
  const [hoveredCell, setHoveredCell] = useState<TimeCellData | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Hour limits
  const startHour = hoursRange === 'operational' ? 7 : 0;
  const endHour = 23; // inclusive
  const hoursList = useMemo(() => {
    const list: number[] = [];
    for (let h = startHour; h <= endHour; h++) {
      list.push(h);
    }
    return list;
  }, [startHour, endHour]);

  // Date boundaries
  const { filterStartTime, filterEndTime, dateFilterLabel } = useMemo(() => {
    const now = new Date();
    const end = now.getTime();
    let start = 0;
    let label = '30 Hari Terakhir';

    if (dateFilter === '7days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      d.setHours(0, 0, 0, 0);
      start = d.getTime();
      label = '7 Hari Terakhir';
    } else if (dateFilter === '30days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      d.setHours(0, 0, 0, 0);
      start = d.getTime();
      label = '30 Hari Terakhir';
    } else if (dateFilter === 'month') {
      const d = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      start = d.getTime();
      label = 'Bulan Ini (' + now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) + ')';
    } else {
      start = 0;
      label = 'Semua Riwayat Penjualan';
    }

    return { filterStartTime: start, filterEndTime: end, dateFilterLabel: label };
  }, [dateFilter]);

  // Filtered orders (exclude Void)
  const validOrders = useMemo(() => {
    return orders.filter(o => {
      if (o.status === 'Void') return false;
      if (filterStartTime > 0 && (o.createdAt < filterStartTime || o.createdAt > filterEndTime)) {
        return false;
      }
      return true;
    });
  }, [orders, filterStartTime, filterEndTime]);

  // Build the 7 x 24 (or 7 x 17) Heatmap Matrix
  const {
    matrix,
    maxSales,
    maxOrders,
    maxCups,
    maxAov,
    dailyTotals,
    hourlyTotals,
    peakSlot,
    slowSlot,
    peakDay,
    totalWindowSales,
    totalWindowOrders
  } = useMemo(() => {
    let maxS = 0;
    let maxO = 0;
    let maxC = 0;
    let maxA = 0;

    let highestCell: TimeCellData | null = null;
    let lowestOperationalCell: TimeCellData | null = null;
    let minSalesInOperating = Infinity;

    // Daily & Hourly Aggregators
    const dayTotalsMap: { [key: number]: { sales: number; orders: number; cups: number } } = {};
    const hourTotalsMap: { [key: number]: { sales: number; orders: number; cups: number } } = {};

    DAYS_OF_WEEK.forEach(d => {
      dayTotalsMap[d.index] = { sales: 0, orders: 0, cups: 0 };
    });

    for (let h = 0; h <= 23; h++) {
      hourTotalsMap[h] = { sales: 0, orders: 0, cups: 0 };
    }

    // Build empty grid
    const grid: TimeCellData[][] = DAYS_OF_WEEK.map(dayInfo => {
      return hoursList.map(hour => {
        const hourLabel = `${String(hour).padStart(2, '0')}:00`;
        return {
          dayIndex: dayInfo.index,
          dayName: dayInfo.name,
          hour,
          hourLabel,
          orders: [],
          orderCount: 0,
          totalSales: 0,
          totalCups: 0,
          avgOrderValue: 0,
          isPeak: false
        };
      });
    });

    let windowSales = 0;
    let windowOrders = 0;

    // Populate with valid orders
    validOrders.forEach(order => {
      const date = new Date(order.createdAt);
      const jsDay = date.getDay(); // 0 = Sun ... 6 = Sat
      const hour = date.getHours();

      // Find our day index (0 = Senin ... 6 = Minggu)
      const dayConfig = DAYS_OF_WEEK.find(d => d.jsDay === jsDay);
      if (!dayConfig) return;

      const dayIdx = dayConfig.index;
      const sales = order.grandTotal || 0;
      const cups = order.items
        ? order.items.reduce((sum, item) => sum + (item.quantity || 1), 0)
        : 1;

      // Update aggregators
      dayTotalsMap[dayIdx].sales += sales;
      dayTotalsMap[dayIdx].orders += 1;
      dayTotalsMap[dayIdx].cups += cups;

      hourTotalsMap[hour].sales += sales;
      hourTotalsMap[hour].orders += 1;
      hourTotalsMap[hour].cups += cups;

      windowSales += sales;
      windowOrders += 1;

      // Check if hour is within current range
      const hourIdx = hoursList.indexOf(hour);
      if (hourIdx !== -1) {
        const cell = grid[dayIdx][hourIdx];
        cell.orders.push(order);
        cell.orderCount += 1;
        cell.totalSales += sales;
        cell.totalCups += cups;
      }
    });

    // Compute AOV and find maxes
    grid.forEach(row => {
      row.forEach(cell => {
        cell.avgOrderValue = cell.orderCount > 0 ? Math.round(cell.totalSales / cell.orderCount) : 0;
        if (cell.totalSales > maxS) maxS = cell.totalSales;
        if (cell.orderCount > maxO) maxO = cell.orderCount;
        if (cell.totalCups > maxC) maxC = cell.totalCups;
        if (cell.avgOrderValue > maxA) maxA = cell.avgOrderValue;

        if (!highestCell || cell.totalSales > highestCell.totalSales) {
          highestCell = cell;
        }

        // Only consider operational hours (e.g. 09:00 - 21:00) for slowSlot recommendation
        if (cell.hour >= 9 && cell.hour <= 21) {
          if (cell.totalSales < minSalesInOperating) {
            minSalesInOperating = cell.totalSales;
            lowestOperationalCell = cell;
          }
        }
      });
    });

    // Tag peak cells (cells that are >= 70% of maxSales when maxSales > 0)
    if (maxS > 0) {
      grid.forEach(row => {
        row.forEach(cell => {
          if (cell.totalSales >= maxS * 0.75 && cell.totalSales > 0) {
            cell.isPeak = true;
          }
        });
      });
    }

    // Determine Peak Day
    let bestDay = DAYS_OF_WEEK[0];
    let highestDaySales = -1;
    DAYS_OF_WEEK.forEach(d => {
      if (dayTotalsMap[d.index].sales > highestDaySales) {
        highestDaySales = dayTotalsMap[d.index].sales;
        bestDay = d;
      }
    });

    return {
      matrix: grid,
      maxSales: maxS || 1,
      maxOrders: maxO || 1,
      maxCups: maxC || 1,
      maxAov: maxA || 1,
      dailyTotals: dayTotalsMap,
      hourlyTotals: hourTotalsMap,
      peakSlot: highestCell && (highestCell as TimeCellData).totalSales > 0 ? highestCell : null,
      slowSlot: lowestOperationalCell,
      peakDay: {
        ...bestDay,
        sales: highestDaySales,
        orders: dayTotalsMap[bestDay.index]?.orders || 0
      },
      totalWindowSales: windowSales,
      totalWindowOrders: windowOrders
    };
  }, [validOrders, hoursList]);

  // Color Intensity Function
  const getCellIntensity = (cell: TimeCellData): number => {
    let val = 0;
    let maxVal = 1;

    if (metric === 'sales') {
      val = cell.totalSales;
      maxVal = maxSales;
    } else if (metric === 'orders') {
      val = cell.orderCount;
      maxVal = maxOrders;
    } else if (metric === 'cups') {
      val = cell.totalCups;
      maxVal = maxCups;
    } else if (metric === 'aov') {
      val = cell.avgOrderValue;
      maxVal = maxAov;
    }

    if (val === 0) return 0;
    const ratio = Math.min(1, Math.max(0.1, val / maxVal));
    return ratio;
  };

  const getCellBgClass = (intensity: number, isPeak: boolean): string => {
    if (intensity === 0) {
      return 'bg-gray-50/80 text-gray-400 border-gray-100 hover:bg-gray-100 hover:border-gray-200';
    }

    if (palette === 'flame') {
      if (intensity < 0.25) {
        return 'bg-amber-100 text-amber-900 border-amber-200 hover:bg-amber-200';
      } else if (intensity < 0.5) {
        return 'bg-amber-300 text-amber-950 border-amber-400 hover:bg-amber-400';
      } else if (intensity < 0.75) {
        return 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600 font-bold shadow-2xs';
      } else {
        return 'bg-gradient-to-br from-orange-600 to-rose-600 text-white border-orange-700 hover:from-orange-700 hover:to-rose-700 font-black shadow-xs ring-1 ring-amber-400/50';
      }
    } else {
      // Purple / Indigo palette
      if (intensity < 0.25) {
        return 'bg-indigo-100 text-indigo-900 border-indigo-200 hover:bg-indigo-200';
      } else if (intensity < 0.5) {
        return 'bg-indigo-300 text-indigo-950 border-indigo-400 hover:bg-indigo-400';
      } else if (intensity < 0.75) {
        return 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700 font-bold shadow-2xs';
      } else {
        return 'bg-gradient-to-br from-indigo-700 to-purple-800 text-white border-purple-900 hover:from-indigo-800 hover:to-purple-900 font-black shadow-xs ring-1 ring-purple-300/50';
      }
    }
  };

  // Seed sample peak data for immediate visualization testing
  const handleSeedRealisticData = async () => {
    if (!confirm('Apakah Anda ingin memuat data simulasi transaksi 7 hari untuk menguji visualisasi Heatmap jam operasional?')) {
      return;
    }

    setIsSeeding(true);
    try {
      const now = new Date();
      // Realistic beverage café traffic distribution:
      // Pagi (08:00 - 10:00): Moderate
      // Siang (12:00 - 14:30): High
      // Sore (15:00 - 17:30): Peak Rush (Sangat Ramai)
      // Malam (19:00 - 21:30): Hangout Peak (Sangat Ramai)
      const drinkTemplates = [
        { name: 'Kopi Susu Gula Aren', price: 18000 },
        { name: 'Americano Ice', price: 15000 },
        { name: 'Matcha Latte Ice', price: 22000 },
        { name: 'Caramel Macchiato', price: 25000 },
        { name: 'Earl Grey Milk Tea', price: 20000 },
        { name: 'Croissant Butter', price: 24000 }
      ];

      const seedTransactions: Partial<Order>[] = [];

      // Loop through past 7 days
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const targetDate = new Date(now);
        targetDate.setDate(targetDate.getDate() - dayOffset);
        const dayOfWeek = targetDate.getDay(); // 0 = Sun, 6 = Sat
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

        // Schedule hours with weights
        const hourSchedules = [
          { hour: 8, orders: isWeekend ? 2 : 4, avgVal: 18000 },
          { hour: 9, orders: isWeekend ? 3 : 6, avgVal: 22000 },
          { hour: 10, orders: isWeekend ? 4 : 5, avgVal: 20000 },
          { hour: 11, orders: isWeekend ? 6 : 7, avgVal: 35000 },
          { hour: 12, orders: isWeekend ? 9 : 12, avgVal: 42000 },
          { hour: 13, orders: isWeekend ? 11 : 14, avgVal: 45000 },
          { hour: 14, orders: isWeekend ? 14 : 16, avgVal: 48000 }, // Peak afternoon
          { hour: 15, orders: isWeekend ? 16 : 18, avgVal: 52000 }, // Peak afternoon
          { hour: 16, orders: isWeekend ? 12 : 11, avgVal: 38000 },
          { hour: 17, orders: isWeekend ? 8 : 7, avgVal: 25000 },
          { hour: 18, orders: isWeekend ? 10 : 9, avgVal: 36000 },
          { hour: 19, orders: isWeekend ? 18 : 13, avgVal: 55000 }, // Peak evening
          { hour: 20, orders: isWeekend ? 20 : 15, avgVal: 60000 }, // Peak evening
          { hour: 21, orders: isWeekend ? 14 : 8, avgVal: 40000 },
          { hour: 22, orders: isWeekend ? 6 : 3, avgVal: 22000 }
        ];

        for (const schedule of hourSchedules) {
          for (let k = 0; k < schedule.orders; k++) {
            const time = new Date(targetDate);
            time.setHours(schedule.hour, Math.floor(Math.random() * 55), Math.floor(Math.random() * 50));

            const drink = drinkTemplates[k % drinkTemplates.length];
            const qty = (k % 3 === 0) ? 2 : 1;
            const subtotal = drink.price * qty;

            seedTransactions.push({
              id: `SMP-${Date.now().toString(36).substring(3)}-${dayOffset}${schedule.hour}${k}`,
              type: k % 4 === 0 ? 'GrabFood' : 'Walk-in',
              status: 'Completed',
              items: [
                {
                  id: `item-${Date.now()}-${k}`,
                  menuId: 'menu-1',
                  name: drink.name,
                  price: drink.price,
                  quantity: qty
                }
              ],
              subtotal,
              discount: 0,
              tax: 0,
              grandTotal: subtotal,
              paymentMethod: k % 2 === 0 ? 'QRIS' : 'Cash',
              customerName: `Pelanggan ${schedule.hour}:${k * 10}`,
              createdAt: time.getTime(),
              tableNumber: k % 3 === 0 ? `Meja 0${(k % 6) + 1}` : undefined
            });
          }
        }
      }

      // Add to database in batch
      for (const orderData of seedTransactions) {
        await addRecord<Order>('orders', orderData as Order);
      }

      alert(`Berhasil memuat ${seedTransactions.length} simulasi pesanan realistik sepanjang 7 hari! Heatmap kini memiliki pola jam sibuk.`);
    } catch (e) {
      console.error(e);
      alert('Gagal memuat data simulasi.');
    } finally {
      setIsSeeding(false);
    }
  };

  // Chart data: Hourly Sales Curve across the filtered orders
  const hourlyChartData = useMemo(() => {
    return hoursList.map(h => {
      const stats = hourlyTotals[h] || { sales: 0, orders: 0, cups: 0 };
      return {
        hour: `${String(h).padStart(2, '0')}:00`,
        hourNum: h,
        sales: stats.sales,
        orders: stats.orders,
        cups: stats.cups
      };
    });
  }, [hoursList, hourlyTotals]);

  // Chart data: Day of Week Comparison
  const dayOfWeekChartData = useMemo(() => {
    return DAYS_OF_WEEK.map(d => {
      const stats = dailyTotals[d.index] || { sales: 0, orders: 0, cups: 0 };
      return {
        day: d.name,
        short: d.short,
        sales: stats.sales,
        orders: stats.orders,
        cups: stats.cups
      };
    });
  }, [dailyTotals]);

  // Format cell value depending on active metric
  const formatCellValue = (cell: TimeCellData): string => {
    if (metric === 'sales') {
      if (cell.totalSales === 0) return '-';
      if (cell.totalSales >= 1000000) {
        return `${(cell.totalSales / 1000000).toFixed(1)}M`;
      }
      if (cell.totalSales >= 1000) {
        return `${Math.round(cell.totalSales / 1000)}k`;
      }
      return `${cell.totalSales}`;
    } else if (metric === 'orders') {
      return cell.orderCount > 0 ? `${cell.orderCount}` : '-';
    } else if (metric === 'cups') {
      return cell.totalCups > 0 ? `${cell.totalCups}` : '-';
    } else {
      return cell.avgOrderValue > 0 ? `${Math.round(cell.avgOrderValue / 1000)}k` : '-';
    }
  };

  const handleDownloadCSV = () => {
    setIsExporting(true);
    try {
      const success = downloadFinancialInsightsCsv({
        orders,
        menus,
        expenses,
        dateFilterLabel,
        filterStartTime,
        filterEndTime,
        filenamePrefix: 'Financial_Insights_Daily_Sales'
      });
      if (success) {
        showToast(`Laporan CSV penjualan harian (${dateFilterLabel}) berhasil diunduh!`);
      } else {
        showToast('Gagal membuat file CSV penjualan.');
      }
    } catch (err) {
      console.error('Error exporting financial CSV:', err);
      showToast('Terjadi kendala saat mengekspor file CSV.');
    } finally {
      setTimeout(() => setIsExporting(false), 600);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20">
              <Flame className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                <span>Financial Insights & Peak Hours</span>
                <span className="text-[11px] bg-amber-100 text-amber-900 font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Heatmap Densitas
                </span>
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Peta panas densitas penjualan per jam & hari untuk mengoptimalkan staf barista, shift kerja, dan jam operasional.
              </p>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Download CSV Button for External Reporting */}
          <button
            type="button"
            id="financial-insights-download-csv-btn"
            onClick={handleDownloadCSV}
            disabled={isExporting}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-xs hover:shadow-md cursor-pointer active:scale-95 disabled:opacity-60"
            title="Download CSV: Ekspor Data Penjualan Harian & Metrik Finansial untuk Pelaporan Eksternal"
          >
            <FileSpreadsheet className={`w-4 h-4 ${isExporting ? 'animate-bounce' : ''}`} />
            <span>{isExporting ? 'Mengekspor CSV...' : 'Download CSV'}</span>
          </button>

          <button
            type="button"
            disabled={isSeeding}
            onClick={handleSeedRealisticData}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Muat data transaksi demo untuk melihat gradasi heatmap jam sibuk"
          >
            <Sparkles className={`w-3.5 h-3.5 text-amber-600 ${isSeeding ? 'animate-spin' : ''}`} />
            <span>{isSeeding ? 'Memuat Demo...' : 'Isi Data Uji Jam Sibuk'}</span>
          </button>

          <div className="bg-gray-100 p-1 rounded-2xl flex items-center gap-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPalette('flame')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                palette === 'flame'
                  ? 'bg-white text-orange-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              <span>Tema Api</span>
            </button>
            <button
              type="button"
              onClick={() => setPalette('purple')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                palette === 'purple'
                  ? 'bg-white text-purple-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-purple-600" />
              <span>Tema Indigo</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Golden Rush Hour */}
        <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/5 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Jam Puncak (Peak Hour)</span>
            <span className="p-2 rounded-xl bg-orange-100 text-orange-600">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              {peakSlot ? `${peakSlot.dayName}, ${peakSlot.hourLabel}` : 'Belum Terdeteksi'}
            </div>
            <p className="text-xs text-gray-500 font-medium">
              {peakSlot
                ? `Total Omset: Rp ${(peakSlot.totalSales || 0).toLocaleString('id-ID')} (${peakSlot.orderCount || 0} order)`
                : 'Diperlukan data transaksi'}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center gap-1 text-[11px] text-orange-700 font-semibold">
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>Volume penjualan terpadat toko</span>
          </div>
        </div>

        {/* Peak Day of Week */}
        <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Hari Terpadat</span>
            <span className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              {peakDay.sales > 0 ? peakDay.name : '-'}
            </div>
            <p className="text-xs text-gray-500 font-medium">
              {peakDay.sales > 0
                ? `Rp ${(peakDay.sales || 0).toLocaleString('id-ID')} (${peakDay.orders || 0} order)`
                : 'Belum ada transaksi'}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center gap-1 text-[11px] text-amber-800 font-semibold">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>
              {totalWindowSales > 0
                ? `${Math.round((peakDay.sales / totalWindowSales) * 100)}% dari total omset periode ini`
                : 'Kontribusi mingguan'}
            </span>
          </div>
        </div>

        {/* Filtered Sales Total */}
        <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total Omset Dianalisis</span>
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              Rp {(totalWindowSales || 0).toLocaleString('id-ID')}
            </div>
            <p className="text-xs text-gray-500 font-medium">
              Dari {totalWindowOrders} transaksi ({dateFilterLabel})
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              AOV: Rp{' '}
              {totalWindowOrders > 0
                ? (Math.round(totalWindowSales / totalWindowOrders) || 0).toLocaleString('id-ID')
                : 0}
            </span>
          </div>
        </div>

        {/* Downtime Opportunity */}
        <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Peluang Jam Sepi</span>
            <span className="p-2 rounded-xl bg-blue-100 text-blue-700">
              <Tag className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              {slowSlot ? `${slowSlot.dayName}, ${slowSlot.hourLabel}` : '-'}
            </div>
            <p className="text-xs text-gray-500 font-medium">
              Trafik paling rendah pada jam buka normal
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center gap-1 text-[11px] text-blue-700 font-semibold">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Target diskon Happy Hour</span>
          </div>
        </div>
      </div>

      {/* Control Filter Toolbar */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Metric Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-gray-500">Metrik Peta:</span>
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-2xl font-bold">
            <button
              type="button"
              onClick={() => setMetric('sales')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                metric === 'sales'
                  ? 'bg-white text-gray-900 shadow-2xs font-extrabold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Total Omset (Rp)
            </button>
            <button
              type="button"
              onClick={() => setMetric('orders')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                metric === 'orders'
                  ? 'bg-white text-gray-900 shadow-2xs font-extrabold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Jumlah Transaksi
            </button>
            <button
              type="button"
              onClick={() => setMetric('cups')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                metric === 'cups'
                  ? 'bg-white text-gray-900 shadow-2xs font-extrabold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Total Cup
            </button>
            <button
              type="button"
              onClick={() => setMetric('aov')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                metric === 'aov'
                  ? 'bg-white text-gray-900 shadow-2xs font-extrabold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Rata-rata Keranjang (AOV)
            </button>
          </div>
        </div>

        {/* Date Filter & Operating Hours Toggle */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Date range */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-2xl font-bold">
            <button
              type="button"
              onClick={() => setDateFilter('7days')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                dateFilter === '7days' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('30days')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                dateFilter === '30days' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
              }`}
            >
              30 Hari
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('month')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                dateFilter === 'month' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
              }`}
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('all')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                dateFilter === 'all' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
              }`}
            >
              Semua
            </button>
          </div>

          {/* Operating hours toggle */}
          <button
            type="button"
            onClick={() => setHoursRange(prev => (prev === 'operational' ? 'full' : 'operational'))}
            className="px-3 py-1.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Alihkan rentang jam tampilan (Jam Buka vs 24 Jam)"
          >
            <Clock className="w-3.5 h-3.5 text-gray-500" />
            <span>{hoursRange === 'operational' ? '07:00 - 23:00' : '24 Jam Penuh'}</span>
          </button>

          {/* Quick Download CSV Button */}
          <button
            type="button"
            id="financial-insights-filter-download-csv-btn"
            onClick={handleDownloadCSV}
            disabled={isExporting}
            className="px-3 py-1.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 text-xs shadow-2xs"
            title={`Download CSV (${dateFilterLabel})`}
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* HEATMAP GRID CONTAINER */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-gray-100">
          <div>
            <h2 className="font-black text-gray-900 text-base sm:text-lg flex items-center gap-2">
              <span>Heatmap Densitas Operasional</span>
              <span className="text-xs font-normal text-gray-500">
                (Klik kotak jam untuk melihat detail pesanan)
              </span>
            </h2>
            <p className="text-xs text-gray-500">
              Sumbu Y: Hari (Senin - Minggu) • Sumbu X: Jam Operasional ({startHour}:00 - {endHour}:00)
            </p>
          </div>

          {/* Dynamic Color Scale Legend */}
          <div className="flex items-center gap-2 self-start sm:self-auto text-xs">
            <span className="text-gray-400 font-medium text-[11px]">Sepi</span>
            <div className="flex items-center gap-1">
              <span className="w-4 h-4 rounded-md bg-gray-100 border border-gray-200" title="Tidak ada penjualan" />
              <span
                className={`w-4 h-4 rounded-md ${palette === 'flame' ? 'bg-amber-100 border-amber-200' : 'bg-indigo-100 border-indigo-200'} border`}
                title="Rendah (1 - 25%)"
              />
              <span
                className={`w-4 h-4 rounded-md ${palette === 'flame' ? 'bg-amber-300 border-amber-400' : 'bg-indigo-300 border-indigo-400'} border`}
                title="Sedang (26 - 50%)"
              />
              <span
                className={`w-4 h-4 rounded-md ${palette === 'flame' ? 'bg-amber-500 border-amber-600' : 'bg-indigo-600 border-indigo-700'} border`}
                title="Ramai (51 - 75%)"
              />
              <span
                className={`w-4 h-4 rounded-md ${palette === 'flame' ? 'bg-gradient-to-r from-orange-600 to-rose-600 border-orange-700' : 'bg-gradient-to-r from-indigo-700 to-purple-800 border-purple-900'} border shadow-2xs`}
                title="Puncak / Rush Hour (76 - 100%)"
              />
            </div>
            <span className="text-gray-900 font-bold text-[11px] flex items-center gap-0.5">
              <span>Ramai</span>
              <Flame className="w-3 h-3 text-orange-500" />
            </span>
          </div>
        </div>

        {/* Scrollable Heatmap Table Matrix */}
        <div className="overflow-x-auto pb-2 -mx-2 sm:mx-0">
          <div className="min-w-[780px] p-2">
            {/* Header: Hour labels */}
            <div className="grid grid-cols-[80px_repeat(auto-fit,minmax(34px,1fr))_88px] gap-1 mb-1.5 text-center text-[10px] font-bold text-gray-500">
              <div className="text-left font-bold text-gray-700 pl-1">Hari \ Jam</div>
              {hoursList.map(h => (
                <div key={h} className="py-1 rounded-md bg-gray-50 text-gray-600">
                  {h}
                </div>
              ))}
              <div className="text-right font-bold text-gray-800 pr-1">Total Hari</div>
            </div>

            {/* Matrix Rows: One row per day */}
            <div className="space-y-1.5">
              {matrix.map((row, dayIdx) => {
                const dayConfig = DAYS_OF_WEEK[dayIdx];
                const dayTotal = dailyTotals[dayConfig.index] || { sales: 0, orders: 0, cups: 0 };
                const isDayPeak = dayConfig.index === peakDay.index && peakDay.sales > 0;

                return (
                  <div
                    key={dayConfig.name}
                    className="grid grid-cols-[80px_repeat(auto-fit,minmax(34px,1fr))_88px] gap-1 items-center"
                  >
                    {/* Day label */}
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 pl-1">
                      <span className={isDayPeak ? 'text-orange-600 font-black' : ''}>{dayConfig.name}</span>
                      {isDayPeak && <Flame className="w-3 h-3 text-orange-500 shrink-0" />}
                    </div>

                    {/* Cell for each hour */}
                    {row.map(cell => {
                      const intensity = getCellIntensity(cell);
                      const bgClass = getCellBgClass(intensity, cell.isPeak);
                      const isSelected =
                        selectedCell?.dayIndex === cell.dayIndex && selectedCell?.hour === cell.hour;
                      const formattedText = formatCellValue(cell);

                      return (
                        <button
                          key={cell.hour}
                          type="button"
                          onClick={() => setSelectedCell(cell)}
                          onMouseEnter={() => setHoveredCell(cell)}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`h-11 sm:h-12 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer relative group ${bgClass} ${
                            isSelected ? 'ring-2 ring-gray-900 ring-offset-2 scale-105 z-10 shadow-md' : ''
                          }`}
                          title={`${cell.dayName} pukul ${cell.hourLabel}: Rp ${(cell.totalSales || 0).toLocaleString('id-ID')} (${cell.orderCount || 0} order)`}
                        >
                          <span className="text-[10px] sm:text-[11px] font-mono leading-none tracking-tight">
                            {formattedText}
                          </span>

                          {cell.isPeak && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-white shadow-xs" />
                          )}
                        </button>
                      );
                    })}

                    {/* Daily aggregate cell */}
                    <div className="text-right pr-1">
                      <div className="text-xs font-black text-gray-900 font-mono">
                        {metric === 'sales'
                          ? dayTotal.sales >= 1000000
                            ? `Rp ${(dayTotal.sales / 1000000).toFixed(2)}M`
                            : `Rp ${Math.round(dayTotal.sales / 1000)}k`
                          : metric === 'orders'
                          ? `${dayTotal.orders} ord`
                          : `${dayTotal.cups} cup`}
                      </div>
                      <div className="text-[10px] text-gray-400">
                        {totalWindowSales > 0 ? `${Math.round((dayTotal.sales / totalWindowSales) * 100)}%` : '0%'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Row: Hourly Aggregates */}
            <div className="grid grid-cols-[80px_repeat(auto-fit,minmax(34px,1fr))_88px] gap-1 mt-2 pt-2 border-t border-dashed border-gray-200 text-center items-center">
              <div className="text-left font-bold text-xs text-gray-700 pl-1">Total/Jam</div>
              {hoursList.map(h => {
                const hourStat = hourlyTotals[h] || { sales: 0, orders: 0, cups: 0 };
                const isTopHour = peakSlot && peakSlot.hour === h;

                return (
                  <div
                    key={h}
                    className={`py-1 rounded-lg text-[9px] font-mono font-bold ${
                      isTopHour ? 'bg-orange-100 text-orange-900 border border-orange-200' : 'text-gray-600'
                    }`}
                  >
                    {metric === 'sales'
                      ? hourStat.sales >= 1000000
                        ? `${(hourStat.sales / 1000000).toFixed(1)}M`
                        : `${Math.round(hourStat.sales / 1000)}k`
                      : `${hourStat.orders}`}
                  </div>
                );
              })}
              <div className="text-right font-black text-xs text-gray-900 pr-1">
                {metric === 'sales' ? `Rp ${(totalWindowSales / 1000000).toFixed(1)}M` : `${totalWindowOrders} ord`}
              </div>
            </div>
          </div>
        </div>

        {/* Hover / Selected Quick Inspector Bar */}
        {(hoveredCell || selectedCell) && (
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md animate-fadeIn">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-black text-amber-400 shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold flex items-center gap-2">
                  <span>
                    {(hoveredCell || selectedCell)?.dayName},{' '}
                    {(hoveredCell || selectedCell)?.hourLabel} -{' '}
                    {String(Number((hoveredCell || selectedCell)?.hour) + 1).padStart(2, '0')}:00
                  </span>
                  {(hoveredCell || selectedCell)?.isPeak && (
                    <span className="text-[10px] bg-orange-500 text-white font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Flame className="w-3 h-3" /> Jam Puncak
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-300 flex items-center gap-3 mt-0.5 flex-wrap">
                  <span>
                    Total Omset:{' '}
                    <strong className="text-amber-400 font-mono">
                      Rp {((hoveredCell || selectedCell)?.totalSales || 0).toLocaleString('id-ID')}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Volume:{' '}
                    <strong className="text-white">
                      {(hoveredCell || selectedCell)?.orderCount || 0} Transaksi
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Rata-rata Keranjang (AOV):{' '}
                    <strong className="text-white font-mono">
                      Rp {((hoveredCell || selectedCell)?.avgOrderValue || 0).toLocaleString('id-ID')}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {selectedCell && (
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="self-end sm:self-auto px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Tutup Pilihan
              </button>
            )}
          </div>
        )}
      </div>

      {/* SELECTED CELL DRILL-DOWN DRAWER */}
      {selectedCell && selectedCell.orders.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-amber-300 shadow-md space-y-4 animate-in fade-in-50 zoom-in-95">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <div>
              <div className="text-xs font-bold text-amber-700 uppercase tracking-wider">
                Detail Transaksi Pada Slot Ini
              </div>
              <h3 className="text-lg font-black text-gray-900 tracking-tight">
                {selectedCell.dayName}, Pukul {selectedCell.hourLabel} ({selectedCell.orders.length} Pesanan)
              </h3>
            </div>
            <div className="text-xs font-bold text-gray-500">
              Total Omset Slot: <span className="text-gray-900 font-mono font-black text-sm">Rp {(selectedCell.totalSales || 0).toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {selectedCell.orders.slice(0, 6).map(order => (
              <div
                key={order.id}
                className="bg-gray-50 rounded-2xl p-3 border border-gray-200 text-xs space-y-2 hover:bg-white transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono font-black text-gray-900">#{order.id}</span>
                    <div className="text-[11px] text-gray-500">
                      {order.customerName || 'Pelanggan'} • {order.type}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                    {order.paymentMethod}
                  </span>
                </div>

                <div className="space-y-1 text-gray-600 border-t border-dashed border-gray-200 pt-1.5">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-[11px]">
                      <span className="truncate pr-2">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-mono font-bold shrink-0">
                        Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-1 border-t border-gray-200 font-bold">
                  <span className="text-gray-500">Total</span>
                  <span className="text-emerald-700 font-mono">
                    Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OPERATIONAL STRATEGY & SHIFT RECOMMENDATIONS (Points for Owner) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Staffing Allocation Matrix */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-purple-100 text-purple-800">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-gray-900 text-base">
                Rekomendasi Alokasi Staf Berdasarkan Jam Sibuk
              </h3>
              <p className="text-xs text-gray-500">
                Panduan penyesuaian jadwal shift barista & kasir untuk menghindari antrian panjang atau overstaffing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {/* Shift Pagi */}
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Sun className="w-4 h-4 text-amber-600" /> Shift Pagi
                </span>
                <span className="text-[10px] bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded-full">
                  07:00 - 12:00
                </span>
              </div>
              <div className="text-xs text-gray-700 space-y-1">
                <p className="font-bold text-gray-900">Beban: Ringan - Sedang</p>
                <p className="text-[11px] text-gray-600">
                  Fokus pada menu sarapan & takeaway kopi cepat.
                </p>
                <div className="pt-2 text-[11px] font-bold text-amber-800">
                  ✓ Rekomendasi: 1 Barista + 1 Kasir (2 Staf)
                </div>
              </div>
            </div>

            {/* Shift Sore (Rush Hour) */}
            <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 space-y-2 relative shadow-xs">
              <div className="absolute -top-2.5 right-3 bg-rose-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs flex items-center gap-1">
                <Flame className="w-3 h-3" /> Rush Hour
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-950 flex items-center gap-1.5">
                  <Sunset className="w-4 h-4 text-rose-600" /> Shift Sore
                </span>
                <span className="text-[10px] bg-rose-200 text-rose-900 font-bold px-2 py-0.5 rounded-full">
                  13:00 - 17:30
                </span>
              </div>
              <div className="text-xs text-gray-700 space-y-1">
                <p className="font-bold text-rose-950">Beban: TERTINGGI (Peak)</p>
                <p className="text-[11px] text-rose-800/80">
                  Antrian meja dan ojol mencapai titik tertinggi harian.
                </p>
                <div className="pt-2 text-[11px] font-bold text-rose-900">
                  ✓ Rekomendasi: 3 Barista + 1 Kasir + 1 Runner
                </div>
              </div>
            </div>

            {/* Shift Malam */}
            <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Moon className="w-4 h-4 text-indigo-600" /> Shift Malam
                </span>
                <span className="text-[10px] bg-indigo-200 text-indigo-900 font-bold px-2 py-0.5 rounded-full">
                  18:00 - 22:30
                </span>
              </div>
              <div className="text-xs text-gray-700 space-y-1">
                <p className="font-bold text-gray-900">Beban: Ramai Hangout</p>
                <p className="text-[11px] text-gray-600">
                  Trafik dine-in meja dengan basket size lebih tinggi.
                </p>
                <div className="pt-2 text-[11px] font-bold text-indigo-900">
                  ✓ Rekomendasi: 2 Barista + 1 Kasir (3 Staf)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Actionable Revenue Boosting Opportunities */}
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-3xl p-5 sm:p-6 border border-amber-200 shadow-xs space-y-3.5">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500 text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-gray-900 text-base">Strategi Pertumbuhan</h3>
              <p className="text-xs text-gray-500">Peluang optimasi operasional</p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs text-gray-700">
            <div className="bg-white p-3 rounded-2xl border border-amber-100 shadow-2xs space-y-1">
              <div className="font-bold text-amber-900 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-amber-600" />
                <span>Happy Hour Jam Sepi</span>
              </div>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                Trafik terendah terjadi pada {slowSlot ? `${slowSlot.dayName} jam ${slowSlot.hourLabel}` : 'pagi hari'}. Buat voucher promo diskon 15% pada jam tersebut untuk mendongkrak omset.
              </p>
            </div>

            <div className="bg-white p-3 rounded-2xl border border-amber-100 shadow-2xs space-y-1">
              <div className="font-bold text-orange-900 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-600" />
                <span>Self-Order Meja di Jam Puncak</span>
              </div>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                Pada jam puncak {peakSlot ? `${peakSlot.dayName} ${peakSlot.hourLabel}` : 'sore hari'}, pasang akrilik QR Meja di seluruh meja agar pelanggan dapat memesan mandiri tanpa antri di kasir.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CHARTS: HOURLY & DAY-OF-WEEK DISTRIBUTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Hourly Distribution Curve */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-black text-gray-900 text-base flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Kurva Penjualan Berdasarkan Jam</span>
              </h3>
              <p className="text-xs text-gray-500">Akumulasi omset per jam sepanjang periode {dateFilterLabel}</p>
            </div>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="hour" stroke="#9ca3af" fontSize={10} tickLine={false} />
                <YAxis
                  stroke="#9ca3af"
                  fontSize={10}
                  tickLine={false}
                  tickFormatter={val => (val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : `${val / 1000}k`)}
                />
                <RechartsTooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-gray-900 text-white text-xs p-2.5 rounded-xl shadow-lg border border-gray-800">
                          <div className="font-bold text-amber-400">Pukul {data.hour}</div>
                          <div>Total Omset: Rp {Number(data.sales || 0).toLocaleString('id-ID')}</div>
                          <div>Total Order: {data.orders} transaksi</div>
                          <div>Total Cup: {data.cups} gelas</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="sales" radius={[6, 6, 0, 0]}>
                  {hourlyChartData.map((entry, index) => {
                    const isPeak = peakSlot && peakSlot.hour === entry.hourNum;
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={isPeak ? '#ea580c' : '#f59e0b'}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Day-of-Week Comparison */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-black text-gray-900 text-base flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-purple-600" />
                <span>Perbandingan Omset Berdasarkan Hari</span>
              </h3>
              <p className="text-xs text-gray-500">Total omset Senin s/d Minggu sepanjang periode {dateFilterLabel}</p>
            </div>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayOfWeekChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="day" stroke="#9ca3af" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="#9ca3af"
                  fontSize={10}
                  tickLine={false}
                  tickFormatter={val => (val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : `${val / 1000}k`)}
                />
                <RechartsTooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-gray-900 text-white text-xs p-2.5 rounded-xl shadow-lg border border-gray-800">
                          <div className="font-bold text-purple-400">{data.day}</div>
                          <div>Total Omset: Rp {Number(data.sales || 0).toLocaleString('id-ID')}</div>
                          <div>Total Order: {data.orders} transaksi</div>
                          <div>Total Cup: {data.cups} gelas</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="sales" radius={[6, 6, 0, 0]}>
                  {dayOfWeekChartData.map((entry, index) => {
                    const isPeak = entry.day === peakDay.name && peakDay.sales > 0;
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={isPeak ? '#7c3aed' : '#a855f7'}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Dedicated CSV Export Section for External Reporting */}
      <div className="bg-gradient-to-br from-emerald-900 to-teal-950 rounded-3xl p-6 text-white shadow-md border border-emerald-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-800/60 border border-emerald-600/40 text-emerald-200 text-[11px] font-bold uppercase tracking-wider">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ekspor Pelaporan Eksternal</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Ekspor Data Penjualan Harian & Metrik Finansial
            </h3>
            <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
              Unduh ringkasan buku kas harian periode <strong>{dateFilterLabel}</strong> dalam format file CSV (.csv) standar akuntansi. Mencakup rincian tanggal, hari, total pesanan, cup terjual, omset kotor/bersih, diskon promo, metode bayar (Tunai, QRIS, Ojol), estimasi HPP bahan baku, margin laba, rata-rata belanja (AOV), jam teramai, serta menu terlaris.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-emerald-200 font-medium">
              <span className="bg-emerald-800/40 border border-emerald-700/50 px-2.5 py-0.5 rounded-lg">
                ✓ Format Excel &amp; Google Sheets
              </span>
              <span className="bg-emerald-800/40 border border-emerald-700/50 px-2.5 py-0.5 rounded-lg">
                ✓ UTF-8 Encoding Rapi
              </span>
              <span className="bg-emerald-800/40 border border-emerald-700/50 px-2.5 py-0.5 rounded-lg">
                ✓ Baris Ringkasan Total Otomatis
              </span>
            </div>
          </div>

          <div className="shrink-0 flex flex-col sm:flex-row md:flex-col gap-3">
            <button
              type="button"
              id="financial-insights-footer-download-csv-btn"
              onClick={handleDownloadCSV}
              disabled={isExporting}
              className="px-6 py-3.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 active:bg-emerald-500 text-emerald-950 font-black text-sm flex items-center justify-center gap-2.5 transition-all shadow-lg shadow-emerald-950/40 cursor-pointer active:scale-95 disabled:opacity-60"
            >
              <Download className={`w-5 h-5 ${isExporting ? 'animate-bounce' : ''}`} />
              <span>{isExporting ? 'Mengekspor CSV...' : 'Download CSV Laporan'}</span>
            </button>
            <span className="text-[11px] text-emerald-300 text-center">
              Total {validOrders.length} transaksi ({dateFilterLabel})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
