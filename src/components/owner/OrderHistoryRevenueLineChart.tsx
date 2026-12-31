import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import { Order } from '../../types';
import {
  TrendingUp,
  Calendar,
  DollarSign,
  Receipt,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  Clock,
  ArrowUpRight,
  Filter,
  BarChart2
} from 'lucide-react';

export interface OrderHistoryRevenueLineChartProps {
  orders: Order[];
  className?: string;
  defaultExpanded?: boolean;
  onFilterReset?: () => void;
  isFiltered?: boolean;
}

type HorizonMode = 'daily' | 'hourly' | 'cumulative';
type MetricDisplay = 'revenue_only' | 'revenue_and_orders';

interface TimePoint {
  key: string;
  label: string;
  subLabel: string;
  fullDate: string;
  revenue: number;
  orderCount: number;
  cups: number;
  aov: number;
  cashRevenue: number;
  qrisRevenue: number;
  cumulativeRevenue?: number;
  smaRevenue?: number;
}

export default function OrderHistoryRevenueLineChart({
  orders,
  className = '',
  defaultExpanded = true,
  onFilterReset,
  isFiltered = false,
}: OrderHistoryRevenueLineChartProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [horizon, setHorizon] = useState<HorizonMode>('daily');
  const [metricDisplay, setMetricDisplay] = useState<MetricDisplay>('revenue_and_orders');
  const [timeRange, setTimeRange] = useState<'all' | '7days' | '30days'>('all');

  // Filter completed orders and parse timestamps safely
  const completedOrders = useMemo(() => {
    return orders.filter((o) => o && o.status === 'Completed');
  }, [orders]);

  // Apply quick time window if selected
  const activeOrders = useMemo(() => {
    if (timeRange === 'all') return completedOrders;
    const now = Date.now();
    const days = timeRange === '7days' ? 7 : 30;
    const cutoff = now - days * 24 * 60 * 60 * 1000;
    return completedOrders.filter((o) => (o.createdAt || 0) >= cutoff);
  }, [completedOrders, timeRange]);

  // Generate chart data based on horizon mode
  const { chartData, metrics, peakPoint, averageRevenue } = useMemo(() => {
    if (activeOrders.length === 0) {
      return {
        chartData: [],
        metrics: { totalRevenue: 0, totalOrders: 0, totalCups: 0, overallAov: 0 },
        peakPoint: null,
        averageRevenue: 0,
      };
    }

    const totalRevenue = activeOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    const totalOrders = activeOrders.length;
    const totalCups = activeOrders.reduce((sum, o) => {
      return sum + (o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0);
    }, 0);
    const overallAov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    let points: TimePoint[] = [];

    if (horizon === 'hourly') {
      // Aggregate by hour of day (08:00 - 22:00)
      const hourlyMap = new Map<number, { revenue: number; count: number; cups: number; cash: number; qris: number }>();
      for (let h = 8; h <= 22; h++) {
        hourlyMap.set(h, { revenue: 0, count: 0, cups: 0, cash: 0, qris: 0 });
      }

      activeOrders.forEach((o) => {
        const d = new Date(o.createdAt || Date.now());
        const h = d.getHours();
        if (hourlyMap.has(h)) {
          const cur = hourlyMap.get(h)!;
          cur.revenue += o.grandTotal || 0;
          cur.count += 1;
          cur.cups += o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0;
          if (o.paymentMethod === 'Cash') cur.cash += o.grandTotal || 0;
          if (o.paymentMethod === 'QRIS') cur.qris += o.grandTotal || 0;
        }
      });

      points = Array.from(hourlyMap.entries()).map(([h, val]) => {
        const timeStr = `${String(h).padStart(2, '0')}:00`;
        return {
          key: timeStr,
          label: timeStr,
          subLabel: `${val.count} pesanan`,
          fullDate: `Jam ${timeStr} - ${String(h + 1).padStart(2, '0')}:00`,
          revenue: val.revenue,
          orderCount: val.count,
          cups: val.cups,
          aov: val.count > 0 ? Math.round(val.revenue / val.count) : 0,
          cashRevenue: val.cash,
          qrisRevenue: val.qris,
        };
      });
    } else {
      // Group by Day (YYYY-MM-DD)
      const dayMap = new Map<
        string,
        {
          timestamp: number;
          revenue: number;
          count: number;
          cups: number;
          cash: number;
          qris: number;
        }
      >();

      activeOrders.forEach((o) => {
        const d = new Date(o.createdAt || Date.now());
        const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const existing = dayMap.get(dateKey) || {
          timestamp: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
          revenue: 0,
          count: 0,
          cups: 0,
          cash: 0,
          qris: 0,
        };
        existing.revenue += o.grandTotal || 0;
        existing.count += 1;
        existing.cups += o.items ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0) : 0;
        if (o.paymentMethod === 'Cash') existing.cash += o.grandTotal || 0;
        if (o.paymentMethod === 'QRIS') existing.qris += o.grandTotal || 0;
        dayMap.set(dateKey, existing);
      });

      // Sort days chronologically
      const sortedKeys = Array.from(dayMap.keys()).sort();

      let runningCumulative = 0;
      points = sortedKeys.map((k) => {
        const item = dayMap.get(k)!;
        const d = new Date(item.timestamp);
        const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });
        const dateFormatted = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
        runningCumulative += item.revenue;

        return {
          key: k,
          label: `${dateFormatted}`,
          subLabel: dayName,
          fullDate: d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
          revenue: item.revenue,
          orderCount: item.count,
          cups: item.cups,
          aov: item.count > 0 ? Math.round(item.revenue / item.count) : 0,
          cashRevenue: item.cash,
          qrisRevenue: item.qris,
          cumulativeRevenue: runningCumulative,
        };
      });

      // Calculate 7-day Simple Moving Average (SMA) if we have enough points
      if (points.length >= 3) {
        for (let i = 0; i < points.length; i++) {
          const windowStart = Math.max(0, i - 6);
          const slice = points.slice(windowStart, i + 1);
          const sumRev = slice.reduce((acc, p) => acc + p.revenue, 0);
          points[i].smaRevenue = Math.round(sumRev / slice.length);
        }
      }
    }

    // Find peak point
    let peak: TimePoint | null = null;
    let maxVal = 0;
    points.forEach((p) => {
      const val = horizon === 'cumulative' ? (p.cumulativeRevenue || p.revenue) : p.revenue;
      if (val > maxVal) {
        maxVal = val;
        peak = p;
      }
    });

    const avgRev = points.length > 0 ? Math.round(totalRevenue / points.length) : 0;

    return {
      chartData: points,
      metrics: { totalRevenue, totalOrders, totalCups, overallAov },
      peakPoint: peak,
      averageRevenue: avgRev,
    };
  }, [activeOrders, horizon]);

  // Format currency in compact format for YAxis
  const formatYAxis = (val: number) => {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}jt`;
    if (val >= 1000) return `${Math.round(val / 1000)}rb`;
    return String(val);
  };

  // Custom Tooltip component for Recharts
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const data: TimePoint = payload[0]?.payload;
    if (!data) return null;

    return (
      <div className="bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-gray-200 shadow-xl text-xs space-y-2 max-w-xs z-50">
        <div className="border-b border-gray-100 pb-1.5">
          <div className="font-black text-gray-900">{data.fullDate}</div>
          <div className="text-[11px] text-gray-500 font-semibold">{data.subLabel}</div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between items-center gap-4">
            <span className="text-gray-500 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
              Omset:
            </span>
            <span className="font-extrabold text-amber-700">
              Rp {data.revenue.toLocaleString('id-ID')}
            </span>
          </div>

          {horizon === 'cumulative' && data.cumulativeRevenue !== undefined && (
            <div className="flex justify-between items-center gap-4">
              <span className="text-gray-500 font-medium flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                Total Kumulatif:
              </span>
              <span className="font-extrabold text-emerald-700">
                Rp {data.cumulativeRevenue.toLocaleString('id-ID')}
              </span>
            </div>
          )}

          <div className="flex justify-between items-center gap-4">
            <span className="text-gray-500 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
              Pesanan:
            </span>
            <span className="font-bold text-gray-800">
              {data.orderCount} Transaksi ({data.cups} item)
            </span>
          </div>

          {data.orderCount > 0 && (
            <div className="flex justify-between items-center gap-4 text-[11px] pt-1 border-t border-gray-100">
              <span className="text-gray-400">Rata-rata / Order:</span>
              <span className="font-semibold text-gray-700">Rp {data.aov.toLocaleString('id-ID')}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      id="order-history-revenue-trends-container"
      className={`bg-white rounded-3xl border border-gray-200/90 shadow-2xs overflow-hidden transition-all ${className}`}
    >
      {/* Header Bar */}
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-amber-50/40 via-white to-orange-50/30 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-black text-gray-900 tracking-tight">
                Tren Pendapatan Pesanan Selesai
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-200">
                <Receipt className="w-3 h-3 text-amber-700" />
                <span>{activeOrders.length} Transaksi Riwayat</span>
              </span>
              {isFiltered && (
                <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full border border-blue-200">
                  Data Terfilter
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Grafik garis tren omset dan volume pesanan selesai dari riwayat transaksi
            </p>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Horizon toggle: Harian, Per Jam, Kumulatif */}
          <div className="flex items-center bg-gray-100 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setHorizon('daily')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                horizon === 'daily'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
              title="Kelompokkan omset berdasarkan hari transaksi"
            >
              Harian
            </button>
            <button
              type="button"
              onClick={() => setHorizon('hourly')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                horizon === 'hourly'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
              title="Kelompokkan omset berdasarkan jam transaksi (08:00 - 22:00)"
            >
              <Clock className="w-3 h-3" />
              <span>Per Jam</span>
            </button>
            <button
              type="button"
              onClick={() => setHorizon('cumulative')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                horizon === 'cumulative'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
              title="Grafik pertumbuhan omset berjalan kumulatif"
            >
              Kumulatif
            </button>
          </div>

          {/* Metric toggle: Omset Saja vs Omset + Transaksi */}
          <div className="flex items-center bg-gray-100 p-1 rounded-2xl text-xs font-bold hidden md:flex">
            <button
              type="button"
              onClick={() => setMetricDisplay('revenue_only')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                metricDisplay === 'revenue_only'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Omset
            </button>
            <button
              type="button"
              onClick={() => setMetricDisplay('revenue_and_orders')}
              className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                metricDisplay === 'revenue_and_orders'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Omset + Order
            </button>
          </div>

          {/* Expand / Collapse Button */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
            title={isExpanded ? 'Ciutkan Grafik' : 'Bentangkan Grafik'}
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ciutkan</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lihat Grafik</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Collapsible Body */}
      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 bg-amber-50/50 rounded-2xl border border-amber-100">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Total Omset Riwayat
              </span>
              <div className="text-base sm:text-lg font-black text-amber-900 mt-0.5">
                Rp {metrics.totalRevenue.toLocaleString('id-ID')}
              </div>
              <span className="text-[10px] text-amber-700">Dari {metrics.totalOrders} transaksi</span>
            </div>

            <div className="p-3 bg-blue-50/50 rounded-2xl border border-blue-100">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800">
                Rata-rata per {horizon === 'hourly' ? 'Jam' : 'Hari'}
              </span>
              <div className="text-base sm:text-lg font-black text-blue-900 mt-0.5">
                Rp {averageRevenue.toLocaleString('id-ID')}
              </div>
              <span className="text-[10px] text-blue-700">{chartData.length} titik waktu</span>
            </div>

            <div className="p-3 bg-emerald-50/50 rounded-2xl border border-emerald-100">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Rata-rata / Order (AOV)
              </span>
              <div className="text-base sm:text-lg font-black text-emerald-900 mt-0.5">
                Rp {metrics.overallAov.toLocaleString('id-ID')}
              </div>
              <span className="text-[10px] text-emerald-700">Estimasi spending / nota</span>
            </div>

            <div className="p-3 bg-orange-50/50 rounded-2xl border border-orange-100">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-800">
                Puncak Tertinggi
              </span>
              <div className="text-base sm:text-lg font-black text-orange-900 mt-0.5 truncate">
                {peakPoint ? `Rp ${peakPoint.revenue.toLocaleString('id-ID')}` : '-'}
              </div>
              <span className="text-[10px] text-orange-700 truncate block">
                {peakPoint ? `${peakPoint.label} (${peakPoint.orderCount} order)` : 'Belum ada data'}
              </span>
            </div>
          </div>

          {/* Recharts Line Chart Canvas */}
          {chartData.length > 0 ? (
            <div className="bg-gray-50/60 p-3 sm:p-4 rounded-2xl border border-gray-100">
              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 15, right: 25, left: 5, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis
                      yAxisId="left"
                      stroke="#d97706"
                      fontSize={11}
                      tickFormatter={formatYAxis}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    {metricDisplay === 'revenue_and_orders' && (
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        stroke="#0284c7"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                    )}
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                      iconType="circle"
                    />

                    {/* Reference Line for Average Daily Revenue */}
                    {averageRevenue > 0 && horizon !== 'cumulative' && (
                      <ReferenceLine
                        yAxisId="left"
                        y={averageRevenue}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                        label={{
                          value: `Rata-rata: ${formatYAxis(averageRevenue)}`,
                          fill: '#64748b',
                          fontSize: 10,
                          position: 'insideTopRight',
                        }}
                      />
                    )}

                    {/* Primary Line: Revenue */}
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey={horizon === 'cumulative' ? 'cumulativeRevenue' : 'revenue'}
                      name={horizon === 'cumulative' ? 'Total Kumulatif (Rp)' : 'Omset Pendapatan (Rp)'}
                      stroke="#d97706"
                      strokeWidth={3}
                      dot={{ r: 3.5, fill: '#d97706', stroke: '#ffffff', strokeWidth: 1.5 }}
                      activeDot={{ r: 6, fill: '#b45309', stroke: '#ffffff', strokeWidth: 2 }}
                    />

                    {/* Secondary Line: Moving Average if daily */}
                    {horizon === 'daily' && chartData.some((p) => p.smaRevenue !== undefined) && (
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="smaRevenue"
                        name="Tren Rata-rata (SMA)"
                        stroke="#10b981"
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                        dot={false}
                      />
                    )}

                    {/* Secondary Line: Order Count */}
                    {metricDisplay === 'revenue_and_orders' && (
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="orderCount"
                        name="Jumlah Transaksi"
                        stroke="#0284c7"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 2.5, fill: '#0284c7' }}
                        activeDot={{ r: 5, fill: '#0369a1' }}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Chart Caption / Guide */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-200/60 text-[11px] text-gray-500">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>Omset Pendapatan</span>
                  </span>
                  {metricDisplay === 'revenue_and_orders' && (
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                      <span>Volume Transaksi</span>
                    </span>
                  )}
                  {horizon === 'daily' && (
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-0.5 bg-emerald-500" />
                      <span>Moving Average</span>
                    </span>
                  )}
                </div>
                <span>*Data bersumber langsung dari transaksi pesanan selesai di Firebase</span>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-400 text-xs">
              Tidak ada data transaksi selesai untuk ditampilkan pada grafik ini.
              {isFiltered && onFilterReset && (
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={onFilterReset}
                    className="text-amber-600 font-bold hover:underline cursor-pointer"
                  >
                    Reset Filter Pencarian
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
