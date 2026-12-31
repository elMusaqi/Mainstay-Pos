import { Order, Menu, Expense } from '../types';

export interface ExportFinancialCsvOptions {
  orders: Order[];
  menus?: Menu[];
  expenses?: Expense[];
  dateFilterLabel?: string;
  filterStartTime?: number;
  filterEndTime?: number;
  filenamePrefix?: string;
}

export interface DailySalesMetricRow {
  dateKey: string;
  dayName: string;
  orderCount: number;
  totalCups: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  cashSales: number;
  qrisSales: number;
  ojolSales: number;
  cogs: number;
  grossMargin: number;
  expensesTotal: number;
  netProfit: number;
  aov: number;
  peakHourLabel: string;
  topMenuItemLabel: string;
}

const DAYS_NAME_MAP = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Escapes a cell value for standard CSV compatibility
 */
function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

/**
 * Aggregates orders & expenses by calendar day and computes key financial metrics
 */
export function buildDailyFinancialMetrics(options: ExportFinancialCsvOptions): {
  rows: DailySalesMetricRow[];
  totals: {
    daysCount: number;
    totalOrders: number;
    totalCups: number;
    totalGross: number;
    totalDiscounts: number;
    totalNet: number;
    totalCash: number;
    totalQris: number;
    totalOjol: number;
    totalCogs: number;
    totalGrossMargin: number;
    totalExpenses: number;
    totalNetProfit: number;
    overallAov: number;
  };
} {
  const {
    orders,
    menus = [],
    expenses = [],
    filterStartTime = 0,
    filterEndTime = Infinity
  } = options;

  // Filter out void orders and orders outside the timestamp range
  const validOrders = orders.filter(o => {
    if (o.status === 'Void') return false;
    if (filterStartTime > 0 && o.createdAt < filterStartTime) return false;
    if (filterEndTime < Infinity && o.createdAt > filterEndTime) return false;
    return true;
  });

  // Filter valid expenses
  const validExpenses = expenses.filter(e => {
    if (filterStartTime > 0 && e.date < filterStartTime) return false;
    if (filterEndTime < Infinity && e.date > filterEndTime) return false;
    return true;
  });

  // Daily buckets map: key is 'YYYY-MM-DD'
  const dayMap = new Map<
    string,
    {
      dateObj: Date;
      orders: Order[];
      expenses: Expense[];
    }
  >();

  // If a bounded date range is provided, pre-populate all dates in that range for continuous reporting
  if (filterStartTime > 0 && filterEndTime < Infinity && filterEndTime - filterStartTime <= 65 * 86400000) {
    const startD = new Date(filterStartTime);
    startD.setHours(0, 0, 0, 0);
    const endD = new Date(filterEndTime);
    endD.setHours(0, 0, 0, 0);

    const curr = new Date(startD);
    while (curr <= endD) {
      const k = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(
        curr.getDate()
      ).padStart(2, '0')}`;
      dayMap.set(k, {
        dateObj: new Date(curr),
        orders: [],
        expenses: []
      });
      curr.setDate(curr.getDate() + 1);
    }
  }

  // Populate orders into dayMap
  validOrders.forEach(order => {
    const d = new Date(order.createdAt);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;

    if (!dayMap.has(k)) {
      dayMap.set(k, {
        dateObj: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
        orders: [],
        expenses: []
      });
    }
    dayMap.get(k)!.orders.push(order);
  });

  // Populate expenses into dayMap
  validExpenses.forEach(exp => {
    const d = new Date(exp.date);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;

    if (!dayMap.has(k)) {
      dayMap.set(k, {
        dateObj: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
        orders: [],
        expenses: []
      });
    }
    dayMap.get(k)!.expenses.push(exp);
  });

  // Sort daily dates ascending (chronological order)
  const sortedKeys = Array.from(dayMap.keys()).sort();

  const rows: DailySalesMetricRow[] = [];

  sortedKeys.forEach(dateKey => {
    const entry = dayMap.get(dateKey)!;
    const dayOrders = entry.orders;
    const dayExpenses = entry.expenses;
    const dayName = DAYS_NAME_MAP[entry.dateObj.getDay()] || '';

    const orderCount = dayOrders.length;
    const grossSales = dayOrders.reduce((sum, o) => sum + (o.subtotal || o.grandTotal || 0), 0);
    const discounts = dayOrders.reduce((sum, o) => sum + (o.discount || 0), 0);
    const netSales = dayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    const totalCups = dayOrders.reduce((sum, o) => {
      const itemsCount = o.items
        ? o.items.reduce((acc, it) => acc + (it.quantity || 1), 0)
        : 1;
      return sum + itemsCount;
    }, 0);

    // Payment methods breakdown
    let cashSales = 0;
    let qrisSales = 0;
    let ojolSales = 0;

    dayOrders.forEach(o => {
      if (['GrabFood', 'GoFood', 'ShopeeFood'].includes(o.type)) {
        ojolSales += o.grandTotal || 0;
      }
      if (o.paymentMethod === 'Cash') {
        cashSales += o.grandTotal || 0;
      } else if (o.paymentMethod === 'QRIS') {
        qrisSales += o.grandTotal || 0;
      } else if (o.paymentMethod === 'Split') {
        cashSales += o.splitCashAmount || 0;
        qrisSales += o.splitQrisAmount || 0;
      } else if (o.paymentMethod === 'Ojol-Pay') {
        // counted in ojolSales
      }
    });

    // COGS estimation
    const cogs = dayOrders.reduce((acc, order) => {
      if (!order.items || order.items.length === 0) return acc;
      const orderCogs = order.items.reduce((itemAcc, cartItem) => {
        const matched = menus.find(m => m.id === cartItem.menuId);
        const unitCogs = matched?.cogs || Math.round(cartItem.price * 0.4);
        return itemAcc + unitCogs * (cartItem.quantity || 1);
      }, 0);
      return acc + orderCogs;
    }, 0);

    const grossMargin = netSales - cogs;
    const expensesTotal = dayExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const netProfit = grossMargin - expensesTotal;
    const aov = orderCount > 0 ? Math.round(netSales / orderCount) : 0;

    // Peak Hour of the Day
    const hourlyMap = new Map<number, { orders: number; sales: number }>();
    for (let h = 0; h < 24; h++) hourlyMap.set(h, { orders: 0, sales: 0 });

    dayOrders.forEach(o => {
      const h = new Date(o.createdAt).getHours();
      const current = hourlyMap.get(h) || { orders: 0, sales: 0 };
      current.orders += 1;
      current.sales += o.grandTotal || 0;
      hourlyMap.set(h, current);
    });

    let bestHour = -1;
    let bestHourSales = 0;
    let bestHourOrders = 0;
    hourlyMap.forEach((val, h) => {
      if (val.sales > bestHourSales || (val.sales === bestHourSales && val.orders > bestHourOrders)) {
        bestHourSales = val.sales;
        bestHourOrders = val.orders;
        bestHour = h;
      }
    });

    const peakHourLabel =
      bestHour >= 0 && bestHourOrders > 0
        ? `${String(bestHour).padStart(2, '0')}:00 - ${String((bestHour + 1) % 24).padStart(
            2,
            '0'
          )}:00 (${bestHourOrders} order, Rp ${(bestHourSales || 0).toLocaleString('id-ID')})`
        : '-';

    // Top Selling Menu item for the day
    const itemQtyMap = new Map<string, number>();
    dayOrders.forEach(o => {
      if (o.items) {
        o.items.forEach(it => {
          const q = itemQtyMap.get(it.name) || 0;
          itemQtyMap.set(it.name, q + (it.quantity || 1));
        });
      }
    });

    let topItem = '-';
    let maxItemQty = 0;
    itemQtyMap.forEach((qty, name) => {
      if (qty > maxItemQty) {
        maxItemQty = qty;
        topItem = `${name} (${qty} cup)`;
      }
    });

    rows.push({
      dateKey,
      dayName,
      orderCount,
      totalCups,
      grossSales,
      discounts,
      netSales,
      cashSales,
      qrisSales,
      ojolSales,
      cogs,
      grossMargin,
      expensesTotal,
      netProfit,
      aov,
      peakHourLabel,
      topMenuItemLabel: topItem
    });
  });

  // Calculate overall totals
  const totalOrders = rows.reduce((s, r) => s + r.orderCount, 0);
  const totalCups = rows.reduce((s, r) => s + r.totalCups, 0);
  const totalGross = rows.reduce((s, r) => s + r.grossSales, 0);
  const totalDiscounts = rows.reduce((s, r) => s + r.discounts, 0);
  const totalNet = rows.reduce((s, r) => s + r.netSales, 0);
  const totalCash = rows.reduce((s, r) => s + r.cashSales, 0);
  const totalQris = rows.reduce((s, r) => s + r.qrisSales, 0);
  const totalOjol = rows.reduce((s, r) => s + r.ojolSales, 0);
  const totalCogs = rows.reduce((s, r) => s + r.cogs, 0);
  const totalGrossMargin = rows.reduce((s, r) => s + r.grossMargin, 0);
  const totalExpenses = rows.reduce((s, r) => s + r.expensesTotal, 0);
  const totalNetProfit = rows.reduce((s, r) => s + r.netProfit, 0);
  const overallAov = totalOrders > 0 ? Math.round(totalNet / totalOrders) : 0;

  return {
    rows,
    totals: {
      daysCount: rows.length,
      totalOrders,
      totalCups,
      totalGross,
      totalDiscounts,
      totalNet,
      totalCash,
      totalQris,
      totalOjol,
      totalCogs,
      totalGrossMargin,
      totalExpenses,
      totalNetProfit,
      overallAov
    }
  };
}

/**
 * Generates and triggers download of the Daily Sales & Financial Metrics CSV report
 */
export function downloadFinancialInsightsCsv(options: ExportFinancialCsvOptions): boolean {
  try {
    const {
      dateFilterLabel = 'Semua Periode',
      filenamePrefix = 'Laporan_Penjualan_Harian_Mainstay'
    } = options;

    const { rows, totals } = buildDailyFinancialMetrics(options);

    const now = new Date();
    const formattedExportDate = now.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const csvLines: string[] = [];

    // Metadata header lines
    csvLines.push(`# LAPORAN PENJUALAN HARIAN & METRIK FINANSIAL (DAILY SALES & METRICS)`);
    csvLines.push(`# Nama Usaha: Mainstay Drink POS`);
    csvLines.push(`# Periode Laporan: ${dateFilterLabel}`);
    csvLines.push(`# Waktu Ekspor: ${formattedExportDate} WIB`);
    csvLines.push(`# Total Transaksi: ${totals.totalOrders || 0} Pesanan`);
    csvLines.push(`# Total Omset Bersih: Rp ${(totals.totalNet || 0).toLocaleString('id-ID')}`);
    csvLines.push(``); // Blank line separator

    // Column Headers
    const headers = [
      'Tanggal',
      'Hari',
      'Total Pesanan',
      'Total Cup Terjual',
      'Omset Kotor (Rp)',
      'Diskon Promo (Rp)',
      'Omset Bersih / Net Sales (Rp)',
      'Tunai / Cash (Rp)',
      'QRIS Digital (Rp)',
      'Ojol Online (Rp)',
      'Estimasi HPP Bahan (Rp)',
      'Estimasi Laba Kotor (Rp)',
      'Beban Operasional (Rp)',
      'Estimasi Laba Bersih (Rp)',
      'Rata-rata Order / AOV (Rp)',
      'Jam Paling Sibuk (Peak Hour)',
      'Menu Minuman Terlaris'
    ];
    csvLines.push(headers.map(escapeCsv).join(','));

    // Data rows
    rows.forEach(r => {
      const rowCells = [
        r.dateKey,
        r.dayName,
        r.orderCount,
        r.totalCups,
        r.grossSales,
        r.discounts,
        r.netSales,
        r.cashSales,
        r.qrisSales,
        r.ojolSales,
        r.cogs,
        r.grossMargin,
        r.expensesTotal,
        r.netProfit,
        r.aov,
        r.peakHourLabel,
        r.topMenuItemLabel
      ];
      csvLines.push(rowCells.map(escapeCsv).join(','));
    });

    // Summary Totals Row at the bottom
    csvLines.push(``); // separator
    const summaryRowCells = [
      'TOTAL KESELURUHAN',
      `${totals.daysCount} Hari`,
      totals.totalOrders,
      totals.totalCups,
      totals.totalGross,
      totals.totalDiscounts,
      totals.totalNet,
      totals.totalCash,
      totals.totalQris,
      totals.totalOjol,
      totals.totalCogs,
      totals.totalGrossMargin,
      totals.totalExpenses,
      totals.totalNetProfit,
      totals.overallAov,
      '-',
      '-'
    ];
    csvLines.push(summaryRowCells.map(escapeCsv).join(','));

    // Create CSV content with UTF-8 BOM (\uFEFF) for seamless compatibility with Microsoft Excel
    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const safePeriodStr = dateFilterLabel.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 25);
    const timeStampStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(
      2,
      '0'
    )}`;
    const filename = `${filenamePrefix}_${safePeriodStr}_${timeStampStr}.csv`;

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return true;
  } catch (error) {
    console.error('Failed to export financial CSV:', error);
    return false;
  }
}
