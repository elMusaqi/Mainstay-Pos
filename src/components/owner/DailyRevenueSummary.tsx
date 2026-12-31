import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  LineChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell
} from 'recharts';
import { Order } from '../../types';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  DollarSign,
  ShoppingBag,
  BarChart3,
  ArrowUpRight,
  Clock,
  CreditCard,
  Wallet,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  Award,
  CircleDollarSign
} from 'lucide-react';

interface DailyRevenueSummaryProps {
  orders: Order[];
}

type TimeHorizon = '7days' | '14days' | '30days' | 'today_hourly';
type ChartStyle = 'composed' | 'revenue_area' | 'orders_line';

interface DayDataPoint {
  dateKey: string;
  dayName: string;
  dateLabel: string;
  displayLabel: string;
  fullDate: string;
  revenue: number;
  orderCount: number;
  cups: number;
  aov: number; // Average Order Value
  cashRevenue: number;
  qrisRevenue: number;
  otherRevenue: number;
  isToday: boolean;
}

export default function DailyRevenueSummary({ orders }: DailyRevenueSummaryProps) {
  const [horizon, setHorizon] = useState<TimeHorizon>('7days');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('composed');
  const [showTable, setShowTable] = useState(false);

  // Compute daily / hourly dataset based on selected horizon
  const {
    dataPoints,
    totalRevenue,
    totalOrders,
    totalCups,
    overallAov,
    peakPoint,
    todayRevenue,
    yesterdayRevenue,
    dayOverDayChange,
    avgDailyRevenue
  } = useMemo(() => {
    const validOrders = orders.filter(o => o.status !== 'Void');
    const now = new Date();

    const getOrderTime = (o: Order): number => {
      if (typeof o.createdAt === 'number') return o.createdAt;
      if (!o.createdAt) return 0;
      const t = new Date(o.createdAt).getTime();
      return isNaN(t) ? 0 : t;
    };

    if (horizon === 'today_hourly') {
      // 24-hour breakdown for Today
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
      const todayOrders = validOrders.filter(o => {
        const t = getOrderTime(o);
        return t >= startOfToday && t <= endOfToday;
      });

      const hourlyPoints: DayDataPoint[] = [];
      // Operating hours usually 08:00 - 23:00, let's cover 08 to 22
      for (let h = 8; h <= 22; h++) {
        const hourStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0, 0).getTime();
        const hourEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 59, 59, 999).getTime();

        const slotOrders = todayOrders.filter(o => o.createdAt >= hourStart && o.createdAt <= hourEnd);
        const slotRevenue = slotOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const slotOrdersCount = slotOrders.length;
        const slotCups = slotOrders.reduce((sum, o) => {
          return sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0);
        }, 0);

        const label = `${String(h).padStart(2, '0')}:00`;
        hourlyPoints.push({
          dateKey: label,
          dayName: label,
          dateLabel: label,
          displayLabel: label,
          fullDate: `Hari ini, jam ${label}`,
          revenue: slotRevenue,
          orderCount: slotOrdersCount,
          cups: slotCups,
          aov: slotOrdersCount > 0 ? Math.round(slotRevenue / slotOrdersCount) : 0,
          cashRevenue: slotOrders.filter(o => o.paymentMethod === 'Cash').reduce((s, o) => s + o.grandTotal, 0),
          qrisRevenue: slotOrders.filter(o => o.paymentMethod === 'QRIS').reduce((s, o) => s + o.grandTotal, 0),
          otherRevenue: slotOrders.filter(o => !['Cash', 'QRIS'].includes(o.paymentMethod)).reduce((s, o) => s + o.grandTotal, 0),
          isToday: h === now.getHours()
        });
      }

      const totRev = hourlyPoints.reduce((acc, p) => acc + p.revenue, 0);
      const totOrd = hourlyPoints.reduce((acc, p) => acc + p.orderCount, 0);
      const totCups = hourlyPoints.reduce((acc, p) => acc + p.cups, 0);
      const avgAov = totOrd > 0 ? Math.round(totRev / totOrd) : 0;

      let highest = hourlyPoints[0];
      for (const p of hourlyPoints) {
        if (p.revenue > (highest?.revenue || 0)) highest = p;
      }

      return {
        dataPoints: hourlyPoints,
        totalRevenue: totRev,
        totalOrders: totOrd,
        totalCups: totCups,
        overallAov: avgAov,
        peakPoint: highest && highest.revenue > 0 ? highest : null,
        todayRevenue: totRev,
        yesterdayRevenue: 0,
        dayOverDayChange: null,
        avgDailyRevenue: totRev
      };
    }

    // Days count (7, 14, or 30)
    const daysCount = horizon === '7days' ? 7 : horizon === '14days' ? 14 : 30;
    const points: DayDataPoint[] = [];

    for (let i = daysCount - 1; i >= 0; i--) {
      const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0).getTime();
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999).getTime();

      const dayOrders = validOrders.filter(o => {
        const t = getOrderTime(o);
        return t >= startOfDay && t <= endOfDay;
      });
      const dayRevenue = dayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
      const dayOrderCount = dayOrders.length;
      const dayCups = dayOrders.reduce((sum, o) => {
        return sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0);
      }, 0);

      const dayName = targetDate.toLocaleDateString('id-ID', { weekday: 'short' });
      const dateNum = targetDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'numeric' });
      const dateKey = targetDate.toISOString().slice(0, 10);

      points.push({
        dateKey,
        dayName,
        dateLabel: dateNum,
        displayLabel: `${dayName} (${dateNum})`,
        fullDate: targetDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        revenue: dayRevenue,
        orderCount: dayOrderCount,
        cups: dayCups,
        aov: dayOrderCount > 0 ? Math.round(dayRevenue / dayOrderCount) : 0,
        cashRevenue: dayOrders.filter(o => o.paymentMethod === 'Cash').reduce((s, o) => s + o.grandTotal, 0),
        qrisRevenue: dayOrders.filter(o => o.paymentMethod === 'QRIS').reduce((s, o) => s + o.grandTotal, 0),
        otherRevenue: dayOrders.filter(o => !['Cash', 'QRIS'].includes(o.paymentMethod)).reduce((s, o) => s + o.grandTotal, 0),
        isToday: i === 0
      });
    }

    const totRev = points.reduce((acc, p) => acc + p.revenue, 0);
    const totOrd = points.reduce((acc, p) => acc + p.orderCount, 0);
    const totCups = points.reduce((acc, p) => acc + p.cups, 0);
    const avgAov = totOrd > 0 ? Math.round(totRev / totOrd) : 0;
    const avgDaily = Math.round(totRev / daysCount);

    let highest = points[0];
    for (const p of points) {
      if (p.revenue > (highest?.revenue || 0)) highest = p;
    }

    // Compare Today vs Yesterday
    const todayP = points[points.length - 1];
    const yestP = points[points.length - 2];
    const tRev = todayP?.revenue || 0;
    const yRev = yestP?.revenue || 0;

    let dodChange: number | null = null;
    if (yRev > 0) {
      dodChange = Math.round(((tRev - yRev) / yRev) * 100);
    }

    return {
      dataPoints: points,
      totalRevenue: totRev,
      totalOrders: totOrd,
      totalCups: totCups,
      overallAov: avgAov,
      peakPoint: highest && highest.revenue > 0 ? highest : null,
      todayRevenue: tRev,
      yesterdayRevenue: yRev,
      dayOverDayChange: dodChange,
      avgDailyRevenue: avgDaily
    };
  }, [orders, horizon]);

  // Y-axis value formatter for Rupiah
  const formatYAxisRevenue = (val: number) => {
    if (val === 0) return '0';
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}jt`;
    if (val >= 1000) return `${Math.round(val / 1000)}k`;
    return String(val);
  };

  // Export Daily Breakdown to CSV
  const handleExportCsv = () => {
    let csv = 'data:text/csv;charset=utf-8,';
    csv += 'Tanggal,Hari,Total Pendapatan (Rp),Jumlah Pesanan,Total Cup,Rata-rata Order (AOV),Tunai,QRIS,Lainnya\n';
    dataPoints.forEach(p => {
      csv += `"${p.dateKey}","${p.dayName}",${p.revenue},${p.orderCount},${p.cups},${p.aov},${p.cashRevenue},${p.qrisRevenue},${p.otherRevenue}\n`;
    });
    const encodedUri = encodeURI(csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `mainstay-revenue-summary-${horizon}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div id="daily-revenue-summary-component" className="bg-white rounded-3xl border border-gray-100 shadow-xs p-5 sm:p-6 mb-6">
      {/* Header with Title & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <CircleDollarSign className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">
                Ringkasan Pendapatan & Tren Pesanan Harian
              </h3>
              <p className="text-xs text-gray-500">
                Visualisasi dinamika omset harian, volume transaksi pelanggan, dan tren rata-rata belanja (AOV)
              </p>
            </div>
          </div>
        </div>

        {/* Controls: Time Horizon & Chart Style */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Horizon Selector */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold">
            <button
              onClick={() => setHorizon('7days')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                horizon === '7days' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              7 Hari
            </button>
            <button
              onClick={() => setHorizon('14days')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                horizon === '14days' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              14 Hari
            </button>
            <button
              onClick={() => setHorizon('30days')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                horizon === '30days' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              30 Hari
            </button>
            <button
              onClick={() => setHorizon('today_hourly')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                horizon === 'today_hourly' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>Jam Hari Ini</span>
            </button>
          </div>

          {/* Chart View Mode Selector */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold">
            <button
              onClick={() => setChartStyle('composed')}
              title="Dual-Axis: Batang Omset & Garis Tren Pesanan"
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                chartStyle === 'composed' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Kombinasi
            </button>
            <button
              onClick={() => setChartStyle('revenue_area')}
              title="Area Omset Penjualan"
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                chartStyle === 'revenue_area' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Omset Saja
            </button>
            <button
              onClick={() => setChartStyle('orders_line')}
              title="Garis Tren Pesanan"
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                chartStyle === 'orders_line' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Pesanan
            </button>
          </div>

          {/* CSV Download Button */}
          <button
            onClick={handleExportCsv}
            className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer"
            title="Unduh Data Ringkasan Harian ke CSV"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
        {/* Total Revenue in Selected Horizon */}
        <div className="bg-amber-50/50 border border-amber-100/80 p-3.5 rounded-2xl">
          <div className="flex justify-between items-center text-xs text-amber-800 font-bold mb-1">
            <span>Total Omset Periode</span>
            <DollarSign className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-lg sm:text-xl font-black text-gray-900">
            Rp {(totalRevenue || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-gray-500 mt-0.5">
            Rata-rata: Rp {(avgDailyRevenue || 0).toLocaleString('id-ID')} / {horizon === 'today_hourly' ? 'jam' : 'hari'}
          </div>
        </div>

        {/* Total Orders & AOV */}
        <div className="bg-blue-50/50 border border-blue-100/80 p-3.5 rounded-2xl">
          <div className="flex justify-between items-center text-xs text-blue-800 font-bold mb-1">
            <span>Total Pesanan Selesai</span>
            <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-lg sm:text-xl font-black text-gray-900">
            {totalOrders || 0} <span className="text-xs font-semibold text-gray-500">transaksi</span>
          </div>
          <div className="text-[11px] text-gray-500 mt-0.5">
            Rata-rata: Rp {(overallAov || 0).toLocaleString('id-ID')} / order
          </div>
        </div>

        {/* Peak Performance */}
        <div className="bg-emerald-50/50 border border-emerald-100/80 p-3.5 rounded-2xl">
          <div className="flex justify-between items-center text-xs text-emerald-800 font-bold mb-1">
            <span>Puncak Penjualan</span>
            <Flame className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-1">
            {peakPoint ? `Rp ${((peakPoint.revenue || 0) / 1000).toFixed(0)}k` : '-'}
            {peakPoint && <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium truncate mt-0.5">
            {peakPoint ? `${peakPoint.displayLabel} (${peakPoint.orderCount || 0} order)` : 'Belum ada data'}
          </div>
        </div>

        {/* Today vs Yesterday Dynamics */}
        <div className="bg-purple-50/50 border border-purple-100/80 p-3.5 rounded-2xl">
          <div className="flex justify-between items-center text-xs text-purple-800 font-bold mb-1">
            <span>Penjualan Hari Ini</span>
            <Calendar className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="text-lg sm:text-xl font-black text-gray-900">
            Rp {(todayRevenue || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] mt-0.5 flex items-center gap-1">
            {dayOverDayChange !== null ? (
              dayOverDayChange >= 0 ? (
                <span className="text-emerald-600 font-bold flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> +{dayOverDayChange}% vs kemarin
                </span>
              ) : (
                <span className="text-rose-600 font-bold flex items-center">
                  <TrendingDown className="w-3 h-3 mr-0.5" /> {dayOverDayChange}% vs kemarin
                </span>
              )
            ) : (
              <span className="text-gray-400">Data live aktif</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Chart Canvas */}
      <div className="w-full h-80 min-h-[320px] pt-2">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
          {chartStyle === 'composed' ? (
            <ComposedChart data={dataPoints} margin={{ top: 10, right: 12, left: -5, bottom: 0 }}>
              <defs>
                <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#d97706" stopOpacity={0.9} />
                </linearGradient>
                <linearGradient id="barGradientToday" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity={1} />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity={1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis
                dataKey="displayLabel"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e5e7eb' }}
              />
              {/* Primary Y-Axis: Revenue (Left) */}
              <YAxis
                yAxisId="left"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRevenue}
              />
              {/* Secondary Y-Axis: Orders (Right) */}
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#6366f1"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<CustomRevenueTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: 600 }}
              />
              <Bar
                yAxisId="left"
                dataKey="revenue"
                name="Total Omset (Rp)"
                radius={[6, 6, 0, 0]}
                animationDuration={800}
              >
                {dataPoints.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.isToday ? 'url(#barGradientToday)' : 'url(#barGradient)'}
                  />
                ))}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="orderCount"
                name="Jumlah Pesanan"
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 4, fill: '#6366f1', stroke: '#fff', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }}
                animationDuration={1000}
              />
            </ComposedChart>
          ) : chartStyle === 'revenue_area' ? (
            <AreaChart data={dataPoints} margin={{ top: 10, right: 12, left: -5, bottom: 0 }}>
              <defs>
                <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis
                dataKey="displayLabel"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e5e7eb' }}
              />
              <YAxis
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxisRevenue}
              />
              <Tooltip content={<CustomRevenueTooltip />} />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Total Omset (Rp)"
                stroke="#d97706"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#areaGradient)"
                animationDuration={800}
              />
            </AreaChart>
          ) : (
            <LineChart data={dataPoints} margin={{ top: 10, right: 12, left: -5, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis
                dataKey="displayLabel"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e5e7eb' }}
              />
              <YAxis
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<CustomRevenueTooltip />} />
              <Line
                type="monotone"
                dataKey="orderCount"
                name="Jumlah Pesanan"
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 4, fill: '#6366f1', stroke: '#fff', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }}
                animationDuration={800}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Footer Info & Table Accordion Trigger */}
      <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4 text-gray-500">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
            <span>Omset Penjualan (Rp)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" />
            <span>Tren Pesanan (Order Count)</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowTable(!showTable)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-colors cursor-pointer"
        >
          <span>{showTable ? 'Sembunyikan Rincian Tabel' : 'Lihat Rincian Harian Tabel'}</span>
          {showTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Detailed Day-by-Day Table */}
      {showTable && (
        <div className="mt-4 border border-gray-100 rounded-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 font-bold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Tanggal / Waktu</th>
                  <th className="py-2.5 px-4 text-right">Pesanan Selesai</th>
                  <th className="py-2.5 px-4 text-right">Cup Terjual</th>
                  <th className="py-2.5 px-4 text-right">Rata-rata Order (AOV)</th>
                  <th className="py-2.5 px-4 text-right">Total Omset (Rp)</th>
                  <th className="py-2.5 px-4 text-right">Tunai / QRIS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dataPoints
                  .slice()
                  .reverse()
                  .map((p, idx) => (
                    <tr
                      key={idx}
                      className={`hover:bg-amber-50/20 transition-colors ${
                        p.isToday ? 'bg-amber-50/40 font-semibold' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 text-gray-800">
                        <div className="flex items-center gap-2">
                          <span>{p.fullDate}</span>
                          {p.isToday && (
                            <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                              Hari Ini
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-gray-700">
                        {p.orderCount} transaksi
                      </td>
                      <td className="py-2.5 px-4 text-right text-gray-600">{p.cups} cup</td>
                      <td className="py-2.5 px-4 text-right text-gray-600">
                        Rp {(p.aov || 0).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-amber-600 text-sm">
                        Rp {(p.revenue || 0).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[11px] text-gray-500">
                        Rp {(p.cashRevenue / 1000).toFixed(0)}k / Rp {(p.qrisRevenue / 1000).toFixed(0)}k
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// CUSTOM TOOLTIP COMPONENT FOR RECHARTS
// -------------------------------------------------------------
function CustomRevenueTooltip({ active, payload }: any) {
  if (active && payload && payload.length) {
    const data: DayDataPoint = payload[0].payload;
    return (
      <div className="bg-gray-900/95 backdrop-blur-xs text-white text-xs rounded-2xl p-4 shadow-2xl border border-gray-800 min-w-[220px]">
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-gray-800">
          <span className="font-bold text-gray-200">{data.fullDate}</span>
          {data.isToday && (
            <span className="bg-amber-500/20 text-amber-400 text-[10px] px-2 py-0.5 rounded-md font-bold">
              Live Hari Ini
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="text-gray-400">Total Penjualan:</span>
            <span className="font-black text-amber-400 text-sm">
              Rp {(data.revenue || 0).toLocaleString('id-ID')}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-gray-400">Jumlah Transaksi:</span>
            <span className="font-bold text-indigo-300">{data.orderCount || 0} pesanan</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-gray-400">Total Cup Terjual:</span>
            <span className="font-medium text-emerald-400">{data.cups || 0} cup</span>
          </div>

          <div className="flex justify-between items-center pt-1 border-t border-gray-800/80">
            <span className="text-gray-400">Rata-rata Order (AOV):</span>
            <span className="font-medium text-gray-200">
              Rp {(data.aov || 0).toLocaleString('id-ID')}
            </span>
          </div>

          <div className="flex justify-between items-center text-[10px] text-gray-400 pt-1">
            <span>Metode:</span>
            <span>
              Tunai: Rp {(data.cashRevenue / 1000).toFixed(0)}k | QRIS: Rp {(data.qrisRevenue / 1000).toFixed(0)}k
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
}
